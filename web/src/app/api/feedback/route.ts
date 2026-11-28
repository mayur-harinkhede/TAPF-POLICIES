import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { Feedback } from '@/types';
import { requireAuth } from '@/lib/security/authGuard';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;
    const actorUserId = auth.user.id;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
    }

    const { message_id, is_helpful, comment } = body;

    if (!message_id || typeof message_id !== 'string') {
      return NextResponse.json({ error: 'message_id is required' }, { status: 400 });
    }

    const message = db.chat_messages.find(m => m.id === message_id);
    if (!message) {
      return NextResponse.json({ error: 'Message not found' }, { status: 404 });
    }

    const ownerSession = db.chat_sessions.find(s => s.id === message.session_id);
    if (ownerSession && ownerSession.user_id !== actorUserId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const cleanComment = typeof comment === 'string' ? comment.trim().slice(0, 500) : null;

    const feedbackObj: Feedback = {
      id: `fb-${Date.now()}`,
      message_id,
      user_id: actorUserId,
      is_helpful: Boolean(is_helpful),
      comment: cleanComment,
      created_at: new Date().toISOString(),
    };

    message.feedback = feedbackObj;

    if (isSupabaseConfigured) {
      try {
        await supabaseAdmin.from('tb_feedback').insert({
          id: feedbackObj.id,
          message_id: feedbackObj.message_id,
          user_id: feedbackObj.user_id,
          is_helpful: feedbackObj.is_helpful,
          comment: feedbackObj.comment,
        });
      } catch (err) {
        console.warn('Supabase feedback sync notice:', err);
      }
    }

    db.audit_logs.unshift({
      id: `log-${Date.now()}`,
      user_id: actorUserId,
      action: 'FEEDBACK_SUBMIT',
      entity_type: 'feedback',
      entity_id: feedbackObj.id,
      details: {
        message_id,
        is_helpful: feedbackObj.is_helpful,
        has_comment: Boolean(cleanComment),
      },
      created_at: new Date().toISOString(),
    });
    if (db.audit_logs.length > 1000) db.audit_logs.length = 1000;

    return NextResponse.json({ success: true, feedback: feedbackObj });
  } catch (err) {
    console.error('Feedback error:', err);
    return NextResponse.json({ error: 'Failed to submit feedback' }, { status: 500 });
  }
}
