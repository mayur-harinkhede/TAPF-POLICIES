import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { executeRAGQuery } from '@/lib/ai/rag';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { ChatMessage, ChatSession } from '@/types';
import crypto from 'crypto';
import { requireAuth } from '@/lib/security/authGuard';
import { checkRateLimit } from '@/lib/security/rateLimit';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SELF_PROFILE_QUERY_REGEX =
  /\b(who\s+am\s+i|what(?:'s|\s+is)\s+my\s+(?:full\s+)?(?:name|role|job\s+title|designation|department|email|profile)|tell\s+me\s+(?:about\s+)?my\s+(?:name|role|email|department|profile))\b/i;

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const currentUser = auth.user;

    const maxPerMinute = Math.max(5, Number(process.env.RATE_LIMIT_MAX_REQUESTS_PER_MINUTE) || 25);
    const rate = checkRateLimit(`chat:${currentUser.id}`, maxPerMinute, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Rate limit reached. Please wait ${rate.retryAfterSec}s before sending another question.` },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
    }

    const { query, session_id, category_id, department_id, policy_id, policy_title } = body;

    if (!query || typeof query !== 'string' || !query.trim()) {
      return NextResponse.json({ error: 'Query text is required' }, { status: 400 });
    }

    if (query.length > 1000) {
      return NextResponse.json({ error: 'Query exceeds character limit (1000 chars)' }, { status: 400 });
    }

    const safePolicyId = typeof policy_id === 'string' ? policy_id.slice(0, 64) : undefined;
    const safeCategoryId = typeof category_id === 'string' ? category_id.slice(0, 64) : undefined;
    const safePolicyTitle = typeof policy_title === 'string' ? policy_title.slice(0, 200) : undefined;

    const scopeKey = safePolicyId && safePolicyId !== 'all' ? `pol:${safePolicyId}` : safeCategoryId || 'all';
    const scopeName =
      safePolicyTitle ||
      (typeof body.category_name === 'string' ? body.category_name.slice(0, 120) : undefined) ||
      (safeCategoryId === 'all' ? 'All Policies' : safeCategoryId || 'All Policies');

    let targetSessionId =
      typeof session_id === 'string' && UUID_REGEX.test(session_id) ? session_id : null;

    // Verify ownership if an existing session_id was supplied (blocks cross-user session tampering)
    if (targetSessionId) {
      const localSess = db.chat_sessions.find(s => s.id === targetSessionId);
      if (localSess && localSess.user_id !== currentUser.id) {
        return NextResponse.json({ error: 'Forbidden session access' }, { status: 403 });
      }
      if (!localSess && isSupabaseConfigured) {
        const { data: sbSess } = await supabaseAdmin
          .from('tb_chat_sessions')
          .select('id, user_id')
          .eq('id', targetSessionId)
          .maybeSingle();
        if (sbSess && sbSess.user_id !== currentUser.id) {
          return NextResponse.json({ error: 'Forbidden session access' }, { status: 403 });
        }
      }
    }

    if (!targetSessionId) {
      targetSessionId = crypto.randomUUID();
      const newSession: ChatSession = {
        id: targetSessionId,
        user_id: currentUser.id,
        title: query.trim().slice(0, 45) + (query.trim().length > 45 ? '...' : ''),
        is_archived: false,
        category_id: scopeKey,
        category_name: scopeName,
        policy_id: safePolicyId && safePolicyId !== 'all' ? safePolicyId : undefined,
        policy_title: safePolicyTitle,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        message_count: 0,
      };
      db.chat_sessions.unshift(newSession);
    }

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      session_id: targetSessionId,
      sender: 'user',
      content: query.trim(),
      citations: [],
      is_fallback: false,
      created_at: new Date().toISOString(),
    };
    db.chat_messages.push(userMessage);

    // Answer logged-in user identity/profile questions directly from verified session (0 Gemini tokens)
    const ragResult = SELF_PROFILE_QUERY_REGEX.test(query.trim())
      ? {
          message: {
            id: crypto.randomUUID(),
            session_id: targetSessionId,
            sender: 'assistant' as const,
            content: `You are signed in as **${currentUser.full_name}** (${currentUser.email}).\n\n- **Role:** ${currentUser.role.toUpperCase()}\n- **Job Title:** ${currentUser.job_title || 'Staff Member'}\n- **Department:** ${currentUser.department_name || 'Corporate'}`,
            citations: [],
            is_fallback: false,
            retrieved_chunk_ids: [],
            created_at: new Date().toISOString(),
          },
          retrievedChunks: [],
        }
      : await executeRAGQuery({
          sessionId: targetSessionId,
          userId: currentUser.id,
          query: query.trim(),
          categoryId: safeCategoryId,
          policyId: safePolicyId,
          policyTitle: safePolicyTitle,
          departmentId: typeof department_id === 'string' ? department_id : undefined,
        });

    if (SELF_PROFILE_QUERY_REGEX.test(query.trim())) {
      db.chat_messages.push(ragResult.message);
    }

    if (isSupabaseConfigured) {
      try {
        await supabaseAdmin.from('tb_chat_sessions').upsert({
          id: targetSessionId,
          user_id: currentUser.id,
          title: query.trim().slice(0, 45) + (query.trim().length > 45 ? '...' : ''),
          category_id: scopeKey,
          category_name: scopeName,
          updated_at: new Date().toISOString(),
        });

        const validChunkUuids = (ragResult.message.retrieved_chunk_ids || []).filter(id =>
          UUID_REGEX.test(id)
        );

        await supabaseAdmin.from('tb_chat_messages').insert([
          {
            id: userMessage.id,
            session_id: targetSessionId,
            sender: 'user',
            content: query.trim(),
            citations: [],
            is_fallback: false,
          },
          {
            id: ragResult.message.id,
            session_id: targetSessionId,
            sender: 'assistant',
            content: ragResult.message.content,
            citations: ragResult.message.citations,
            is_fallback: ragResult.message.is_fallback,
            retrieved_chunk_ids: validChunkUuids,
          },
        ]);
      } catch (sbErr) {
        console.warn('Supabase chat persistence notice:', sbErr);
      }
    }

    return NextResponse.json({
      session_id: targetSessionId,
      user_message: userMessage,
      assistant_message: ragResult.message,
      citations: ragResult.message.citations,
      is_fallback: ragResult.message.is_fallback,
    });
  } catch (err) {
    console.error('Chat API error:', err);
    return NextResponse.json(
      { error: 'Unable to process your question right now. Please try again.' },
      { status: 500 }
    );
  }
}
