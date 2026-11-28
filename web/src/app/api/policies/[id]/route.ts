import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const policy = db.policies.find(p => p.id === params.id);
  if (!policy) {
    return NextResponse.json({ error: 'Policy not found' }, { status: 404 });
  }
  const versions = db.policy_versions.filter(v => v.policy_id === params.id);
  return NextResponse.json({ policy, versions });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await db.syncFromSupabase(true);
    const policyId = params.id;
    const policyIndex = db.policies.findIndex(p => p.id === policyId);

    if (policyIndex === -1 && !isSupabaseConfigured) {
      return NextResponse.json({ error: 'Policy not found' }, { status: 404 });
    }

    // Find versions belonging to this policy
    const versionIds = db.policy_versions
      .filter(v => v.policy_id === policyId)
      .map(v => v.id);

    // Remove chunks & versions in Supabase first (cascade/explicit)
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

    // Remove chunks
    db.document_chunks = db.document_chunks.filter(c => !versionIds.includes(c.version_id));

    // Remove versions
    db.policy_versions = db.policy_versions.filter(v => v.policy_id !== policyId);

    // Remove policy
    if (policyIndex !== -1) {
      db.policies.splice(policyIndex, 1);
    }

    return NextResponse.json({ success: true, message: 'Policy successfully removed' });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
