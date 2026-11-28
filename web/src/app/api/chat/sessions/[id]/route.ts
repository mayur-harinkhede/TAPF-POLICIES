import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: { id: string } | Promise<{ id: string }> }
) {
  const resolvedParams = await Promise.resolve(context.params);
  const sessionId = resolvedParams.id;
  let session = db.chat_sessions.find(s => s.id === sessionId);
  let messages = db.chat_messages
    .filter(m => m.session_id === sessionId)
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

  if (isSupabaseConfigured) {
    try {
      const [sesRes, msgRes] = await Promise.all([
        supabaseAdmin.from('tb_chat_sessions').select('*').eq('id', sessionId).maybeSingle(),
        supabaseAdmin.from('tb_chat_messages').select('*').eq('session_id', sessionId).order('created_at', { ascending: true }),
      ]);
      if (sesRes.data) session = sesRes.data;
      if (msgRes.data && msgRes.data.length > 0) messages = msgRes.data;
    } catch {}
  }

  if (!session) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }

  return NextResponse.json({ session, messages });
}

export async function DELETE(
  req: NextRequest,
  context: { params: { id: string } | Promise<{ id: string }> }
) {
  const resolvedParams = await Promise.resolve(context.params);
  const sessionId = resolvedParams.id;

  db.chat_sessions = db.chat_sessions.filter(s => s.id !== sessionId);
  db.chat_messages = db.chat_messages.filter(m => m.session_id !== sessionId);

  if (isSupabaseConfigured) {
    try {
      await supabaseAdmin.from('tb_chat_messages').delete().eq('session_id', sessionId);
      await supabaseAdmin.from('tb_chat_sessions').delete().eq('id', sessionId);
    } catch {}
  }

  return NextResponse.json({ success: true });
}
