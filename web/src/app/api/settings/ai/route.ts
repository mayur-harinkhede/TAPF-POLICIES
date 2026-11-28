import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { db } from '@/lib/store/db';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { requireAuth } from '@/lib/security/authGuard';
import { checkRateLimit } from '@/lib/security/rateLimit';

const SAFE_MODEL_REGEX = /^[a-zA-Z0-9._-]{3,64}$/;

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, { roles: ['admin'] });
  if (auth.errorResponse) return auth.errorResponse;

  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const isKeyConfigured = Boolean(geminiKey && geminiKey.length > 5 && geminiKey !== 'your-gemini-api-key');

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const isSupabaseLive =
    isSupabaseConfigured &&
    Boolean(supabaseUrl && !supabaseUrl.includes('your-project') && !supabaseUrl.includes('mock-supabase'));

  return NextResponse.json({
    provider: process.env.AI_PROVIDER || 'gemini',
    chat_model: process.env.GEMINI_CHAT_MODEL || 'gemini-3.1-flash-lite',
    embedding_model: process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001',
    is_gemini_configured: isKeyConfigured,
    key_preview: isKeyConfigured ? `${geminiKey.slice(0, 6)}...${geminiKey.slice(-4)}` : null,
    is_supabase_configured: isSupabaseLive,
    supabase_url_preview: isSupabaseLive
      ? supabaseUrl.replace(/^https?:\/\//, '').slice(0, 20) + '...'
      : 'Not Connected (Running Local PDF Store)',
    database_mode: isSupabaseLive ? 'Supabase PostgreSQL + pgvector' : 'Local PDF In-Memory Index',
    indexed_policies_count: db.policies.length,
    indexed_chunks_count: db.document_chunks.length,
  });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req, { roles: ['admin'] });
    if (auth.errorResponse) return auth.errorResponse;

    const rate = checkRateLimit(`settings-ai:${auth.user.id}`, 10, 300_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many key update attempts. Wait ${rate.retryAfterSec}s.` },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
    }

    const { apiKey, model } = body;

    if (!apiKey || typeof apiKey !== 'string' || apiKey.trim().length < 10 || apiKey.trim().length > 200) {
      return NextResponse.json({ error: 'A valid Google Gemini API key is required.' }, { status: 400 });
    }

    const cleanKey = apiKey.trim();
    if (/[\r\n\s]/.test(cleanKey)) {
      return NextResponse.json({ error: 'API key contains invalid characters.' }, { status: 400 });
    }

    const requestedModel = typeof model === 'string' && model.trim() ? model.trim() : undefined;
    if (requestedModel && !SAFE_MODEL_REGEX.test(requestedModel)) {
      return NextResponse.json({ error: 'Invalid Gemini model name.' }, { status: 400 });
    }

    const testModel = requestedModel || process.env.GEMINI_CHAT_MODEL || 'gemini-3.1-flash-lite';
    const testUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(testModel)}:generateContent?key=${encodeURIComponent(cleanKey)}`;

    const res = await fetch(testUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Hello, please reply strictly with "OK".' }] }],
      }),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `Gemini API connection rejected (HTTP ${res.status}). Please verify the API key.` },
        { status: 400 }
      );
    }

    const data = await res.json();
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || 'Connected';

    process.env.GEMINI_API_KEY = cleanKey;
    if (requestedModel) process.env.GEMINI_CHAT_MODEL = requestedModel;

    try {
      const envPath = path.join(process.cwd(), '.env.local');
      if (fs.existsSync(envPath)) {
        let envContent = fs.readFileSync(envPath, 'utf-8');
        if (envContent.includes('GEMINI_API_KEY=')) {
          envContent = envContent.replace(/GEMINI_API_KEY=[^\r\n]*/, `GEMINI_API_KEY=${cleanKey}`);
        } else {
          envContent += `\nGEMINI_API_KEY=${cleanKey}\n`;
        }
        fs.writeFileSync(envPath, envContent, 'utf-8');
      }
    } catch (fsErr) {
      console.warn('Notice: Could not write key to .env.local:', fsErr);
    }

    return NextResponse.json({
      success: true,
      message: 'Google Gemini API Key verified and activated successfully!',
      test_reply: String(reply).trim().slice(0, 50),
      model: testModel,
    });
  } catch (err) {
    console.error('AI settings error:', err);
    return NextResponse.json({ error: 'Failed to verify or update AI settings' }, { status: 500 });
  }
}
