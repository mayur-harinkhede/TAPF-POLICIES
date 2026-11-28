import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { ChatSession } from '@/types';
import crypto from 'crypto';
import { requireAuth } from '@/lib/security/authGuard';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;
  const userId = auth.user.id;

  const { searchParams } = new URL(req.url);
  const search = searchParams.get('search')?.toLowerCase().slice(0, 120);
  const categoryId = searchParams.get('category_id');
  const policyId = searchParams.get('policy_id');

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
    const auth = await requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const userId = auth.user.id;

    const body = await req.json().catch(() => ({}));
    const policyId =
      typeof body.policy_id === 'string' && body.policy_id !== 'all'
        ? body.policy_id.slice(0, 64)
        : undefined;
    const scopeKey = policyId
      ? `pol:${policyId}`
      : typeof body.category_id === 'string'
        ? body.category_id.slice(0, 64)
        : 'all';
    const scopeName =
      (typeof body.policy_title === 'string' ? body.policy_title.slice(0, 200) : undefined) ||
      (typeof body.category_name === 'string' ? body.category_name.slice(0, 120) : undefined) ||
      'All Policies';
    const cleanTitle =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim().slice(0, 200)
        : 'New Conversation';

    const newSession: ChatSession = {
      id: crypto.randomUUID(),
      user_id: userId,
      title: cleanTitle,
      is_archived: false,
      category_id: scopeKey,
      category_name: scopeName,
      policy_id: policyId,
      policy_title: typeof body.policy_title === 'string' ? body.policy_title.slice(0, 200) : undefined,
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
  } catch (err) {
    console.error('Session create error:', err);
    return NextResponse.json({ error: 'Failed to create conversation' }, { status: 500 });
  }
}
