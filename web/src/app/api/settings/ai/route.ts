import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { db } from '@/lib/store/db';
import { isSupabaseConfigured } from '@/lib/supabase/client';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const isKeyConfigured = Boolean(geminiKey && geminiKey.length > 5 && geminiKey !== 'your-gemini-api-key');

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const isSupabaseLive = isSupabaseConfigured && Boolean(supabaseUrl && !supabaseUrl.includes('your-project') && !supabaseUrl.includes('mock-supabase'));

  return NextResponse.json({
    provider: process.env.AI_PROVIDER || 'gemini',
    chat_model: process.env.GEMINI_CHAT_MODEL || 'gemini-2.0-flash',
    embedding_model: process.env.GEMINI_EMBEDDING_MODEL || 'text-embedding-004',
    is_gemini_configured: isKeyConfigured,
    key_preview: isKeyConfigured ? `${geminiKey.slice(0, 6)}...${geminiKey.slice(-4)}` : null,
    is_supabase_configured: isSupabaseLive,
    supabase_url_preview: isSupabaseLive ? supabaseUrl.replace(/^https?:\/\//, '').slice(0, 20) + '...' : 'Not Connected (Running Local PDF Store)',
    database_mode: isSupabaseLive ? 'Supabase PostgreSQL + pgvector' : 'Local PDF In-Memory Index',
    indexed_policies_count: db.policies.length,
    indexed_chunks_count: db.document_chunks.length,
  });
}

export async function POST(req: NextRequest) {
  try {
    const { apiKey, model } = await req.json();

    if (!apiKey || typeof apiKey !== 'string' || apiKey.trim().length < 5) {
      return NextResponse.json({ error: 'A valid Google Gemini API key is required.' }, { status: 400 });
    }

    const cleanKey = apiKey.trim();
    const testModel = model || process.env.GEMINI_CHAT_MODEL || 'gemini-2.0-flash';
    const testUrl = `https://generativelanguage.googleapis.com/v1beta/models/${testModel}:generateContent?key=${cleanKey}`;

    // Test the API key against Google Gemini API directly
    const res = await fetch(testUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Hello, please reply strictly with "OK".' }] }],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json({
        error: `Gemini API connection rejected (${res.status}): ${errText.slice(0, 150)}`,
      }, { status: 400 });
    }

    const data = await res.json();
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || 'Connected';

    // Set in runtime process environment
    process.env.GEMINI_API_KEY = cleanKey;
    if (model) process.env.GEMINI_CHAT_MODEL = model;

    // Persist to web/.env.local if possible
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
      test_reply: reply.trim(),
      model: testModel,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
