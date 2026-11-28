import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store/db';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import crypto from 'crypto';
import { requireAuth } from '@/lib/security/authGuard';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;

  // Derive role strictly from verified session/DB profile (never trust ?role= query param)
  const role = auth.user.role;

  await db.syncFromSupabase(true);

  const { searchParams } = new URL(req.url);
  const categoryId = searchParams.get('category_id');
  const departmentId = searchParams.get('department_id');

  let policies = [...db.policies];

  if (categoryId && categoryId !== 'all') {
    policies = policies.filter(p => p.category_id === categoryId);
  }
  if (departmentId && departmentId !== 'all') {
    policies = policies.filter(p => p.department_id === departmentId);
  }

  const isPrivileged = role === 'admin' || role === 'hr';

  const enriched = policies
    .map(p => {
      const category = db.categories.find(c => c.id === p.category_id);
      const department = db.departments.find(d => d.id === p.department_id);

      const allVersions = db.policy_versions.filter(v => v.policy_id === p.id);
      const publishedVersion = allVersions.find(v => v.status === 'published');
      const currentVersion = isPrivileged ? allVersions[0] || null : publishedVersion || null;

      return {
        ...p,
        category,
        department,
        current_version: currentVersion,
        versions_count: allVersions.length,
        all_versions: isPrivileged ? allVersions : undefined,
      };
    })
    .filter(p => isPrivileged || p.current_version !== null);

  return NextResponse.json({
    policies: enriched,
    total: enriched.length,
    categories: db.categories,
    departments: db.departments,
  });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req, { roles: ['admin', 'hr'] });
    if (auth.errorResponse) return auth.errorResponse;

    await db.syncFromSupabase();
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
    }

    const { title, code, category_id, department_id, description } = body;

    if (
      typeof title !== 'string' ||
      typeof code !== 'string' ||
      typeof category_id !== 'string' ||
      !title.trim() ||
      !code.trim() ||
      !category_id.trim()
    ) {
      return NextResponse.json({ error: 'Title, code, and category are required' }, { status: 400 });
    }

    const cleanTitle = title.trim().slice(0, 200);
    const cleanCode = code.trim().slice(0, 50);
    const cleanDesc = typeof description === 'string' ? description.trim().slice(0, 1000) : '';

    if (db.policies.some(p => p.code.toLowerCase() === cleanCode.toLowerCase())) {
      return NextResponse.json({ error: 'A policy with this code already exists' }, { status: 400 });
    }

    const validCategoryId = UUID_REGEX.test(category_id)
      ? category_id
      : db.categories[0]?.id || 'c1000000-0000-0000-0000-000000000001';
    const validDepartmentId =
      typeof department_id === 'string' && UUID_REGEX.test(department_id) ? department_id : null;

    const newPolicy = {
      id: crypto.randomUUID(),
      category_id: validCategoryId,
      department_id: validDepartmentId,
      title: cleanTitle,
      code: cleanCode,
      description: cleanDesc,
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
        return NextResponse.json({ error: 'Database insert failed' }, { status: 500 });
      }
    }

    db.audit_logs.unshift({
      id: `log-${Date.now()}`,
      user_id: auth.user.id,
      action: 'POLICY_CREATE',
      entity_type: 'policy',
      entity_id: newPolicy.id,
      details: { title: cleanTitle, code: cleanCode, category_id: validCategoryId },
      created_at: new Date().toISOString(),
    });
    if (db.audit_logs.length > 1000) db.audit_logs.length = 1000;

    return NextResponse.json({ policy: newPolicy }, { status: 201 });
  } catch (err) {
    console.error('Policy create error:', err);
    return NextResponse.json({ error: 'Failed to create policy' }, { status: 500 });
  }
}
