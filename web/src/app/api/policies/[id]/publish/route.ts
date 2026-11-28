import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { requireAuth } from '@/lib/security/authGuard';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireAuth(req, { roles: ['admin', 'hr'] });
    if (auth.errorResponse) return auth.errorResponse;

    await db.syncFromSupabase(true);

    const policyId = params.id;
    const body = await req.json().catch(() => ({}));
    const { version_id } = body;
    const validActorUuid = UUID_REGEX.test(auth.user.id) ? auth.user.id : null;

    if (!version_id || typeof version_id !== 'string') {
      return NextResponse.json({ error: 'version_id is required' }, { status: 400 });
    }

    const policy = db.policies.find(p => p.id === policyId);
    if (!policy) {
      return NextResponse.json({ error: 'Policy not found' }, { status: 404 });
    }

    const version = db.policy_versions.find(v => v.id === version_id && v.policy_id === policyId);
    if (!version) {
      return NextResponse.json({ error: 'Policy version not found' }, { status: 404 });
    }

    db.policy_versions.forEach(v => {
      if (v.policy_id === policyId && v.id !== version_id && v.status === 'published') {
        v.status = 'superseded';
        v.updated_at = new Date().toISOString();
      }
    });

    version.status = 'published';
    version.approved_by = validActorUuid;
    version.published_at = new Date().toISOString();
    version.updated_at = new Date().toISOString();

    if (isSupabaseConfigured) {
      await supabaseAdmin
        .from('tb_policy_versions')
        .update({ status: 'superseded', updated_at: new Date().toISOString() })
        .eq('policy_id', policyId)
        .eq('status', 'published')
        .neq('id', version_id);

      const { error: pubErr } = await supabaseAdmin
        .from('tb_policy_versions')
        .update({
          status: 'published',
          approved_by: validActorUuid,
          published_at: version.published_at,
          updated_at: version.updated_at,
        })
        .eq('id', version_id);

      if (pubErr) {
        return NextResponse.json({ error: 'Database publish failed' }, { status: 500 });
      }
    }

    db.audit_logs.unshift({
      id: `log-${Date.now()}`,
      user_id: validActorUuid || 'system',
      action: 'POLICY_APPROVE_AND_PUBLISH',
      entity_type: 'policy_version',
      entity_id: version.id,
      details: {
        policy_title: policy.title,
        policy_code: policy.code,
        version_number: version.version_number,
        previous_published_superseded: true,
      },
      created_at: new Date().toISOString(),
    });
    if (db.audit_logs.length > 1000) db.audit_logs.length = 1000;

    return NextResponse.json({ success: true, version });
  } catch (err) {
    console.error('Publish policy error:', err);
    return NextResponse.json({ error: 'Failed to publish policy' }, { status: 500 });
  }
}
