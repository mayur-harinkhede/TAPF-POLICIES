import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import {
  buildSessionCookieOptions,
  SESSION_COOKIE_NAME,
  SESSION_REFRESH_WINDOW_MS,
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
      const [{ data: authUserRes, error: authErr }, { data: sbProfile, error: profErr }] = await Promise.all([
        supabaseAdmin.auth.admin.getUserById(sessionData.userId),
        supabaseAdmin
          .from('tb_profiles')
          .select('*, departments:tb_departments(name)')
          .eq('id', sessionData.userId)
          .maybeSingle(),
      ]);

      // Only treat account as deleted when Supabase cleanly responds with no DB/network error AND user is absent
      const confirmedAuthMissing = !authErr && !authUserRes?.user;
      const confirmedProfileMissing = !profErr && !sbProfile;

      if (confirmedAuthMissing || confirmedProfileMissing) {
        db.profiles = db.profiles.filter(p => p.id !== sessionData.userId);
        const res = NextResponse.json({ user: null, pending: false, deleted: true }, { status: 401 });
        res.cookies.delete(SESSION_COOKIE_NAME);
        return res;
      }

      if (sbProfile) {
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
      } else if (!user) {
        // Transient DB error without cached profile: build response from verified signed session without logging user out
        user = {
          id: sessionData.userId,
          email: sessionData.email,
          full_name: sessionData.name,
          role: sessionData.role,
          department_id: 'd1000000-0000-0000-0000-000000000001',
          department_name: 'Corporate',
          job_title: 'Staff Member',
          is_active: sessionData.status !== 'pending',
          approval_status: sessionData.status,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
      }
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

    // Sliding renewal + status/role sync keeps user logged in indefinitely until explicit logout
    const needsRefresh = sessionData.exp - Date.now() < SESSION_REFRESH_WINDOW_MS;
    if (sessionData.status !== expectedStatus || sessionData.role !== user.role || needsRefresh) {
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
  } catch (err) {
    // Do NOT delete the user's cookie on transient server/network errors
    console.warn('Auth me transient error:', err);
    return NextResponse.json({ error: 'Temporary verification issue' }, { status: 503 });
  }
}
