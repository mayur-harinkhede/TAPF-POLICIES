import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';

export async function POST(req: NextRequest) {
  const token = req.cookies.get('session_token')?.value;
  let userEmail = 'unknown';

  if (token) {
    try {
      const data = JSON.parse(Buffer.from(token, 'base64').toString('utf-8'));
      userEmail = data.email;
      db.audit_logs.unshift({
        id: `log-${Date.now()}`,
        user_id: data.userId,
        user_email: userEmail,
        action: 'USER_LOGOUT',
        entity_type: 'auth_session',
        entity_id: data.userId,
        details: {},
        created_at: new Date().toISOString(),
      });
    } catch {}
  }

  const res = NextResponse.json({ success: true });
  res.cookies.delete('session_token');
  return res;
}
