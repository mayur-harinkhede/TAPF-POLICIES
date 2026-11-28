import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action');
  const limit = parseInt(searchParams.get('limit') || '50', 10);

  let logs = [...db.audit_logs];

  if (action) {
    logs = logs.filter(l => l.action.toLowerCase() === action.toLowerCase());
  }

  // Enrich with user email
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
