import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import crypto from 'crypto';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

export async function GET(req: NextRequest) {
  await db.syncFromSupabase(true);

  const { searchParams } = new URL(req.url);
  const categoryId = searchParams.get('category_id');
  const departmentId = searchParams.get('department_id');
  const role = searchParams.get('role') || 'employee';

  let policies = [...db.policies];

  if (categoryId && categoryId !== 'all') {
    policies = policies.filter(p => p.category_id === categoryId);
  }
  if (departmentId && departmentId !== 'all') {
    policies = policies.filter(p => p.department_id === departmentId);
  }

  // Populate relations
  const enriched = policies
    .map(p => {
      const category = db.categories.find(c => c.id === p.category_id);
      const department = db.departments.find(d => d.id === p.department_id);

      const allVersions = db.policy_versions.filter(v => v.policy_id === p.id);
      const publishedVersion = allVersions.find(v => v.status === 'published');
      const currentVersion =
        role === 'admin' || role === 'hr' ? allVersions[0] || null : publishedVersion || null;

      return {
        ...p,
        category,
        department,
        current_version: currentVersion,
        versions_count: allVersions.length,
        all_versions: role === 'admin' || role === 'hr' ? allVersions : undefined,
      };
    })
    .filter(p => role === 'admin' || role === 'hr' || p.current_version !== null);

  return NextResponse.json({
    policies: enriched,
    total: enriched.length,
    categories: db.categories,
    departments: db.departments,
  });
}

export async function POST(req: NextRequest) {
  try {
    await db.syncFromSupabase();
    const body = await req.json();
    const { title, code, category_id, department_id, description, user_id } = body;

    if (!title || !code || !category_id) {
      return NextResponse.json({ error: 'Title, code, and category are required' }, { status: 400 });
    }

    if (db.policies.some(p => p.code.toLowerCase() === code.toLowerCase())) {
      return NextResponse.json({ error: 'A policy with this code already exists' }, { status: 400 });
    }

    const validCategoryId = UUID_REGEX.test(category_id)
      ? category_id
      : db.categories[0]?.id || 'c1000000-0000-0000-0000-000000000001';
    const validDepartmentId =
      department_id && UUID_REGEX.test(department_id) ? department_id : null;

    const newPolicy = {
      id: crypto.randomUUID(),
      category_id: validCategoryId,
      department_id: validDepartmentId,
      title,
      code,
      description: description || '',
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    db.policies.unshift(newPolicy);

    if (isSupabaseConfigured) {
      const { error } = await supabaseAdmin.from('tb_policies').insert({
        id: newPolicy.id,
        category_id: newPolicy.category_id,
        department_id: newPolicy.department_id,
        title: newPolicy.title,
        code: newPolicy.code,
        description: newPolicy.description,
        is_active: newPolicy.is_active,
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    }

    const token = req.cookies.get('session_token')?.value;
    let actorId = user_id;
    if (!actorId && token) {
      try {
        const sessionData = JSON.parse(Buffer.from(token, 'base64').toString('utf-8'));
        actorId = sessionData.userId;
      } catch {}
    }

    db.audit_logs.unshift({
      id: `log-${Date.now()}`,
      user_id: actorId || 'admin-system',
      action: 'POLICY_CREATE',
      entity_type: 'policy',
      entity_id: newPolicy.id,
      details: { title, code, category_id: validCategoryId },
      created_at: new Date().toISOString(),
    });

    return NextResponse.json({ policy: newPolicy }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
