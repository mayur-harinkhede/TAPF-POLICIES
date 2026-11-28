import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { ChatSession } from '@/types';
import crypto from 'crypto';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const dynamic = 'force-dynamic';

function getUserIdFromCookie(req: NextRequest): string | null {
  const token = req.cookies.get('session_token')?.value;
  if (!token) return null;
  try {
    const sessionData = JSON.parse(Buffer.from(token, 'base64').toString('utf-8'));
    if (sessionData.userId && UUID_REGEX.test(sessionData.userId)) {
      return sessionData.userId;
    }
  } catch {}
  return null;
}

export async function GET(req: NextRequest) {
  const userId = getUserIdFromCookie(req);
  if (!userId) {
    return NextResponse.json({ sessions: [] }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const search = searchParams.get('search')?.toLowerCase();
  const categoryId = searchParams.get('category_id');
  const policyId = searchParams.get('policy_id');

  // Sync sessions from Supabase so history persists across restarts
  if (isSupabaseConfigured) {
    try {
      const { data: sbSessions } = await supabaseAdmin
        .from('tb_chat_sessions')
        .select('*')
        .eq('user_id', userId)
        .eq('is_archived', false)
        .order('updated_at', { ascending: false });

      if (sbSessions) {
        sbSessions.forEach(s => {
          const isPol = typeof s.category_id === 'string' && s.category_id.startsWith('pol:');
          const sessionObj: ChatSession = {
            id: s.id,
            user_id: s.user_id,
            title: s.title,
            is_archived: s.is_archived,
            category_id: s.category_id || 'all',
            category_name: s.category_name || 'All Policies',
            policy_id: isPol ? s.category_id.slice(4) : undefined,
            policy_title: isPol ? s.category_name : undefined,
            created_at: s.created_at,
            updated_at: s.updated_at,
          };
          const idx = db.chat_sessions.findIndex(x => x.id === s.id);
          if (idx >= 0) db.chat_sessions[idx] = sessionObj;
          else db.chat_sessions.push(sessionObj);
        });
      }
    } catch (err) {
      console.warn('Supabase sessions fetch notice:', err);
    }
  }

  let sessions = db.chat_sessions
    .filter(s => s.user_id === userId && !s.is_archived)
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());

  if (policyId && policyId !== 'all') {
    sessions = sessions.filter(
      s => s.policy_id === policyId || s.category_id === `pol:${policyId}`
    );
  } else if (categoryId && categoryId !== 'all') {
    sessions = sessions.filter(s => (s.category_id || 'all') === categoryId);
  }

  if (search) {
    sessions = sessions.filter(s => s.title.toLowerCase().includes(search));
  }

  const enriched = sessions.map(s => ({
    ...s,
    message_count: db.chat_messages.filter(m => m.session_id === s.id).length,
  }));

  return NextResponse.json({ sessions: enriched });
}

export async function POST(req: NextRequest) {
  try {
    const userId = getUserIdFromCookie(req);
    if (!userId) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const policyId = body.policy_id && body.policy_id !== 'all' ? body.policy_id : undefined;
    const scopeKey = policyId ? `pol:${policyId}` : body.category_id || 'all';
    const scopeName = body.policy_title || body.category_name || 'All Policies';

    const newSession: ChatSession = {
      id: crypto.randomUUID(),
      user_id: userId,
      title: body.title || 'New Conversation',
      is_archived: false,
      category_id: scopeKey,
      category_name: scopeName,
      policy_id: policyId,
      policy_title: body.policy_title || undefined,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      message_count: 0,
    };

    db.chat_sessions.unshift(newSession);

    if (isSupabaseConfigured) {
      try {
        await supabaseAdmin.from('tb_chat_sessions').insert({
          id: newSession.id,
          user_id: newSession.user_id,
          title: newSession.title,
          category_id: scopeKey,
          category_name: scopeName,
          is_archived: false,
        });
      } catch (err) {
        console.warn('Supabase session insert notice:', err);
      }
    }

    return NextResponse.json({ session: newSession }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
