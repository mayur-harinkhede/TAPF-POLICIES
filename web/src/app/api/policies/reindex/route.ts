import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { requireAuth } from '@/lib/security/authGuard';

export const dynamic = 'force-dynamic';

const execFilePromise = promisify(execFile);

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req, { roles: ['admin', 'hr'] });
    if (auth.errorResponse) return auth.errorResponse;

    const rootDir = path.resolve(process.cwd(), '..');
    const ingestScript = path.join(rootDir, 'document_service', 'ingest_test_policies.py');
    const indexPath = path.join(process.cwd(), 'src', 'lib', 'store', 'active_policy_index.json');

    if (fs.existsSync(ingestScript)) {
      try {
        await execFilePromise('python', [ingestScript], { timeout: 30_000, maxBuffer: 10 * 1024 * 1024 });
      } catch (scriptErr) {
        console.warn('Ingest script execution notice:', scriptErr);
      }
    }

    if (fs.existsSync(indexPath)) {
      const raw = fs.readFileSync(indexPath, 'utf-8');
      const data = JSON.parse(raw);
      db.reloadFromIndex(data);

      return NextResponse.json({
        success: true,
        message: 'Active policy index successfully refreshed and loaded into memory.',
        policies_count: db.policies.length,
        versions_count: db.policy_versions.length,
        chunks_count: db.document_chunks.length,
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Active policy index was not found on disk, retained current in-memory index.',
      policies_count: db.policies.length,
    });
  } catch (err) {
    console.error('Reindex error:', err);
    return NextResponse.json({ error: 'Failed to reindex policies' }, { status: 500 });
  }
}
