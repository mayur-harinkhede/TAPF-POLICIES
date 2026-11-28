export type UserRole = 'employee' | 'hr' | 'admin';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export type PolicyVersionStatus = 'draft' | 'under_review' | 'published' | 'superseded' | 'archived';

export type MessageSender = 'user' | 'assistant';

export interface UserProfile {
  id: string;
  email: string;
  password?: string;
  full_name: string;
  role: UserRole;
  department_id?: string | null;
  department_name?: string | null;
  job_title?: string | null;
  is_active: boolean;
  approval_status?: ApprovalStatus;
  created_at: string;
  updated_at: string;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  created_at: string;
}

export interface PolicyCategory {
  id: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  display_order: number;
  created_at: string;
}

export interface Policy {
  id: string;
  category_id: string;
  department_id?: string | null;
  title: string;
  code: string;
  description?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  category?: PolicyCategory;
  department?: Department;
  current_version?: PolicyVersion | null;
  versions_count?: number;
  suggested_questions?: Array<{
    title: string;
    query: string;
    answer?: string;
    reference?: string;
  }>;
}

export interface PolicyVersion {
  id: string;
  policy_id: string;
  version_number: string;
  status: PolicyVersionStatus;
  effective_date: string;
  file_path: string;
  file_name: string;
  file_type: string;
  file_size_bytes: number;
  total_pages: number;
  summary?: string | null;
  uploaded_by?: string | null;
  approved_by?: string | null;
  published_at?: string | null;
  created_at: string;
  updated_at: string;
  chunks_count?: number;
}

export interface DocumentChunk {
  id: string;
  version_id: string;
  chunk_index: number;
  page_number: number;
  section_title: string;
  content: string;
  token_count: number;
  similarity?: number;
  policy_title?: string;
  policy_code?: string;
  version_number?: string;
  department_name?: string;
  category_name?: string;
}

export interface Citation {
  document_title: string;
  policy_code: string;
  version_number: string;
  department?: string;
  category?: string;
  section_title: string;
  page_number: number;
  snippet?: string;
}

export interface ChatSession {
  id: string;
  user_id: string;
  title: string;
  is_archived: boolean;
  category_id?: string;
  category_name?: string;
  policy_id?: string;
  policy_title?: string;
  created_at: string;
  updated_at: string;
  message_count?: number;
}

export interface ChatMessage {
  id: string;
  session_id: string;
  sender: MessageSender;
  content: string;
  citations: Citation[];
  is_fallback: boolean;
  retrieved_chunk_ids?: string[];
  feedback?: Feedback | null;
  created_at: string;
}

export interface Feedback {
  id: string;
  message_id: string;
  user_id: string;
  is_helpful: boolean;
  comment?: string | null;
  created_at: string;
}

export interface AuditLog {
  id: string;
  user_id?: string | null;
  user_email?: string | null;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  details: Record<string, any>;
  ip_address?: string | null;
  created_at: string;
}

export interface AdminAnalyticsSummary {
  total_employees: number;
  total_policies: number;
  total_published_versions: number;
  total_queries_asked: number;
  helpfulness_percentage: number;
  unanswered_queries_count: number;
  top_categories: { name: string; query_count: number }[];
  recent_unanswered_queries: { id: string; query: string; created_at: string; user_email?: string }[];
}
