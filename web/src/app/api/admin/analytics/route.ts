import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  let analytics = db.getAnalytics();
  if (isSupabaseConfigured) {
    try {
      const { data: viewData } = await supabaseAdmin.from('tb_v_policy_analytics').select('*').single();
      if (viewData) {
        analytics = {
          ...analytics,
          total_queries_asked: viewData.total_user_questions ?? analytics.total_queries_asked,
          total_policies: viewData.active_policies_count ?? analytics.total_policies,
          total_published_versions: viewData.published_versions_count ?? analytics.total_published_versions,
          unanswered_queries_count: viewData.fallback_queries_count ?? analytics.unanswered_queries_count,
        };
      }
    } catch {}
  }
  return NextResponse.json({ analytics });
}
