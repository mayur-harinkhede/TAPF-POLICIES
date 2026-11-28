import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { requireAuth } from '@/lib/security/authGuard';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, { roles: ['admin', 'hr'] });
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action');
  const parsedLimit = parseInt(searchParams.get('limit') || '50', 10);
  const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 200) : 50;

  let logs = [...db.audit_logs];

  if (action) {
    logs = logs.filter(l => l.action.toLowerCase() === action.toLowerCase());
  }

  const enriched = logs.slice(0, limit).map(l => {
    const user = db.profiles.find(p => p.id === l.user_id);
    return {
      ...l,
      user_email: user?.email || l.user_email || 'system@tapf.internal',
      user_name: user?.full_name || 'System / Service',
    };
  });

  return NextResponse.json({
    logs: enriched,
    total: logs.length,
    distinct_actions: Array.from(new Set(db.audit_logs.map(l => l.action))),
  });
}
