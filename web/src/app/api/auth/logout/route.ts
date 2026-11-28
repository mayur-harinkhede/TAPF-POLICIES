import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/security/session';

export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const data = await verifySessionToken(token);

  if (data) {
    db.audit_logs.unshift({
      id: `log-${Date.now()}`,
      user_id: data.userId,
      user_email: data.email,
      action: 'USER_LOGOUT',
      entity_type: 'auth_session',
      entity_id: data.userId,
      details: {},
      created_at: new Date().toISOString(),
    });
    if (db.audit_logs.length > 1000) db.audit_logs.length = 1000;
  }

  const res = NextResponse.json({ success: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
