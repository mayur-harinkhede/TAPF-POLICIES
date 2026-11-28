import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { aiProvider } from '@/lib/ai/provider';
import { DocumentChunk, Policy, PolicyVersion } from '@/types';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { requireAuth } from '@/lib/security/authGuard';
import { checkRateLimit } from '@/lib/security/rateLimit';

const execFilePromise = promisify(execFile);
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_UPLOAD_BYTES = (Number(process.env.MAX_UPLOAD_SIZE_MB) || 25) * 1024 * 1024;

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req, { roles: ['admin', 'hr'] });
    if (auth.errorResponse) return auth.errorResponse;

    const rate = checkRateLimit(`doc-upload:${auth.user.id}`, 10, 300_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many document uploads. Please wait ${rate.retryAfterSec}s.` },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } }
      );
    }

    await db.syncFromSupabase();

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    let isNewPolicy = formData.get('is_new_policy') === 'true';
    const policyIdInput = (formData.get('policy_id') as string) || '';
    const policyTitle = ((formData.get('title') as string) || '').slice(0, 200);
    const rawCategoryId = (formData.get('category_id') as string) || '';
    const rawDepartmentId = (formData.get('department_id') as string) || '';
    const policyCode = ((formData.get('code') as string) || '').slice(0, 50);
    const versionNumber = ((formData.get('version_number') as string) || '1.0').slice(0, 24);
    const effectiveDate = (formData.get('effective_date') as string) || new Date().toISOString().split('T')[0];
    const summary = ((formData.get('summary') as string) || 'Initial document ingestion').slice(0, 500);

    const categoryId = UUID_REGEX.test(rawCategoryId)
      ? rawCategoryId
      : db.categories[0]?.id || 'c1000000-0000-0000-0000-000000000001';
    const departmentId = UUID_REGEX.test(rawDepartmentId)
      ? rawDepartmentId
      : db.departments[0]?.id || 'd1000000-0000-0000-0000-000000000001';

    const validActorUuid = UUID_REGEX.test(auth.user.id) ? auth.user.id : null;

    if (!file) {
      return NextResponse.json({ error: 'Policy file is required' }, { status: 400 });
    }

    // Sanitize filename to prevent path traversal (../, drive letters, control chars)
    const rawBasename = path.basename(file.name || 'policy_document.pdf');
    const filename = rawBasename.replace(/[^a-zA-Z0-9._ -]/g, '_').trim() || 'policy_document.pdf';
    const ext = filename.split('.').pop()?.toLowerCase();
    if (!['pdf', 'docx', 'doc', 'txt', 'md'].includes(ext || '')) {
      return NextResponse.json(
        { error: 'Invalid file format. Only PDF, DOCX, and TXT policy documents are permitted.' },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: `File must be between 1 byte and ${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))} MB.` },
        { status: 400 }
      );
    }

    // 1. Validate magic bytes & save buffer safely inside tempDir
    const fileBuffer = Buffer.from(await file.arrayBuffer());
    if (ext === 'pdf' && !fileBuffer.subarray(0, 5).toString('ascii').startsWith('%PDF-')) {
      return NextResponse.json(
        { error: 'Uploaded file does not have a valid PDF signature (%PDF-).' },
        { status: 400 }
      );
    }
    if (ext === 'docx' && (fileBuffer[0] !== 0x50 || fileBuffer[1] !== 0x4b)) {
      return NextResponse.json(
        { error: 'Uploaded file does not have a valid DOCX archive signature.' },
        { status: 400 }
      );
    }

    const tempDir = path.resolve(process.cwd(), '..', 'test_policies');
    if (!fsSync.existsSync(tempDir)) {
      await fs.mkdir(tempDir, { recursive: true });
    }
    const tempFilePath = path.resolve(tempDir, filename);
    if (!tempFilePath.startsWith(tempDir + path.sep)) {
      return NextResponse.json({ error: 'Invalid filename path' }, { status: 400 });
    }
    await fs.writeFile(tempFilePath, fileBuffer);

    // 2. Extract clean text and semantic chunks via Python PyMuPDF / python-docx
    const scriptPath = path.resolve(process.cwd(), '..', 'document_service', 'extract_pdf.py');
    let extractedChunks: Array<{
      chunk_index: number;
      page_number: number;
      section_title: string;
      content: string;
      token_count: number;
    }> = [];
    let totalPages = 1;

    try {
      const { stdout } = await execFilePromise(
        'python',
        [scriptPath, '--file', tempFilePath, '--chunk-size', '380'],
        {
          timeout: 30_000,
          maxBuffer: 25 * 1024 * 1024,
          env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
        }
      );

      const jsonLine = stdout.trim().split(/\r?\n/).pop() || '{}';
      const extractedData = JSON.parse(jsonLine);
      totalPages = extractedData.total_pages || 1;
      extractedChunks = extractedData.chunks || [];
    } catch (pyErr: any) {
      console.error('Document extraction error:', pyErr);
      return NextResponse.json(
        {
          error: `Failed to extract readable text from "${filename}": ${pyErr.message}. Please ensure it is a valid text-searchable PDF or DOCX file.`,
        },
        { status: 422 }
      );
    }

    if (extractedChunks.length === 0) {
      return NextResponse.json(
        {
          error: `No readable text could be extracted from "${filename}". If this is a scanned image PDF without embedded text, please run OCR first before uploading.`,
        },
        { status: 422 }
      );
    }

    // 3. Determine or create Policy record (with valid UUID)
    let policy: Policy | undefined;
    if (!isNewPolicy && policyIdInput) {
      policy = db.policies.find(p => p.id === policyIdInput);
    }

    const cleanTitle =
      policyTitle.trim() || filename.replace(/\.[^/.]+$/, '').replace(/[\(\)_-]/g, ' ').trim();
    const codeBase = cleanTitle.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    const requestedCode = policyCode.trim() || `${codeBase || 'POL'}-${Date.now().toString().slice(-4)}`;

    if (!policy) {
      isNewPolicy = true;
      const newPolicyId = crypto.randomUUID();
      // Guarantee unique code
      const uniqueCode = db.policies.some(p => p.code.toLowerCase() === requestedCode.toLowerCase())
        ? `${requestedCode}-${Date.now().toString().slice(-3)}`
        : requestedCode;

      policy = {
        id: newPolicyId,
        category_id: categoryId,
        department_id: departmentId,
        title: cleanTitle,
        code: uniqueCode,
        description: `Official approved company policy for ${cleanTitle}.`,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      db.policies.unshift(policy);

      if (isSupabaseConfigured) {
        const { error: sbPolicyErr } = await supabaseAdmin.from('tb_policies').upsert({
          id: policy.id,
          category_id: policy.category_id,
          department_id: policy.department_id,
          title: policy.title,
          code: policy.code,
          description: policy.description,
          is_active: true,
        });
        if (sbPolicyErr) {
          console.error('Supabase policy insert error:', sbPolicyErr);
        }
      }
    }

    // 4. Upload raw file to Supabase Storage if configured
    let storagePath = `policies/${filename}`;
    if (isSupabaseConfigured) {
      try {
        const privatePath = `private/${policy.code}/v${versionNumber}/${filename}`;
        const bucketName = process.env.SUPABASE_POLICY_BUCKET || 'tb_policy_documents';
        const { error: uploadErr } = await supabaseAdmin.storage
          .from(bucketName)
          .upload(privatePath, fileBuffer, {
            contentType: file.type || 'application/pdf',
            upsert: true,
          });
        if (!uploadErr) {
          storagePath = privatePath;
        }
      } catch (storageErr) {
        console.warn('Supabase storage upload notice:', storageErr);
      }
    }

    // 5. Generate PDF-specific suggested questions via Gemini
    const suggestedQuestions = await aiProvider.generateSuggestedQuestions(policy.title, extractedChunks);
    policy.suggested_questions = suggestedQuestions;

    // 6. Create Policy Version in DRAFT state (NEVER auto-published!)
    const versionId = crypto.randomUUID();
    const newVersion: PolicyVersion = {
      id: versionId,
      policy_id: policy.id,
      version_number: versionNumber,
      status: 'draft',
      effective_date: effectiveDate,
      file_path: storagePath,
      file_name: filename,
      file_type: file.type || (ext === 'pdf' ? 'application/pdf' : 'application/docx'),
      file_size_bytes: file.size,
      total_pages: totalPages,
      summary,
      uploaded_by: validActorUuid,
      approved_by: null,
      published_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      chunks_count: extractedChunks.length,
    };

    db.policy_versions.unshift(newVersion);

    // 7. Batch-embed all chunks in 1 lightweight Gemini :batchEmbedContents request
    const category = db.categories.find(c => c.id === policy!.category_id);
    const department = db.departments.find(d => d.id === policy!.department_id);

    const textsToEmbed = extractedChunks.map(
      c => `${policy!.title} - ${c.section_title}\n${c.content}`
    );
    const embeddings = await aiProvider.generateEmbeddingsBatch(textsToEmbed);

    const chunkRecordsForSupabase: any[] = [];
    for (let idx = 0; idx < extractedChunks.length; idx++) {
      const c = extractedChunks[idx];
      const chunkId = crypto.randomUUID();
      const embedding = embeddings[idx];

      const chunkObj: DocumentChunk = {
        id: chunkId,
        version_id: versionId,
        chunk_index: c.chunk_index,
        page_number: c.page_number,
        section_title: (c.section_title || 'General').slice(0, 250),
        content: c.content,
        token_count: c.token_count,
        policy_title: policy.title,
        policy_code: policy.code,
        version_number: versionNumber,
        department_name: department?.name,
        category_name: category?.name,
      };
      db.document_chunks.push(chunkObj);

      chunkRecordsForSupabase.push({
        id: chunkId,
        version_id: versionId,
        chunk_index: c.chunk_index,
        page_number: c.page_number,
        section_title: (c.section_title || 'General').slice(0, 250),
        content: c.content,
        token_count: c.token_count,
        embedding: embedding ? JSON.stringify(embedding) : null,
        metadata: idx === 0 && suggestedQuestions.length > 0 ? { suggested_questions: suggestedQuestions } : {},
      });
    }

    // 8. Sync version & chunks to Supabase tb_policy_versions & tb_document_chunks
    if (isSupabaseConfigured) {
      const { error: verErr } = await supabaseAdmin.from('tb_policy_versions').upsert({
        id: newVersion.id,
        policy_id: newVersion.policy_id,
        version_number: newVersion.version_number,
        status: newVersion.status,
        effective_date: newVersion.effective_date,
        file_path: newVersion.file_path,
        file_name: newVersion.file_name,
        file_type: newVersion.file_type,
        file_size_bytes: newVersion.file_size_bytes,
        total_pages: newVersion.total_pages,
        summary: newVersion.summary,
        uploaded_by: validActorUuid,
      });
      if (verErr) {
        console.error('Supabase version upsert error:', verErr);
      }

      for (let i = 0; i < chunkRecordsForSupabase.length; i += 25) {
        const batch = chunkRecordsForSupabase.slice(i, i + 25);
        const { error: chkErr } = await supabaseAdmin.from('tb_document_chunks').insert(batch);
        if (chkErr) {
          console.error('Supabase chunks insert error:', chkErr);
        }
      }
    }

    // 9. Audit log
    db.audit_logs.unshift({
      id: `log-${Date.now()}`,
      user_id: validActorUuid || 'system',
      action: 'DOCUMENT_UPLOAD_AND_PROCESS',
      entity_type: 'policy_version',
      entity_id: versionId,
      details: {
        filename,
        policy_title: policy.title,
        policy_code: policy.code,
        version_number: versionNumber,
        chunks_generated: extractedChunks.length,
        suggested_questions_count: suggestedQuestions.length,
        status: 'draft',
      },
      created_at: new Date().toISOString(),
    });

    return NextResponse.json({
      success: true,
      message:
        'Document cleanly extracted, embedded with Gemini, and stored as DRAFT. Review the extracted text below and click "Approve & Publish".',
      policy,
      version: newVersion,
      chunks_count: extractedChunks.length,
      chunks_preview: extractedChunks.slice(0, 6),
      suggested_questions: suggestedQuestions,
    });
  } catch (err: any) {
    console.error('Process document error:', err);
    return NextResponse.json({ error: err.message || 'Failed to process document' }, { status: 500 });
  }
}
