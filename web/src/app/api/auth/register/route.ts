import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { UserProfile } from '@/types';
import crypto from 'crypto';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const { email, password, full_name, department_id, job_title } = await req.json();

    if (!email || !password || !full_name) {
      return NextResponse.json(
        { error: 'Email, password, and full name are required' },
        { status: 400 }
      );
    }

    const emailTrimmed = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      return NextResponse.json(
        { error: 'Please provide a valid corporate email address' },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: 'Password must be at least 8 characters in length' },
        { status: 400 }
      );
    }

    const validDepartmentId =
      department_id && UUID_REGEX.test(department_id)
        ? department_id
        : db.departments[0]?.id || 'd1000000-0000-0000-0000-000000000001';

    const department = db.departments.find(d => d.id === validDepartmentId);
    const departmentName = department ? department.name : 'Human Resources';

    let userId: string = crypto.randomUUID();
    let isFirstUser = false;

    if (isSupabaseConfigured) {
      // Check real database count in Supabase tb_profiles (never rely on volatile memory)
      const { count } = await supabaseAdmin
        .from('tb_profiles')
        .select('id', { count: 'exact', head: true });
      isFirstUser = (count ?? 0) === 0;

      // Ensure email is not already present in tb_profiles
      const { data: existingProfile } = await supabaseAdmin
        .from('tb_profiles')
        .select('id')
        .eq('email', emailTrimmed)
        .maybeSingle();

      if (existingProfile) {
        return NextResponse.json(
          { error: 'An account with this email address already exists. Please sign in.' },
          { status: 409 }
        );
      }
    } else {
      isFirstUser = db.profiles.length === 0;
      if (db.profiles.some(p => p.email.toLowerCase() === emailTrimmed)) {
        return NextResponse.json(
          { error: 'An account with this email address already exists. Please sign in.' },
          { status: 409 }
        );
      }
    }

    const role: 'admin' | 'hr' | 'employee' = isFirstUser ? 'admin' : 'employee';
    const isActive = isFirstUser; // Only genuine first system setup user is active; everyone else MUST wait for admin approval
    const approvalStatus: 'approved' | 'pending' = isFirstUser ? 'approved' : 'pending';

    if (isSupabaseConfigured) {
      const { data: adminCreated, error: adminErr } = await supabaseAdmin.auth.admin.createUser({
        email: emailTrimmed,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: full_name.trim(),
          department_id: validDepartmentId,
          job_title: job_title?.trim() || 'Staff Member',
          role,
          approval_status: approvalStatus,
        },
      });

      if (adminErr) {
        if (adminErr.message.toLowerCase().includes('already')) {
          return NextResponse.json(
            { error: 'An account with this email address is already registered. Please sign in or contact an Administrator.' },
            { status: 409 }
          );
        }
        return NextResponse.json({ error: adminErr.message }, { status: 400 });
      }

      if (!adminCreated?.user) {
        return NextResponse.json({ error: 'Unable to create authentication user.' }, { status: 500 });
      }

      userId = adminCreated.user.id;

      const { error: profileErr } = await supabaseAdmin.from('tb_profiles').upsert({
        id: userId,
        email: emailTrimmed,
        full_name: full_name.trim(),
        role,
        department_id: validDepartmentId,
        job_title: job_title?.trim() || 'Staff Member',
        is_active: isActive,
        updated_at: new Date().toISOString(),
      });

      if (profileErr) {
        await supabaseAdmin.auth.admin.deleteUser(userId).catch(() => {});
        return NextResponse.json(
          { error: `Failed to save user profile: ${profileErr.message}` },
          { status: 500 }
        );
      }
    }

    const newProfile: UserProfile = {
      id: userId,
      email: emailTrimmed,
      password: isSupabaseConfigured ? undefined : password,
      full_name: full_name.trim(),
      role,
      department_id: validDepartmentId,
      department_name: departmentName,
      job_title: job_title ? job_title.trim() : role === 'admin' ? 'System Administrator' : 'Staff Member',
      is_active: isActive,
      approval_status: approvalStatus,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const existingIdx = db.profiles.findIndex(p => p.id === userId);
    if (existingIdx >= 0) db.profiles[existingIdx] = newProfile;
    else db.profiles.push(newProfile);

    db.audit_logs.unshift({
      id: `log-${Date.now()}`,
      user_id: newProfile.id,
      user_email: newProfile.email,
      action: isFirstUser ? 'ADMIN_ACCOUNT_INITIALIZED' : 'USER_REGISTRATION_SUBMITTED',
      entity_type: 'user_profile',
      entity_id: newProfile.id,
      details: { role: newProfile.role, department: departmentName, approval_status: approvalStatus },
      ip_address: '127.0.0.1',
      created_at: new Date().toISOString(),
    });

    const sessionData = {
      userId: newProfile.id,
      email: newProfile.email,
      role: newProfile.role,
      name: newProfile.full_name,
      status: approvalStatus,
    };
    const sessionToken = Buffer.from(JSON.stringify(sessionData)).toString('base64');

    const response = NextResponse.json(
      {
        success: true,
        pending: !isActive,
        redirect: isActive ? '/chat' : '/pending-approval',
        message: isActive
          ? 'Administrator account activated.'
          : 'Registration submitted successfully. Your request is pending Administrator approval.',
        user: {
          id: newProfile.id,
          email: newProfile.email,
          full_name: newProfile.full_name,
          role: newProfile.role,
          department_name: newProfile.department_name,
          job_title: newProfile.job_title,
          approval_status: newProfile.approval_status,
        },
      },
      { status: 201 }
    );

    response.cookies.set('session_token', sessionToken, {
      httpOnly: true,
      secure: req.url.startsWith('https://'),
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Registration failed' }, { status: 500 });
  }
}
