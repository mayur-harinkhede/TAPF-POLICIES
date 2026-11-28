import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { UserProfile } from '@/types';
import crypto from 'crypto';
import {
  buildSessionCookieOptions,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '@/lib/security/session';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req);
    const limit = checkRateLimit(`register-ip:${clientIp}`, 6, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Too many registration requests. Please try again in ${limit.retryAfterSec}s.` },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
    }

    const { email, password, full_name, department_id, job_title } = body;

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      typeof full_name !== 'string' ||
      !email.trim() ||
      !password ||
      !full_name.trim()
    ) {
      return NextResponse.json(
        { error: 'Email, password, and full name are required' },
        { status: 400 }
      );
    }

    const emailTrimmed = email.trim().toLowerCase();
    const cleanName = full_name.trim();
    const cleanTitle = typeof job_title === 'string' ? job_title.trim().slice(0, 120) : 'Staff Member';

    if (emailTrimmed.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      return NextResponse.json(
        { error: 'Please provide a valid corporate email address' },
        { status: 400 }
      );
    }

    if (cleanName.length < 2 || cleanName.length > 120) {
      return NextResponse.json(
        { error: 'Full name must be between 2 and 120 characters' },
        { status: 400 }
      );
    }

    if (password.length < 8 || password.length > 128) {
      return NextResponse.json(
        { error: 'Password must be between 8 and 128 characters in length' },
        { status: 400 }
      );
    }

    const validDepartmentId =
      typeof department_id === 'string' && UUID_REGEX.test(department_id)
        ? department_id
        : db.departments[0]?.id || 'd1000000-0000-0000-0000-000000000001';

    const department = db.departments.find(d => d.id === validDepartmentId);
    const departmentName = department ? department.name : 'Human Resources';

    let userId: string = crypto.randomUUID();
    let isFirstUser = false;

    if (isSupabaseConfigured) {
      const { count } = await supabaseAdmin
        .from('tb_profiles')
        .select('id', { count: 'exact', head: true });
      isFirstUser = (count ?? 0) === 0;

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
    const isActive = isFirstUser;
    const approvalStatus: 'approved' | 'pending' = isFirstUser ? 'approved' : 'pending';

    if (isSupabaseConfigured) {
      const { data: adminCreated, error: adminErr } = await supabaseAdmin.auth.admin.createUser({
        email: emailTrimmed,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: cleanName,
          department_id: validDepartmentId,
          job_title: cleanTitle || 'Staff Member',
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
        return NextResponse.json({ error: 'Unable to create account with provided details.' }, { status: 400 });
      }

      if (!adminCreated?.user) {
        return NextResponse.json({ error: 'Unable to create authentication user.' }, { status: 500 });
      }

      userId = adminCreated.user.id;

      const { error: profileErr } = await supabaseAdmin.from('tb_profiles').upsert({
        id: userId,
        email: emailTrimmed,
        full_name: cleanName,
        role,
        department_id: validDepartmentId,
        job_title: cleanTitle || 'Staff Member',
        is_active: isActive,
        updated_at: new Date().toISOString(),
      });

      if (profileErr) {
        await supabaseAdmin.auth.admin.deleteUser(userId).catch(() => {});
        return NextResponse.json(
          { error: 'Failed to save user profile. Please try again.' },
          { status: 500 }
        );
      }
    }

    const newProfile: UserProfile = {
      id: userId,
      email: emailTrimmed,
      password: isSupabaseConfigured ? undefined : password,
      full_name: cleanName,
      role,
      department_id: validDepartmentId,
      department_name: departmentName,
      job_title: cleanTitle || (role === 'admin' ? 'System Administrator' : 'Staff Member'),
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
      ip_address: clientIp,
      created_at: new Date().toISOString(),
    });
    if (db.audit_logs.length > 1000) db.audit_logs.length = 1000;

    const sessionToken = await signSessionToken({
      userId: newProfile.id,
      email: newProfile.email,
      role: newProfile.role,
      name: newProfile.full_name,
      status: approvalStatus,
    });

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

    response.cookies.set(SESSION_COOKIE_NAME, sessionToken, buildSessionCookieOptions(req.url));

    return response;
  } catch (err) {
    console.error('Register error:', err);
    return NextResponse.json({ error: 'Registration failed' }, { status: 500 });
  }
}
