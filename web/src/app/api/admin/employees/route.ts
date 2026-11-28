import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { UserProfile } from '@/types';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

export async function GET() {
  if (isSupabaseConfigured) {
    try {
      const { data: sbProfiles } = await supabaseAdmin
        .from('tb_profiles')
        .select('*, departments:tb_departments(name)')
        .order('created_at', { ascending: false });

      if (sbProfiles) {
        // Replace in-memory list strictly with Supabase truth so deleted users vanish immediately
        db.profiles = sbProfiles.map(sb => ({
          id: sb.id,
          email: sb.email,
          full_name: sb.full_name || sb.email.split('@')[0],
          role: sb.role || 'employee',
          department_id: sb.department_id,
          department_name: sb.departments?.name || 'General',
          job_title: sb.job_title || 'Staff Member',
          is_active: Boolean(sb.is_active),
          approval_status: sb.is_active ? 'approved' : 'pending',
          created_at: sb.created_at || new Date().toISOString(),
          updated_at: sb.updated_at || new Date().toISOString(),
        })) as UserProfile[];
      }
    } catch (sbErr) {
      console.warn('Supabase employees query notice:', sbErr);
    }
  }

  const employees = db.profiles.map(p => {
    const department = db.departments.find(d => d.id === p.department_id);
    return {
      ...p,
      department_name: p.department_name || department?.name || 'General',
      approval_status: p.is_active ? 'approved' : 'pending',
    };
  });

  const pendingApprovalsCount = employees.filter(e => !e.is_active).length;

  return NextResponse.json({
    employees,
    total: employees.length,
    pending_approvals_count: pendingApprovalsCount,
    departments: db.departments,
  });
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { user_id, action, role, is_active, department_id, admin_id } = body;

    const token = req.cookies.get('session_token')?.value;
    let actorAdminId = admin_id;
    if (token) {
      try {
        const sessionData = JSON.parse(Buffer.from(token, 'base64').toString('utf-8'));
        actorAdminId = sessionData.userId;
      } catch {}
    }

    let profile = db.profiles.find(p => p.id === user_id);
    if (!profile && isSupabaseConfigured) {
      const { data: sbProf } = await supabaseAdmin
        .from('tb_profiles')
        .select('*')
        .eq('id', user_id)
        .maybeSingle();
      if (sbProf) {
        profile = sbProf;
        db.profiles.push(sbProf);
      }
    }

    if (!profile) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
    }

    if (action === 'approve') {
      profile.is_active = true;
      profile.approval_status = 'approved';
      if (role) profile.role = role;
    } else if (action === 'reject') {
      profile.is_active = false;
      profile.approval_status = 'rejected';
    } else {
      if (role) profile.role = role;
      if (typeof is_active === 'boolean') {
        profile.is_active = is_active;
        profile.approval_status = is_active ? 'approved' : 'pending';
      }
      if (department_id) profile.department_id = department_id;
    }
    profile.updated_at = new Date().toISOString();

    if (isSupabaseConfigured) {
      const { error: upErr } = await supabaseAdmin
        .from('tb_profiles')
        .update({
          role: profile.role,
          is_active: profile.is_active,
          department_id: profile.department_id,
          updated_at: profile.updated_at,
        })
        .eq('id', user_id);
      if (upErr) {
        return NextResponse.json({ error: upErr.message }, { status: 500 });
      }
    }

    db.audit_logs.unshift({
      id: `log-${Date.now()}`,
      user_id: actorAdminId || profile.id,
      action: action === 'approve' ? 'EMPLOYEE_REGISTRATION_APPROVED' : 'EMPLOYEE_PERMISSIONS_UPDATE',
      entity_type: 'profile',
      entity_id: profile.id,
      details: {
        target_email: profile.email,
        new_role: profile.role,
        is_active: profile.is_active,
        action_taken: action || 'updated',
      },
      created_at: new Date().toISOString(),
    });

    return NextResponse.json({ success: true, profile });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    let userId = searchParams.get('user_id');
    if (!userId) {
      const body = await req.json().catch(() => ({}));
      userId = body.user_id;
    }
    if (!userId) {
      return NextResponse.json({ error: 'user_id is required' }, { status: 400 });
    }

    db.profiles = db.profiles.filter(p => p.id !== userId);

    if (isSupabaseConfigured) {
      await supabaseAdmin.from('tb_profiles').delete().eq('id', userId);
      await supabaseAdmin.auth.admin.deleteUser(userId).catch(() => {});
    }

    db.audit_logs.unshift({
      id: `log-${Date.now()}`,
      action: 'EMPLOYEE_ACCOUNT_DELETED',
      entity_type: 'profile',
      entity_id: userId,
      details: { deleted_user_id: userId },
      created_at: new Date().toISOString(),
    });

    return NextResponse.json({ success: true, message: 'User permanently deleted from Auth and Profiles.' });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
