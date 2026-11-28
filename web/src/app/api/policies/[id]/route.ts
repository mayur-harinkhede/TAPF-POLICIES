import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { requireAuth } from '@/lib/security/authGuard';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;

  const isPrivileged = auth.user.role === 'admin' || auth.user.role === 'hr';
  const policy = db.policies.find(p => p.id === params.id);
  if (!policy) {
    return NextResponse.json({ error: 'Policy not found' }, { status: 404 });
  }

  const allVersions = db.policy_versions.filter(v => v.policy_id === params.id);
  const versions = isPrivileged
    ? allVersions
    : allVersions.filter(v => v.status === 'published');

  if (!isPrivileged && versions.length === 0) {
    return NextResponse.json({ error: 'Policy not found' }, { status: 404 });
  }

  return NextResponse.json({ policy, versions });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireAuth(req, { roles: ['admin', 'hr'] });
    if (auth.errorResponse) return auth.errorResponse;

    await db.syncFromSupabase(true);
    const policyId = params.id;
    const policyIndex = db.policies.findIndex(p => p.id === policyId);

    if (policyIndex === -1 && !isSupabaseConfigured) {
      return NextResponse.json({ error: 'Policy not found' }, { status: 404 });
    }

    const versionIds = db.policy_versions
      .filter(v => v.policy_id === policyId)
      .map(v => v.id);

    if (isSupabaseConfigured) {
      try {
        if (versionIds.length > 0) {
          await supabaseAdmin.from('tb_document_chunks').delete().in('version_id', versionIds);
          await supabaseAdmin.from('tb_policy_versions').delete().eq('policy_id', policyId);
        }
        await supabaseAdmin.from('tb_policies').delete().eq('id', policyId);
      } catch (err) {
        console.warn('Supabase policy delete notice:', err);
      }
    }

    db.document_chunks = db.document_chunks.filter(c => !versionIds.includes(c.version_id));
    db.policy_versions = db.policy_versions.filter(v => v.policy_id !== policyId);
    if (policyIndex !== -1) {
      db.policies.splice(policyIndex, 1);
    }

    db.audit_logs.unshift({
      id: `log-${Date.now()}`,
      user_id: auth.user.id,
      action: 'POLICY_DELETE',
      entity_type: 'policy',
      entity_id: policyId,
      details: { versions_removed: versionIds.length },
      created_at: new Date().toISOString(),
    });
    if (db.audit_logs.length > 1000) db.audit_logs.length = 1000;

    return NextResponse.json({ success: true, message: 'Policy successfully removed' });
  } catch (err) {
    console.error('Policy delete error:', err);
    return NextResponse.json({ error: 'Failed to remove policy' }, { status: 500 });
  }
}
