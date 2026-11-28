import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { Feedback } from '@/types';

export async function POST(req: NextRequest) {
  try {
    const { message_id, user_id, is_helpful, comment } = await req.json();

    const token = req.cookies.get('session_token')?.value;
    let actorUserId = user_id;
    if (!actorUserId && token) {
      try {
        const sessionData = JSON.parse(Buffer.from(token, 'base64').toString('utf-8'));
        actorUserId = sessionData.userId;
      } catch {}
    }
    actorUserId = actorUserId || 'anonymous-employee';

    if (!message_id) {
      return NextResponse.json({ error: 'message_id is required' }, { status: 400 });
    }

    const message = db.chat_messages.find(m => m.id === message_id);
    if (!message) {
      return NextResponse.json({ error: 'Message not found' }, { status: 404 });
    }

    const feedbackObj: Feedback = {
      id: `fb-${Date.now()}`,
      message_id,
      user_id: actorUserId,
      is_helpful: Boolean(is_helpful),
      comment: comment || null,
      created_at: new Date().toISOString(),
    };

    message.feedback = feedbackObj;

    // Sync feedback to Supabase tb_feedback if live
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

    // Audit log
    db.audit_logs.unshift({
      id: `log-${Date.now()}`,
      user_id: actorUserId,
      action: 'FEEDBACK_SUBMIT',
      entity_type: 'feedback',
      entity_id: feedbackObj.id,
      details: {
        message_id,
        is_helpful: feedbackObj.is_helpful,
        has_comment: Boolean(comment),
      },
      created_at: new Date().toISOString(),
    });

    return NextResponse.json({ success: true, feedback: feedbackObj });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
