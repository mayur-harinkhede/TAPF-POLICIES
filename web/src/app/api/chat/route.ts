import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { executeRAGQuery } from '@/lib/ai/rag';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { ChatMessage, ChatSession } from '@/types';
import crypto from 'crypto';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { query, session_id, user_id, category_id, department_id, policy_id, policy_title } = body;

    if (!query || typeof query !== 'string' || !query.trim()) {
      return NextResponse.json({ error: 'Query text is required' }, { status: 400 });
    }

    if (query.length > 1000) {
      return NextResponse.json({ error: 'Query exceeds character limit (1000 chars)' }, { status: 400 });
    }

    // Authenticate user via session cookie
    const token = req.cookies.get('session_token')?.value;
    let targetUserId: string | null = null;
    if (token) {
      try {
        const sessionData = JSON.parse(Buffer.from(token, 'base64').toString('utf-8'));
        targetUserId = sessionData.userId;
      } catch {}
    }
    if (!targetUserId && user_id) {
      targetUserId = user_id;
    }

    if (!targetUserId || !UUID_REGEX.test(targetUserId)) {
      return NextResponse.json(
        { error: 'Authentication required. Please sign in to access the Policy Assistant.' },
        { status: 401 }
      );
    }

    // Verify user exists AND is approved in Supabase
    let userProfile = db.profiles.find(p => p.id === targetUserId);
    if (isSupabaseConfigured) {
      const { data: sbProfile } = await supabaseAdmin
        .from('tb_profiles')
        .select('*, departments:tb_departments(name)')
        .eq('id', targetUserId)
        .maybeSingle();

      if (!sbProfile) {
        db.profiles = db.profiles.filter(p => p.id !== targetUserId);
        const res = NextResponse.json(
          { error: 'Account has been deleted or is no longer registered.' },
          { status: 401 }
        );
        res.cookies.delete('session_token');
        return res;
      }

      if (!sbProfile.is_active) {
        return NextResponse.json(
          { error: 'Your account is pending Administrator approval.' },
          { status: 403 }
        );
      }

      userProfile = {
        id: sbProfile.id,
        email: sbProfile.email,
        full_name: sbProfile.full_name || sbProfile.email,
        role: sbProfile.role || 'employee',
        department_id: sbProfile.department_id,
        department_name: sbProfile.departments?.name || 'Corporate',
        job_title: sbProfile.job_title || 'Staff Member',
        is_active: sbProfile.is_active,
        approval_status: 'approved',
        created_at: sbProfile.created_at,
        updated_at: sbProfile.updated_at,
      };
    } else if (!userProfile || !userProfile.is_active) {
      return NextResponse.json({ error: 'Account not found or pending approval.' }, { status: 403 });
    }

    // Determine scope tag saved in tb_chat_sessions.category_id
    const scopeKey = policy_id && policy_id !== 'all' ? `pol:${policy_id}` : category_id || 'all';
    const scopeName =
      policy_title || body.category_name || (category_id === 'all' ? 'All Policies' : category_id);

    let targetSessionId = session_id && UUID_REGEX.test(session_id) ? session_id : null;

    if (!targetSessionId) {
      targetSessionId = crypto.randomUUID();
      const newSession: ChatSession = {
        id: targetSessionId,
        user_id: targetUserId,
        title: query.slice(0, 45) + (query.length > 45 ? '...' : ''),
        is_archived: false,
        category_id: scopeKey,
        category_name: scopeName,
        policy_id: policy_id && policy_id !== 'all' ? policy_id : undefined,
        policy_title: policy_title || undefined,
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

    // Execute RAG for policy questions (using Gemini)
    const ragResult = await executeRAGQuery({
      sessionId: targetSessionId,
      userId: targetUserId,
      query: query.trim(),
      categoryId: category_id,
      policyId: policy_id,
      policyTitle: policy_title,
      departmentId: department_id,
    });

    // Persist session and both messages to Supabase
    if (isSupabaseConfigured) {
      try {
        await supabaseAdmin.from('tb_chat_sessions').upsert({
          id: targetSessionId,
          user_id: targetUserId,
          title: query.slice(0, 45) + (query.length > 45 ? '...' : ''),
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
  } catch (err: any) {
    console.error('Chat API error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
