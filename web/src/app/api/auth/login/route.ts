import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { supabase, isSupabaseConfigured } from '@/lib/supabase/client';
import { supabaseAdmin } from '@/lib/supabase/admin';
import {
  buildSessionCookieOptions,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '@/lib/security/session';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req);
    const ipLimit = checkRateLimit(`login-ip:${clientIp}`, 15, 60_000);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: `Too many sign-in attempts. Please try again in ${ipLimit.retryAfterSec}s.` },
        { status: 429, headers: { 'Retry-After': String(ipLimit.retryAfterSec) } }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
    }

    const { email, password } = body;

    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    if (email.length > 254 || password.length > 128) {
      return NextResponse.json({ error: 'Invalid credential format' }, { status: 400 });
    }

    const emailTrimmed = email.trim().toLowerCase();
    const acctLimit = checkRateLimit(`login-acct:${clientIp}:${emailTrimmed}`, 8, 60_000);
    if (!acctLimit.allowed) {
      return NextResponse.json(
        { error: `Too many attempts for this account. Wait ${acctLimit.retryAfterSec}s.` },
        { status: 429, headers: { 'Retry-After': String(acctLimit.retryAfterSec) } }
      );
    }

    let authenticatedUser: {
      id: string;
      email: string;
      full_name: string;
      role: 'admin' | 'hr' | 'employee';
      department_name?: string;
      job_title?: string;
      is_active: boolean;
      approval_status?: 'pending' | 'approved' | 'rejected';
    } | null = null;

    if (isSupabaseConfigured) {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: emailTrimmed,
        password,
      });

      if (authError || !authData.user) {
        return NextResponse.json(
          {
            error:
              authError?.message === 'Invalid login credentials'
                ? 'Invalid corporate email or password. Please verify your credentials.'
                : 'Invalid corporate email or password.',
          },
          { status: 401 }
        );
      }

      // Verify user profile still exists in tb_profiles (blocks deleted users immediately!)
      const { data: sbProfile, error: profErr } = await supabaseAdmin
        .from('tb_profiles')
        .select('*, departments:tb_departments(name)')
        .eq('id', authData.user.id)
        .maybeSingle();

      if (profErr || !sbProfile) {
        db.profiles = db.profiles.filter(p => p.id !== authData.user.id && p.email.toLowerCase() !== emailTrimmed);
        const res = NextResponse.json(
          { error: 'This account has been deleted or is not authorized. Please contact an Administrator.' },
          { status: 403 }
        );
        res.cookies.delete(SESSION_COOKIE_NAME);
        return res;
      }

      authenticatedUser = {
        id: sbProfile.id,
        email: sbProfile.email,
        full_name: sbProfile.full_name || emailTrimmed.split('@')[0],
        role: sbProfile.role || 'employee',
        department_name: sbProfile.departments?.name || 'Corporate',
        job_title: sbProfile.job_title || 'Staff Member',
        is_active: Boolean(sbProfile.is_active),
        approval_status: sbProfile.is_active ? 'approved' : 'pending',
      };

      const existingIdx = db.profiles.findIndex(p => p.id === sbProfile.id);
      const userObj = {
        id: sbProfile.id,
        email: sbProfile.email,
        full_name: authenticatedUser.full_name,
        role: authenticatedUser.role,
        department_id: sbProfile.department_id,
        department_name: authenticatedUser.department_name,
        job_title: authenticatedUser.job_title,
        is_active: authenticatedUser.is_active,
        approval_status: authenticatedUser.approval_status,
        created_at: sbProfile.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      if (existingIdx >= 0) db.profiles[existingIdx] = userObj;
      else db.profiles.push(userObj);
    } else {
      const user = db.profiles.find(p => p.email.toLowerCase() === emailTrimmed);
      if (!user || (user.password && user.password !== password)) {
        return NextResponse.json(
          { error: 'Invalid corporate email or password. Please verify or register an account.' },
          { status: 401 }
        );
      }
      authenticatedUser = {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
        department_name: user.department_name || undefined,
        job_title: user.job_title || undefined,
        is_active: user.is_active,
        approval_status: user.is_active ? 'approved' : 'pending',
      };
    }

    const isPending = !authenticatedUser.is_active;
    const sessionToken = await signSessionToken({
      userId: authenticatedUser.id,
      email: authenticatedUser.email,
      role: authenticatedUser.role,
      name: authenticatedUser.full_name,
      status: isPending ? 'pending' : 'approved',
    });

    db.audit_logs.unshift({
      id: `log-${Date.now()}`,
      user_id: authenticatedUser.id,
      user_email: authenticatedUser.email,
      action: isPending ? 'USER_LOGIN_PENDING_APPROVAL' : 'USER_LOGIN_SUCCESS',
      entity_type: 'auth_session',
      entity_id: authenticatedUser.id,
      details: { role: authenticatedUser.role, is_pending: isPending },
      ip_address: clientIp,
      created_at: new Date().toISOString(),
    });
    if (db.audit_logs.length > 1000) db.audit_logs.length = 1000;

    const response = NextResponse.json({
      success: true,
      pending: isPending,
      redirect: isPending ? '/pending-approval' : '/chat',
      user: authenticatedUser,
    });

    response.cookies.set(SESSION_COOKIE_NAME, sessionToken, buildSessionCookieOptions(req.url));

    return response;
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 });
  }
}
