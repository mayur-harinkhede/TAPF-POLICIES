import {
  UserProfile,
  Department,
  PolicyCategory,
  Policy,
  PolicyVersion,
  DocumentChunk,
  ChatSession,
  ChatMessage,
  AuditLog,
  AdminAnalyticsSummary,
} from '@/types';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import activePolicyIndex from './active_policy_index.json';

class DatabaseStore {
  // Common stop words to filter out meaningless query tokens
  private static STOP_WORDS = new Set([
    'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and', 'any', 'are', "aren't",
    'as', 'at', 'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both', 'but', 'by',
    'can', "can't", 'cannot', 'could', "couldn't", 'did', "didn't", 'do', 'does', "doesn't", 'doing',
    "don't", 'down', 'during', 'each', 'few', 'for', 'from', 'further', 'had', "hadn't", 'has', "hasn't",
    'have', "haven't", 'having', 'he', "he'd", "he'll", "he's", 'her', 'here', "here's", 'hers',
    'herself', 'him', 'himself', 'his', 'how', "how's", 'i', "i'd", "i'll", "i'm", "i've", 'if', 'in',
    'into', 'is', "isn't", 'it', "it's", 'its', 'itself', "let's", 'me', 'more', 'most', "mustn't", 'my',
    'myself', 'no', 'nor', 'not', 'of', 'off', 'on', 'once', 'only', 'or', 'other', 'ought', 'our', 'ours',
    'ourselves', 'out', 'over', 'own', 'same', "shan't", 'she', "she'd", "she'll", "she's", 'should',
    "shouldn't", 'so', 'some', 'such', 'than', 'that', "that's", 'the', 'their', 'theirs', 'them',
    'themselves', 'then', 'there', "there's", 'these', 'they', "they'd", "they'll", "they're", "they've",
    'this', 'those', 'through', 'to', 'too', 'under', 'until', 'up', 'very', 'was', "wasn't", 'we', "we'd",
    "we'll", "we're", "we've", 'were', "weren't", 'what', "what's", 'when', "when's", 'where', "where's",
    'which', 'while', 'who', "who's", 'whom', 'why', "why's", 'with', "won't", 'would', "wouldn't",
    'you', "you'd", "you'll", "you're", "you've", 'your', 'yours', 'yourself', 'yourselves',
    'policy', 'policies', 'rule', 'rules', 'guideline', 'guidelines', 'procedure', 'procedures',
    'tell', 'give', 'detail', 'details', 'info', 'information', 'regarding', 'bring', 'bringing',
    'know', 'want', 'please', 'find', 'get', 'like', 'explain', 'summarize', 'summary', 'overview', 'document'
  ]);

  private static LOW_SPECIFICITY_WORDS = new Set([
    'work', 'working', 'employee', 'employees', 'office', 'company', 'organization', 'corporate', 'staff', 'internal', 'day', 'days'
  ]);

  // Exact UUIDs synchronized with Supabase tb_departments
  departments: Department[] = [
    { id: 'd1000000-0000-0000-0000-000000000001', name: 'Human Resources', code: 'HR', description: 'People operations, talent acquisition, culture and employee benefits', created_at: '2024-01-01T00:00:00Z' },
    { id: 'd1000000-0000-0000-0000-000000000002', name: 'Information Technology', code: 'IT', description: 'Infrastructure, software systems, endpoint management and helpdesk', created_at: '2024-01-01T00:00:00Z' },
    { id: 'd1000000-0000-0000-0000-000000000003', name: 'Finance & Accounting', code: 'FIN', description: 'Financial reporting, budgets, payroll and reimbursements', created_at: '2024-01-01T00:00:00Z' },
    { id: 'd1000000-0000-0000-0000-000000000004', name: 'Legal & Compliance', code: 'LEGAL', description: 'Corporate governance, contracts, regulatory compliance and privacy', created_at: '2024-01-01T00:00:00Z' },
    { id: 'd1000000-0000-0000-0000-000000000005', name: 'Operations & Administration', code: 'OPS', description: 'Facilities, workplace safety, vendor logistics and security', created_at: '2024-01-01T00:00:00Z' },
  ];

  // Exact 13 UUIDs synchronized with Supabase tb_policy_categories
  categories: PolicyCategory[] = [
    { id: 'c1000000-0000-0000-0000-000000000001', name: 'HR Policies', description: 'General employment guidelines, onboarding and workplace standards', icon: 'Users', display_order: 1, created_at: '2024-01-01T00:00:00Z' },
    { id: 'c1000000-0000-0000-0000-000000000002', name: 'Leave and Attendance', description: 'Annual leave, casual leave, sick leave, maternity/paternity leave, and working hours', icon: 'Calendar', display_order: 2, created_at: '2024-01-01T00:00:00Z' },
    { id: 'c1000000-0000-0000-0000-000000000003', name: 'Employee Benefits', description: 'Health insurance, wellness programs, allowances, and bonuses', icon: 'Gift', display_order: 3, created_at: '2024-01-01T00:00:00Z' },
    { id: 'c1000000-0000-0000-0000-000000000004', name: 'Finance Policies', description: 'Corporate expenditure, credit cards, budget approvals, and payroll timelines', icon: 'DollarSign', display_order: 4, created_at: '2024-01-01T00:00:00Z' },
    { id: 'c1000000-0000-0000-0000-000000000005', name: 'Travel and Reimbursement', description: 'Domestic/international travel allowances, meals, conveyance and claiming processes', icon: 'Plane', display_order: 5, created_at: '2024-01-01T00:00:00Z' },
    { id: 'c1000000-0000-0000-0000-000000000006', name: 'IT Policies', description: 'Device usage, acceptable use, software installation and remote network access', icon: 'Laptop', display_order: 6, created_at: '2024-01-01T00:00:00Z' },
    { id: 'c1000000-0000-0000-0000-000000000007', name: 'Information Security', description: 'Password policies, clean desk policy, incident reporting, and data classification', icon: 'ShieldCheck', display_order: 7, created_at: '2024-01-01T00:00:00Z' },
    { id: 'c1000000-0000-0000-0000-000000000008', name: 'Data Privacy', description: 'Employee and customer data protection, GDPR/DPDP compliance, retention and disposal', icon: 'Lock', display_order: 8, created_at: '2024-01-01T00:00:00Z' },
    { id: 'c1000000-0000-0000-0000-000000000009', name: 'Workplace Safety', description: 'Emergency response, fire drills, health hazards and occupational safety', icon: 'AlertTriangle', display_order: 9, created_at: '2024-01-01T00:00:00Z' },
    { id: 'c1000000-0000-0000-0000-000000000010', name: 'Procurement', description: 'Vendor selection, purchase requisitions, competitive bidding and RFPs', icon: 'ShoppingCart', display_order: 10, created_at: '2024-01-01T00:00:00Z' },
    { id: 'c1000000-0000-0000-0000-000000000011', name: 'Administration', description: 'Office facilities, access badges, visitor management and stationery', icon: 'Building', display_order: 11, created_at: '2024-01-01T00:00:00Z' },
    { id: 'c1000000-0000-0000-0000-000000000012', name: 'Code of Conduct', description: 'Anti-harassment (POSH), ethics, conflicts of interest, and whistleblowing', icon: 'BookOpen', display_order: 12, created_at: '2024-01-01T00:00:00Z' },
    { id: 'c1000000-0000-0000-0000-000000000013', name: 'Other Company Policies', description: 'General organizational notices and miscellany', icon: 'HelpCircle', display_order: 99, created_at: '2024-01-01T00:00:00Z' },
  ];

  profiles: UserProfile[] = [];
  policies: Policy[] = (activePolicyIndex as any).policies || [];
  policy_versions: PolicyVersion[] = (activePolicyIndex as any).versions || [];
  document_chunks: DocumentChunk[] = (activePolicyIndex as any).chunks || [];

  chat_sessions: ChatSession[] = [];
  chat_messages: ChatMessage[] = [];
  audit_logs: AuditLog[] = [];

  private lastSyncAt = 0;

  /**
   * Synchronizes categories, departments, policies, versions, and chunks directly from Supabase tb_* tables.
   */
  async syncFromSupabase(force = false): Promise<void> {
    if (!isSupabaseConfigured) return;
    if (!force && Date.now() - this.lastSyncAt < 3000) return;

    try {
      const [catsRes, depsRes, polsRes, versRes, chunksRes] = await Promise.all([
        supabaseAdmin.from('tb_policy_categories').select('*').order('display_order', { ascending: true }),
        supabaseAdmin.from('tb_departments').select('*').order('name', { ascending: true }),
        supabaseAdmin.from('tb_policies').select('*').order('created_at', { ascending: false }),
        supabaseAdmin.from('tb_policy_versions').select('*').order('created_at', { ascending: false }),
        supabaseAdmin.from('tb_document_chunks').select('id,version_id,chunk_index,page_number,section_title,content,token_count,metadata').order('chunk_index', { ascending: true }),
      ]);

      if (catsRes.data && catsRes.data.length > 0) this.categories = catsRes.data;
      if (depsRes.data && depsRes.data.length > 0) this.departments = depsRes.data;

      if (polsRes.data) {
        this.policies = polsRes.data.map(p => ({ ...p }));
      }
      if (versRes.data) {
        this.policy_versions = versRes.data;
      }

      if (chunksRes.data) {
        this.document_chunks = chunksRes.data.map((c: any) => {
          const ver = this.policy_versions.find(v => v.id === c.version_id);
          const pol = ver ? this.policies.find(p => p.id === ver.policy_id) : undefined;
          const dep = pol ? this.departments.find(d => d.id === pol.department_id) : undefined;
          const cat = pol ? this.categories.find(ct => ct.id === pol.category_id) : undefined;

          if (pol && c.metadata?.suggested_questions && Array.isArray(c.metadata.suggested_questions)) {
            pol.suggested_questions = c.metadata.suggested_questions;
          }

          return {
            id: c.id,
            version_id: c.version_id,
            chunk_index: c.chunk_index,
            page_number: c.page_number,
            section_title: c.section_title || 'General',
            content: c.content,
            token_count: c.token_count,
            policy_title: pol?.title,
            policy_code: pol?.code,
            version_number: ver?.version_number,
            department_name: dep?.name,
            category_name: cat?.name,
          };
        });
      }

      this.lastSyncAt = Date.now();
    } catch (err) {
      console.warn('Supabase full sync notice:', err);
    }
  }

  reloadFromIndex(indexData: { policies?: Policy[]; versions?: PolicyVersion[]; chunks?: DocumentChunk[] }) {
    if (indexData.policies) this.policies = indexData.policies;
    if (indexData.versions) this.policy_versions = indexData.versions;
    if (indexData.chunks) this.document_chunks = indexData.chunks;
  }

  // Search chunks strictly enforcing published status and optional category/policy scoping
  searchChunks(query: string, matchLimit = 5, categoryId?: string, policyId?: string): { chunk: DocumentChunk; similarity: number }[] {
    const publishedChunks = this.document_chunks.filter(chunk => {
      const ver = this.policy_versions.find(v => v.id === chunk.version_id);
      if (!ver || ver.status !== 'published') return false;

      const policy = this.policies.find(
        p => p.id === ver.policy_id || p.code === chunk.policy_code || p.title === chunk.policy_title
      );

      if (policyId && policyId !== 'all') {
        const matchesPolicy =
          chunk.version_id === policyId ||
          chunk.policy_code === policyId ||
          (policy && policy.id === policyId) ||
          (chunk.policy_title && chunk.policy_title.toLowerCase() === policyId.toLowerCase());
        if (!matchesPolicy) return false;
      }

      if (categoryId && categoryId !== 'all') {
        const matchesDirect = policy && policy.category_id === categoryId;
        const cat = this.categories.find(c => c.id === categoryId);
        const matchesName =
          cat && chunk.category_name && chunk.category_name.toLowerCase() === cat.name.toLowerCase();
        if (!matchesDirect && !matchesName) return false;
      }

      return true;
    });

    if (publishedChunks.length === 0) return [];

    const rawTokens = query
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(t => t.length > 1);

    const queryTerms = rawTokens.filter(t => !DatabaseStore.STOP_WORDS.has(t));

    // Broad/overview question inside a scoped policy or category (e.g. "what is hr policies")
    const isBroadOverview =
      queryTerms.length === 0 ||
      (queryTerms.length <= 2 &&
        publishedChunks.some(
          c =>
            (c.policy_title || '').toLowerCase().includes(queryTerms.join(' ')) ||
            (c.category_name || '').toLowerCase().includes(queryTerms.join(' '))
        ) &&
        /\b(what|about|overview|summary|summarize|highlights|main|cover)\b/i.test(query));

    if (isBroadOverview && ((policyId && policyId !== 'all') || (categoryId && categoryId !== 'all'))) {
      return publishedChunks
        .slice()
        .sort((a, b) => a.chunk_index - b.chunk_index)
        .slice(0, matchLimit)
        .map(chunk => ({ chunk, similarity: 0.85 }));
    }

    if (queryTerms.length === 0) {
      return [];
    }

    const specificTerms = queryTerms.filter(t => !DatabaseStore.LOW_SPECIFICITY_WORDS.has(t));

    const scored = publishedChunks
      .map(chunk => {
        const contentLower = chunk.content.toLowerCase();
        const sectionLower = (chunk.section_title || '').toLowerCase();
        const policyLower = (chunk.policy_title || '').toLowerCase();

        let termMatchCount = 0;
        let specificTermMatchCount = 0;
        let weightedScore = 0;

        for (const term of queryTerms) {
          // Support singular/plural variations cleanly (e.g. "leaves" matches "leave")
          const stem = term.length > 4 && term.endsWith('s') ? term.slice(0, -1) : term;
          const wordRegex = new RegExp(`\\b(${term}|${stem}s?)\\b`, 'i');
          let termFound = false;
          if (wordRegex.test(contentLower)) {
            weightedScore += 1.0;
            termFound = true;
          }
          if (wordRegex.test(sectionLower)) {
            weightedScore += 1.5;
            termFound = true;
          }
          if (wordRegex.test(policyLower)) {
            weightedScore += 1.2;
            termFound = true;
          }
          if (termFound) {
            termMatchCount++;
            if (specificTerms.includes(term)) {
              specificTermMatchCount++;
            }
          }
        }

        if (specificTerms.length > 0 && specificTermMatchCount === 0) {
          return { chunk, similarity: 0, termMatchCount: 0 };
        }

        const termCoverage = termMatchCount / queryTerms.length;
        const normalizedScore = weightedScore / (queryTerms.length * 1.5);
        const similarity = Math.min(0.99, termCoverage * 0.6 + Math.min(1.0, normalizedScore) * 0.4);

        return { chunk, similarity, termMatchCount };
      })
      .filter(item => item.termMatchCount >= 1 && item.similarity >= 0.3)
      .sort((a, b) => b.similarity - a.similarity);

    return scored.slice(0, matchLimit).map(s => ({
      chunk: s.chunk,
      similarity: s.similarity,
    }));
  }

  getAnalytics(): AdminAnalyticsSummary {
    const totalQueries = this.chat_messages.filter(m => m.sender === 'user').length;
    const unansweredList = this.chat_messages
      .filter(m => m.sender === 'assistant' && m.is_fallback)
      .map((m, idx) => {
        const msgIdx = this.chat_messages.findIndex(x => x.id === m.id);
        const precedingQuery = msgIdx > 0 ? this.chat_messages[msgIdx - 1]?.content : 'Unknown inquiry';
        return {
          id: `unq-${idx + 1}`,
          query: precedingQuery,
          created_at: m.created_at,
          user_email: 'employee',
        };
      });

    const feedbacks = this.chat_messages.map(m => m.feedback).filter(Boolean);
    const helpfulCount = feedbacks.filter(f => f?.is_helpful).length;
    const helpfulRatio = feedbacks.length > 0 ? Math.round((helpfulCount / feedbacks.length) * 100) : 100;

    return {
      total_employees: this.profiles.length,
      total_policies: this.policies.length,
      total_published_versions: this.policy_versions.filter(v => v.status === 'published').length,
      total_queries_asked: totalQueries,
      helpfulness_percentage: helpfulRatio,
      unanswered_queries_count: unansweredList.length,
      top_categories: this.categories.slice(0, 5).map(c => ({
        name: c.name,
        query_count: this.chat_messages.filter(
          m => m.sender === 'user' && m.content.toLowerCase().includes(c.name.toLowerCase().split(' ')[0])
        ).length,
      })),
      recent_unanswered_queries: unansweredList.slice(0, 5),
    };
  }
}

const globalForDb = globalThis as unknown as {
  db: DatabaseStore | undefined;
};

export const db = globalForDb.db ?? new DatabaseStore();

if (process.env.NODE_ENV !== 'production') {
  globalForDb.db = db;
}
