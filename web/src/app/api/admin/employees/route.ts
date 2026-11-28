import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { UserProfile } from '@/types';
import { requireAuth } from '@/lib/security/authGuard';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_ROLES = new Set(['admin', 'hr', 'employee']);

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, { roles: ['admin', 'hr'] });
  if (auth.errorResponse) return auth.errorResponse;

  if (isSupabaseConfigured) {
    try {
      const { data: sbProfiles } = await supabaseAdmin
        .from('tb_profiles')
        .select('*, departments:tb_departments(name)')
        .order('created_at', { ascending: false });

      if (sbProfiles) {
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
    const { password: _omitted, ...safeProfile } = p;
    return {
      ...safeProfile,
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
    const auth = await requireAuth(req, { roles: ['admin', 'hr'] });
    if (auth.errorResponse) return auth.errorResponse;
    const actor = auth.user;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
    }

    const { user_id, action, role, is_active, department_id } = body;

    if (!user_id || typeof user_id !== 'string' || !UUID_REGEX.test(user_id)) {
      return NextResponse.json({ error: 'Valid user_id is required' }, { status: 400 });
    }

    if (role !== undefined && !VALID_ROLES.has(role)) {
      return NextResponse.json({ error: 'Invalid role value' }, { status: 400 });
    }

    // Prevent self-lockout / self-demotion
    if (user_id === actor.id && (action === 'reject' || is_active === false || (role && role !== actor.role))) {
      return NextResponse.json({ error: 'You cannot deactivate or demote your own account.' }, { status: 400 });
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

    // Only admin can grant admin role or modify existing admin accounts
    if ((role === 'admin' || profile.role === 'admin') && actor.role !== 'admin') {
      return NextResponse.json(
        { error: 'Only an Administrator can assign or modify Admin accounts.' },
        { status: 403 }
      );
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
      if (typeof department_id === 'string' && UUID_REGEX.test(department_id)) {
        profile.department_id = department_id;
      }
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
        return NextResponse.json({ error: 'Database update failed' }, { status: 500 });
      }
    }

    db.audit_logs.unshift({
      id: `log-${Date.now()}`,
      user_id: actor.id,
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
    if (db.audit_logs.length > 1000) db.audit_logs.length = 1000;

    return NextResponse.json({ success: true, profile });
  } catch (err) {
    console.error('Admin PATCH employees error:', err);
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireAuth(req, { roles: ['admin', 'hr'] });
    if (auth.errorResponse) return auth.errorResponse;
    const actor = auth.user;

    const { searchParams } = new URL(req.url);
    let userId = searchParams.get('user_id');
    if (!userId) {
      const body = await req.json().catch(() => ({}));
      userId = body.user_id;
    }
    if (!userId || typeof userId !== 'string' || !UUID_REGEX.test(userId)) {
      return NextResponse.json({ error: 'Valid user_id is required' }, { status: 400 });
    }

    if (userId === actor.id) {
      return NextResponse.json({ error: 'You cannot delete your own account.' }, { status: 400 });
    }

    const target = db.profiles.find(p => p.id === userId);
    if (target?.role === 'admin' && actor.role !== 'admin') {
      return NextResponse.json({ error: 'Only an Administrator can delete an Admin account.' }, { status: 403 });
    }

    db.profiles = db.profiles.filter(p => p.id !== userId);

    if (isSupabaseConfigured) {
      await supabaseAdmin.from('tb_profiles').delete().eq('id', userId);
      await supabaseAdmin.auth.admin.deleteUser(userId).catch(() => {});
    }

    db.audit_logs.unshift({
      id: `log-${Date.now()}`,
      user_id: actor.id,
      action: 'EMPLOYEE_ACCOUNT_DELETED',
      entity_type: 'profile',
      entity_id: userId,
      details: { deleted_user_id: userId },
      created_at: new Date().toISOString(),
    });
    if (db.audit_logs.length > 1000) db.audit_logs.length = 1000;

    return NextResponse.json({ success: true, message: 'User permanently deleted from Auth and Profiles.' });
  } catch (err) {
    console.error('Admin DELETE employee error:', err);
    return NextResponse.json({ error: 'Failed to delete user' }, { status: 500 });
  }
}
