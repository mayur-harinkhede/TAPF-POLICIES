import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import {
  buildSessionCookieOptions,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
} from '@/lib/security/session';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    const sessionData = await verifySessionToken(token);

    if (!sessionData) {
      const res = NextResponse.json({ user: null, pending: false }, { status: 401 });
      if (token) res.cookies.delete(SESSION_COOKIE_NAME);
      return res;
    }

    let user = db.profiles.find(p => p.id === sessionData.userId);

    if (isSupabaseConfigured) {
      const [{ data: authUserRes }, { data: sbProfile }] = await Promise.all([
        supabaseAdmin.auth.admin.getUserById(sessionData.userId),
        supabaseAdmin
          .from('tb_profiles')
          .select('*, departments:tb_departments(name)')
          .eq('id', sessionData.userId)
          .maybeSingle(),
      ]);

      if (!authUserRes?.user || !sbProfile) {
        db.profiles = db.profiles.filter(p => p.id !== sessionData.userId);
        const res = NextResponse.json({ user: null, pending: false, deleted: true }, { status: 401 });
        res.cookies.delete(SESSION_COOKIE_NAME);
        return res;
      }

      const profileObj = {
        id: sbProfile.id,
        email: sbProfile.email,
        full_name: sbProfile.full_name || sbProfile.email.split('@')[0],
        role: sbProfile.role || 'employee',
        department_id: sbProfile.department_id,
        department_name: sbProfile.departments?.name || 'Corporate',
        job_title: sbProfile.job_title || 'Staff Member',
        is_active: Boolean(sbProfile.is_active),
        approval_status: (sbProfile.is_active ? 'approved' : 'pending') as 'approved' | 'pending',
        created_at: sbProfile.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      user = profileObj;
      const idx = db.profiles.findIndex(p => p.id === sbProfile.id);
      if (idx >= 0) db.profiles[idx] = profileObj;
      else db.profiles.push(profileObj);
    }

    if (!user) {
      const res = NextResponse.json({ user: null, pending: false }, { status: 401 });
      res.cookies.delete(SESSION_COOKIE_NAME);
      return res;
    }

    const isPending = !user.is_active;
    const expectedStatus: 'pending' | 'approved' = isPending ? 'pending' : 'approved';

    const response = NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          full_name: user.full_name,
          role: user.role,
          department_name: user.department_name,
          job_title: user.job_title,
          is_active: user.is_active,
          approval_status: expectedStatus,
        },
        pending: isPending,
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        },
      }
    );

    if (sessionData.status !== expectedStatus || sessionData.role !== user.role) {
      const newToken = await signSessionToken({
        userId: user.id,
        email: user.email,
        role: user.role,
        name: user.full_name,
        status: expectedStatus,
      });
      response.cookies.set(SESSION_COOKIE_NAME, newToken, buildSessionCookieOptions(req.url));
    }

    return response;
  } catch {
    const res = NextResponse.json({ user: null, pending: false }, { status: 401 });
    res.cookies.delete(SESSION_COOKIE_NAME);
    return res;
  }
}
