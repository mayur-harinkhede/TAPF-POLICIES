import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { UserProfile } from '@/types';
import { SESSION_COOKIE_NAME, verifySessionToken } from './session';

export interface AuthGuardOptions {
  roles?: Array<'admin' | 'hr' | 'employee'>;
  requireApproved?: boolean;
}

export type AuthGuardResult =
  | { user: UserProfile; errorResponse: null }
  | { user: null; errorResponse: NextResponse };

/**
 * Strict server-side authentication & RBAC guard for API routes.
 * - Verifies HMAC-SHA256 signed session_token cookie (never trusts query params or body IDs).
 * - Re-validates live existence, approval status, and role against Supabase / store.
 */
export async function requireAuth(
  req: NextRequest,
  options: AuthGuardOptions = {}
): Promise<AuthGuardResult> {
  const { roles, requireApproved = true } = options;
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  if (!session) {
    const res = NextResponse.json(
      { error: 'Authentication required. Please sign in.' },
      { status: 401 }
    );
    if (token) res.cookies.delete(SESSION_COOKIE_NAME);
    return { user: null, errorResponse: res };
  }

  let user: UserProfile | undefined = db.profiles.find(p => p.id === session.userId);

  if (isSupabaseConfigured) {
    const { data: sbProfile, error: profErr } = await supabaseAdmin
      .from('tb_profiles')
      .select('*, departments:tb_departments(name)')
      .eq('id', session.userId)
      .maybeSingle();

    if (!profErr && !sbProfile) {
      db.profiles = db.profiles.filter(p => p.id !== session.userId);
      const res = NextResponse.json(
        { error: 'Account has been deleted or is no longer registered.' },
        { status: 401 }
      );
      res.cookies.delete(SESSION_COOKIE_NAME);
      return { user: null, errorResponse: res };
    }

    if (sbProfile) {
      const mapped: UserProfile = {
        id: sbProfile.id,
        email: sbProfile.email,
        full_name: sbProfile.full_name || sbProfile.email.split('@')[0],
        role: sbProfile.role || 'employee',
        department_id: sbProfile.department_id,
        department_name: sbProfile.departments?.name || 'Corporate',
        job_title: sbProfile.job_title || 'Staff Member',
        is_active: Boolean(sbProfile.is_active),
        approval_status: sbProfile.is_active ? 'approved' : 'pending',
        created_at: sbProfile.created_at || new Date().toISOString(),
        updated_at: sbProfile.updated_at || new Date().toISOString(),
      };
      user = mapped;
      const idx = db.profiles.findIndex(p => p.id === sbProfile.id);
      if (idx >= 0) db.profiles[idx] = mapped;
      else db.profiles.push(mapped);
    } else if (!user) {
      // Transient Supabase error with cold cache: keep verified signed session usable without logging out
      user = {
        id: session.userId,
        email: session.email,
        full_name: session.name,
        role: session.role,
        department_id: 'd1000000-0000-0000-0000-000000000001',
        department_name: 'Corporate',
        job_title: 'Staff Member',
        is_active: session.status !== 'pending',
        approval_status: session.status,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    }
  }

  if (!user) {
    const res = NextResponse.json({ error: 'Account not found.' }, { status: 401 });
    res.cookies.delete(SESSION_COOKIE_NAME);
    return { user: null, errorResponse: res };
  }

  if (requireApproved && !user.is_active) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: 'Your account is pending Administrator approval.' },
        { status: 403 }
      ),
    };
  }

  if (roles && !roles.includes(user.role)) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: 'Insufficient permissions for this operation.' },
        { status: 403 }
      ),
    };
  }

  return { user, errorResponse: null };
}
