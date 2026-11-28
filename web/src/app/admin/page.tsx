'use client';

import React, { useState, useEffect } from 'react';
import Navbar from '@/components/layout/Navbar';
import {
  BarChart3,
  UploadCloud,
  FileText,
  ShieldCheck,
  Users,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Plus,
  RefreshCw,
  Search,
  Check,
  X,
  FileCheck2,
  Filter,
  Eye,
  Layers,
  ArrowUpRight,
  Trash2,
} from 'lucide-react';
import { Policy, PolicyCategory, Department, AdminAnalyticsSummary, AuditLog, UserProfile } from '@/types';
import { formatDate, formatDateTime } from '@/lib/utils';

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<'pending' | 'overview' | 'upload' | 'policies' | 'employees' | 'audit'>('overview');
  const [analytics, setAnalytics] = useState<AdminAnalyticsSummary | null>(null);
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [categories, setCategories] = useState<PolicyCategory[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [employees, setEmployees] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Upload state
  const [uploadMode, setUploadMode] = useState<'new' | 'existing'>('new');
  const [newPolicyTitle, setNewPolicyTitle] = useState<string>('');
  const [newPolicyCode, setNewPolicyCode] = useState<string>('');
  const [newCategoryId, setNewCategoryId] = useState<string>('c1000000-0000-0000-0000-000000000001');
  const [newDepartmentId, setNewDepartmentId] = useState<string>('d1000000-0000-0000-0000-000000000001');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [selectedPolicyId, setSelectedPolicyId] = useState<string>('');
  const [versionNumber, setVersionNumber] = useState<string>('1.0');
  const [effectiveDate, setEffectiveDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [versionSummary, setVersionSummary] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processedResult, setProcessedResult] = useState<any>(null);

  // Auto-fill title from selected file
  const handleFileSelect = (file: File | null) => {
    setUploadFile(file);
    if (file && (!newPolicyTitle || newPolicyTitle.trim() === '')) {
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[\(\)_-]/g, ' ').trim();
      setNewPolicyTitle(cleanName);
      const codePrefix = cleanName.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
      setNewPolicyCode(`${codePrefix || 'POL'}-${new Date().getFullYear()}`);
    }
  };

  // Create Policy Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newDescription, setNewDescription] = useState('');

  // Status message & pending role selection state
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [pendingRoles, setPendingRoles] = useState<Record<string, string>>({});

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    setIsLoading(true);
    try {
      const [anRes, polRes, empRes, logRes] = await Promise.all([
        fetch('/api/admin/analytics').then(r => r.json()),
        fetch('/api/policies?role=admin').then(r => r.json()),
        fetch('/api/admin/employees').then(r => r.json()),
        fetch('/api/admin/audit-logs').then(r => r.json()),
      ]);

      if (anRes.analytics) setAnalytics(anRes.analytics);
      if (polRes.policies) {
        setPolicies(polRes.policies);
        if (polRes.policies.length > 0 && !selectedPolicyId) {
          setSelectedPolicyId(polRes.policies[0].id);
        }
      }
      if (polRes.categories && polRes.categories.length > 0) {
        setCategories(polRes.categories);
        if (!polRes.categories.some((c: PolicyCategory) => c.id === newCategoryId)) {
          setNewCategoryId(polRes.categories[0].id);
        }
      }
      if (polRes.departments && polRes.departments.length > 0) {
        setDepartments(polRes.departments);
        if (!polRes.departments.some((d: Department) => d.id === newDepartmentId)) {
          setNewDepartmentId(polRes.departments[0].id);
        }
      }
      if (empRes.employees) {
        setEmployees(empRes.employees);
        const hasPending = empRes.employees.some((e: UserProfile) => !e.is_active || e.approval_status === 'pending');
        if (hasPending && activeTab === 'overview') {
          // If there are pending users, auto-prompt or keep count visible
        }
      }
      if (logRes.logs) setAuditLogs(logRes.logs);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const showNotification = (msg: string) => {
    setActionMessage(msg);
    setTimeout(() => setActionMessage(null), 4000);
  };

  // Approve employee registration
  const handleApproveEmployee = async (userId: string, role = 'employee') => {
    try {
      const res = await fetch('/api/admin/employees', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: userId,
          action: 'approve',
          role,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showNotification('Registration approved! The employee can now sign in and use the policy chatbot.');
        loadAllData();
      } else {
        alert(data.error || 'Failed to approve');
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  // Reject employee registration
  const handleRejectEmployee = async (userId: string) => {
    if (!confirm('Are you sure you want to reject this registration request?')) return;
    try {
      const res = await fetch('/api/admin/employees', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: userId,
          action: 'reject',
        }),
      });
      const data = await res.json();
      if (data.success) {
        showNotification('Registration request rejected.');
        loadAllData();
      } else {
        alert(data.error || 'Failed to reject');
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  // Delete policy
  const handleDeletePolicy = async (policyId: string, policyTitle: string) => {
    if (!confirm(`Are you sure you want to permanently delete "${policyTitle}" and all its extracted chunks?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/policies/${policyId}`, { method: 'DELETE' });
      if (res.ok) {
        showNotification(`Policy "${policyTitle}" was successfully deleted.`);
        loadAllData();
      } else {
        const d = await res.json();
        alert(d.error || 'Failed to delete policy');
      }
    } catch (e: any) {
      alert(e.message || 'Failed to delete policy');
    }
  };

  // Upload and process document
  const handleProcessDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) {
      alert('Please select a PDF or DOCX policy file to upload.');
      return;
    }
    if (uploadMode === 'existing' && !selectedPolicyId) {
      alert('Please select an existing target policy to update.');
      return;
    }
    if (uploadMode === 'new' && !newPolicyTitle.trim()) {
      alert('Please enter a policy title for this document.');
      return;
    }

    setIsProcessing(true);
    setProcessedResult(null);

    const formData = new FormData();
    formData.append('file', uploadFile);
    formData.append('is_new_policy', uploadMode === 'new' ? 'true' : 'false');
    if (uploadMode === 'existing') {
      formData.append('policy_id', selectedPolicyId);
    } else {
      formData.append('title', newPolicyTitle.trim());
      formData.append('category_id', newCategoryId);
      formData.append('department_id', newDepartmentId);
      formData.append('code', newPolicyCode.trim());
    }
    formData.append('version_number', versionNumber);
    formData.append('effective_date', effectiveDate);
    formData.append('summary', versionSummary);

    try {
      const res = await fetch('/api/documents/process', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (data.success) {
        setProcessedResult(data);
        showNotification('Document parsed & chunks generated. Stored as DRAFT pending approval.');
        loadAllData();
      } else {
        alert(data.error || 'Failed to process document');
      }
    } catch (err: any) {
      alert(err.message || 'Processing error');
    } finally {
      setIsProcessing(false);
    }
  };

  // Publish policy version
  const handlePublishVersion = async (policyId: string, versionId: string) => {
    try {
      const res = await fetch(`/api/policies/${policyId}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version_id: versionId }),
      });
      const data = await res.json();
      if (data.success) {
        showNotification('Policy version approved and published to all employees!');
        loadAllData();
      } else {
        alert(data.error || 'Failed to publish');
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  // Create new policy
  const handleCreatePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/policies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle,
          code: newCode,
          category_id: newCategoryId,
          department_id: newDepartmentId || null,
          description: newDescription,
        }),
      });
      const data = await res.json();
      if (data.policy) {
        showNotification(`Policy ${data.policy.code} created successfully.`);
        setShowCreateModal(false);
        setNewTitle('');
        setNewCode('');
        setNewDescription('');
        loadAllData();
      } else {
        alert(data.error || 'Failed to create policy');
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  // Update employee role or active status
  const handleUpdateEmployee = async (userId: string, newRole: string, isActive: boolean) => {
    try {
      const res = await fetch('/api/admin/employees', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: userId,
          role: newRole,
          is_active: isActive,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showNotification('Employee permissions updated.');
        loadAllData();
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  // Delete employee permanently
  const handleDeleteEmployee = async (userId: string, fullName: string) => {
    if (!confirm(`Permanently delete employee account "${fullName}"? They will immediately lose all login access.`)) {
      return;
    }
    try {
      const res = await fetch(`/api/admin/employees?user_id=${encodeURIComponent(userId)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        showNotification(`Employee "${fullName}" permanently deleted.`);
        loadAllData();
      } else {
        alert(data.error || 'Failed to delete employee');
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  const pendingEmployees = employees.filter(e => !e.is_active || e.approval_status === 'pending');

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Navbar />

      {/* Action Notification Banner */}
      {actionMessage && (
        <div className="bg-emerald-600 text-white text-xs font-semibold py-2.5 px-4 text-center flex items-center justify-center space-x-2 animate-in fade-in">
          <CheckCircle2 className="h-4 w-4" />
          <span>{actionMessage}</span>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Pending Registrations Alert Banner */}
        {pendingEmployees.length > 0 && (
          <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 rounded-2xl p-4 sm:p-5 text-white shadow-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-in fade-in">
            <div className="flex items-center space-x-3.5">
              <div className="h-11 w-11 rounded-xl bg-white/25 flex items-center justify-center font-bold text-white flex-shrink-0">
                <Clock className="h-6 w-6 animate-pulse" />
              </div>
              <div>
                <h4 className="font-bold text-sm sm:text-base">
                  {pendingEmployees.length} Employee Registration{pendingEmployees.length > 1 ? 's' : ''} Awaiting Admin Approval
                </h4>
                <p className="text-xs text-amber-100 mt-0.5">
                  Newly registered staff cannot access the policy chatbot until approved by an administrator.
                </p>
              </div>
            </div>
            <button
              onClick={() => setActiveTab('pending')}
              className="bg-white text-amber-900 font-bold px-4 py-2.5 rounded-xl text-xs hover:bg-amber-50 transition shadow-sm self-start sm:self-auto flex items-center space-x-2 cursor-pointer"
            >
              <span>Review & Approve ({pendingEmployees.length})</span>
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Admin Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200/80 pb-6">
          <div>
            <div className="flex items-center space-x-2">
              <span className="rounded-md bg-purple-100 p-1.5 text-purple-700">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Policy Governance Portal</h1>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Manage enterprise policies, automated document ingestion, employee access, and audit trails.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center space-x-2 rounded-xl bg-purple-600 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-700 transition shadow-sm cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Create Policy Metadata</span>
            </button>
            <button
              onClick={loadAllData}
              className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition cursor-pointer"
              title="Refresh Data"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 space-x-6 sm:space-x-8 text-sm font-medium overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveTab('pending')}
            className={`pb-3 border-b-2 flex items-center space-x-2 transition cursor-pointer whitespace-nowrap ${
              activeTab === 'pending'
                ? 'border-amber-600 text-amber-700 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>Pending Approvals</span>
            {pendingEmployees.length > 0 && (
              <span className="ml-1 rounded-full bg-rose-600 text-white text-[10px] font-bold px-2 py-0.5 animate-pulse">
                {pendingEmployees.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('overview')}
            className={`pb-3 border-b-2 flex items-center space-x-2 transition cursor-pointer whitespace-nowrap ${
              activeTab === 'overview'
                ? 'border-purple-600 text-purple-700 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            <span>Overview & Analytics</span>
          </button>

          <button
            onClick={() => setActiveTab('upload')}
            className={`pb-3 border-b-2 flex items-center space-x-2 transition cursor-pointer whitespace-nowrap ${
              activeTab === 'upload'
                ? 'border-purple-600 text-purple-700 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <UploadCloud className="h-4 w-4" />
            <span>Upload & Ingestion Pipeline</span>
          </button>

          <button
            onClick={() => setActiveTab('policies')}
            className={`pb-3 border-b-2 flex items-center space-x-2 transition cursor-pointer whitespace-nowrap ${
              activeTab === 'policies'
                ? 'border-purple-600 text-purple-700 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileText className="h-4 w-4" />
            <span>Policy Versioning ({policies.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('employees')}
            className={`pb-3 border-b-2 flex items-center space-x-2 transition cursor-pointer whitespace-nowrap ${
              activeTab === 'employees'
                ? 'border-purple-600 text-purple-700 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Users className="h-4 w-4" />
            <span>Employee Roles ({employees.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('audit')}
            className={`pb-3 border-b-2 flex items-center space-x-2 transition cursor-pointer whitespace-nowrap ${
              activeTab === 'audit'
                ? 'border-purple-600 text-purple-700 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>Audit Trail</span>
          </button>
        </div>

        {/* ========================================================================= */}
        {/* TAB 0: PENDING APPROVALS */}
        {/* ========================================================================= */}
        {activeTab === 'pending' && (
          <div className="space-y-6 animate-in fade-in">
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
              <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-gradient-to-r from-amber-50/60 to-white">
                <div>
                  <h3 className="font-bold text-slate-900 text-base flex items-center space-x-2">
                    <Clock className="h-5 w-5 text-amber-600" />
                    <span>Employee Access Approvals</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Review and grant policy chatbot access to newly registered TAPF employees.
                  </p>
                </div>
                <span className="rounded-full bg-amber-100 border border-amber-300 text-amber-800 px-3 py-1 text-xs font-bold w-fit">
                  {pendingEmployees.length} Pending Approval{pendingEmployees.length !== 1 ? 's' : ''}
                </span>
              </div>

              {pendingEmployees.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <div className="mx-auto h-12 w-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <h4 className="font-bold text-slate-800 text-sm">All Registrations Approved</h4>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    There are currently no employees waiting for registration approval. New accounts will appear here automatically.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  <div className="hidden sm:grid sm:grid-cols-12 bg-slate-50 px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    <div className="col-span-4">Employee Details</div>
                    <div className="col-span-2">Department</div>
                    <div className="col-span-2">Assign Role</div>
                    <div className="col-span-2">Registered At</div>
                    <div className="col-span-2 text-right">Actions</div>
                  </div>

                  {pendingEmployees.map(emp => (
                    <div
                      key={emp.id}
                      className="p-5 sm:px-6 sm:py-4 flex flex-col sm:grid sm:grid-cols-12 sm:items-center gap-4 hover:bg-slate-50/80 transition"
                    >
                      <div className="sm:col-span-4 flex items-center space-x-3">
                        <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white font-bold flex items-center justify-center shadow-xs flex-shrink-0">
                          {emp.full_name ? emp.full_name[0].toUpperCase() : 'U'}
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-900 text-xs sm:text-sm">{emp.full_name}</h4>
                          <p className="text-[11px] text-slate-500">{emp.email}</p>
                        </div>
                      </div>

                      <div className="sm:col-span-2 text-xs text-slate-700">
                        <span className="font-medium bg-slate-100 px-2 py-0.5 rounded text-slate-700">
                          {emp.department_name || 'General Staff'}
                        </span>
                      </div>

                      <div className="sm:col-span-2">
                        <select
                          value={pendingRoles[emp.id] || emp.role || 'employee'}
                          onChange={e => setPendingRoles(prev => ({ ...prev, [emp.id]: e.target.value }))}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        >
                          <option value="employee">Employee</option>
                          <option value="hr">HR</option>
                          <option value="admin">Admin</option>
                        </select>
                      </div>

                      <div className="sm:col-span-2 text-xs text-slate-400">
                        {formatDate(emp.created_at)}
                      </div>

                      <div className="sm:col-span-2 flex items-center justify-end space-x-2">
                        <button
                          onClick={() => {
                            const assignedRole = (pendingRoles[emp.id] || emp.role || 'employee') as any;
                            handleApproveEmployee(emp.id, assignedRole);
                          }}
                          className="flex items-center space-x-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 text-xs font-semibold shadow-xs transition cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Approve</span>
                        </button>

                        <button
                          onClick={() => handleRejectEmployee(emp.id)}
                          className="flex items-center space-x-1 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 1: OVERVIEW & ANALYTICS */}
        {/* ========================================================================= */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* KPI Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-1">
                <p className="text-xs font-medium text-slate-500">Total Published Policies</p>
                <div className="flex items-baseline space-x-2">
                  <span className="text-2xl font-bold text-slate-900">
                    {analytics?.total_published_versions || policies.length}
                  </span>
                  <span className="text-xs text-emerald-600 font-medium">100% Approved</span>
                </div>
              </div>

              <div
                onClick={() => setActiveTab('pending')}
                className={`bg-white p-5 rounded-2xl border shadow-2xs space-y-1 cursor-pointer transition ${
                  pendingEmployees.length > 0
                    ? 'border-amber-300 bg-amber-50/30 hover:border-amber-400'
                    : 'border-slate-200/80'
                }`}
              >
                <p className="text-xs font-medium text-slate-500 flex items-center justify-between">
                  <span>Pending Registrations</span>
                  {pendingEmployees.length > 0 && (
                    <span className="h-2 w-2 rounded-full bg-amber-500 animate-ping" />
                  )}
                </p>
                <div className="flex items-baseline space-x-2">
                  <span className={`text-2xl font-bold ${pendingEmployees.length > 0 ? 'text-amber-700' : 'text-slate-900'}`}>
                    {pendingEmployees.length}
                  </span>
                  <span className="text-xs text-amber-700 font-semibold underline">
                    {pendingEmployees.length > 0 ? 'Review Now' : 'Zero Pending'}
                  </span>
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-1">
                <p className="text-xs font-medium text-slate-500">Employee Inquiries</p>
                <div className="flex items-baseline space-x-2">
                  <span className="text-2xl font-bold text-slate-900">
                    {analytics?.total_queries_asked || 0}
                  </span>
                  <span className="text-xs text-blue-600 font-medium">Across Staff</span>
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-1">
                <p className="text-xs font-medium text-slate-500">Helpfulness Score</p>
                <div className="flex items-baseline space-x-2">
                  <span className="text-2xl font-bold text-emerald-600">
                    {analytics?.helpfulness_percentage || 100}%
                  </span>
                  <span className="text-xs text-slate-400">Feedback</span>
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-1">
                <p className="text-xs font-medium text-slate-500">Unanswered / Gaps</p>
                <div className="flex items-baseline space-x-2">
                  <span className="text-2xl font-bold text-amber-600">
                    {analytics?.unanswered_queries_count || 0}
                  </span>
                  <span className="text-xs text-amber-700 font-medium">HR Review</span>
                </div>
              </div>
            </div>

            {/* Split row: Top Categories & Unanswered Questions */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Frequently Inquired Categories */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs space-y-4">
                <h3 className="font-bold text-slate-900 text-sm flex items-center space-x-2">
                  <BarChart3 className="h-4 w-4 text-purple-600" />
                  <span>Most Queried Policy Areas</span>
                </h3>
                <div className="space-y-3">
                  {analytics?.top_categories.map((cat, i) => (
                    <div key={i} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-700">{cat.name}</span>
                        <span className="text-slate-500">{cat.query_count} queries</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-purple-600 h-2 rounded-full"
                          style={{ width: `${Math.min(100, (cat.query_count / 60) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Policy Gaps / Unanswered Queries Alert */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center space-x-2">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    <span>Unanswered Inquiries (Policy Gaps)</span>
                  </h3>
                  <span className="text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    HR Action Required
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Questions where the assistant triggered fallback because no approved company policy covered the topic:
                </p>
                <div className="space-y-2.5">
                  {analytics?.recent_unanswered_queries.map(q => (
                    <div
                      key={q.id}
                      className="p-3 rounded-xl border border-amber-100 bg-amber-50/50 text-xs space-y-1"
                    >
                      <p className="font-semibold text-slate-800">"{q.query}"</p>
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>Asked by: {q.user_email || 'Employee'}</span>
                        <span>{formatDate(q.created_at)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: DOCUMENT UPLOAD & INGESTION PIPELINE */}
        {/* ========================================================================= */}
        {activeTab === 'upload' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Upload Form */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs space-y-5">
              <div>
                <h3 className="text-base font-bold text-slate-900">Upload & Ingest Policy Document</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Upload PDF or DOCX file. The system will extract text, page boundaries, headings, and generate vector embeddings.
                </p>
              </div>

              {/* Crucial Enterprise Notice */}
              <div className="rounded-xl bg-purple-50 p-4 border border-purple-100 text-xs text-purple-900 space-y-1">
                <p className="font-bold flex items-center space-x-1.5">
                  <ShieldCheck className="h-4 w-4 text-purple-700" />
                  <span>Two-Phase Enterprise Approval Workflow</span>
                </p>
                <p className="text-[11px] text-purple-700 leading-relaxed">
                  Uploaded documents are initially created with status <strong>DRAFT</strong> and are <strong>never</strong> exposed to employees automatically. You can review the extracted chunks before clicking "Approve & Publish".
                </p>
              </div>

              <form onSubmit={handleProcessDocument} className="space-y-4 text-xs">
                {/* Mode Selector */}
                <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setUploadMode('new')}
                    className={`flex-1 py-1.5 rounded-lg transition ${
                      uploadMode === 'new'
                        ? 'bg-white text-purple-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    + Upload New Policy Document
                  </button>
                  <button
                    type="button"
                    onClick={() => setUploadMode('existing')}
                    disabled={policies.length === 0}
                    className={`flex-1 py-1.5 rounded-lg transition disabled:opacity-40 ${
                      uploadMode === 'existing'
                        ? 'bg-white text-purple-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Update Existing Policy ({policies.length})
                  </button>
                </div>

                {uploadMode === 'new' ? (
                  <div className="space-y-3 p-3 bg-purple-50/40 rounded-xl border border-purple-100">
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        Policy Title <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={newPolicyTitle}
                        onChange={e => setNewPolicyTitle(e.target.value)}
                        placeholder="e.g. HR Policy Manual 2023"
                        required={uploadMode === 'new'}
                        className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="font-semibold text-slate-700 block mb-1">Policy Category</label>
                        <select
                          value={newCategoryId}
                          onChange={e => setNewCategoryId(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                        >
                          {categories.map(c => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="font-semibold text-slate-700 block mb-1">Department</label>
                        <select
                          value={newDepartmentId}
                          onChange={e => setNewDepartmentId(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                        >
                          {departments.map(d => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Policy Code</label>
                      <input
                        type="text"
                        value={newPolicyCode}
                        onChange={e => setNewPolicyCode(e.target.value)}
                        placeholder="e.g. HR-POL-2023 (or auto-generated)"
                        className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500 font-mono"
                      />
                    </div>
                  </div>
                ) : (
                  /* Select Existing Target Policy */
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Target Policy</label>
                    <select
                      value={selectedPolicyId}
                      onChange={e => setSelectedPolicyId(e.target.value)}
                      required={uploadMode === 'existing'}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    >
                      <option value="">-- Choose Existing Policy --</option>
                      {policies.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.code} - {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Version & Effective Date */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Version Number</label>
                    <input
                      type="text"
                      value={versionNumber}
                      onChange={e => setVersionNumber(e.target.value)}
                      placeholder="e.g. 1.0 or 2023.1"
                      required
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Effective Date</label>
                    <input
                      type="date"
                      value={effectiveDate}
                      onChange={e => setEffectiveDate(e.target.value)}
                      required
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </div>

                {/* Summary of Changes */}
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Change Summary / Version Notes</label>
                  <textarea
                    rows={2}
                    value={versionSummary}
                    onChange={e => setVersionSummary(e.target.value)}
                    placeholder="Briefly describe what this policy covers..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                {/* File Drop Area */}
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Select File (PDF / DOCX)</label>
                  <div className="border-2 border-dashed border-slate-300 rounded-xl p-5 text-center hover:bg-slate-50 transition cursor-pointer">
                    <input
                      type="file"
                      accept=".pdf,.docx,.doc"
                      onChange={e => handleFileSelect(e.target.files?.[0] || null)}
                      className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-purple-50 file:text-purple-700 hover:file:bg-purple-100"
                    />
                    {uploadFile && (
                      <p className="mt-2 text-xs font-semibold text-purple-700">
                        Selected: {uploadFile.name} ({(uploadFile.size / (1024 * 1024)).toFixed(2)} MB)
                      </p>
                    )}
                    <p className="text-[11px] text-slate-400 mt-1">Maximum file size: 50 MB (PDF / DOCX).</p>
                  </div>
                </div>

                {/* Submit Action */}
                <button
                  type="submit"
                  disabled={isProcessing || !uploadFile}
                  className="w-full flex items-center justify-center space-x-2 rounded-xl bg-purple-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-50 transition shadow-sm"
                >
                  <UploadCloud className="h-4 w-4" />
                  <span>{isProcessing ? 'Extracting Text & Generating Chunks...' : 'Extract, Chunk & Ingest Document'}</span>
                </button>
              </form>
            </div>

            {/* Ingestion Preview & Approval */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs space-y-4">
              <h3 className="text-base font-bold text-slate-900">Ingestion Inspector & Approval</h3>

              {!processedResult ? (
                <div className="text-center py-20 text-slate-400 space-y-2">
                  <FileText className="h-10 w-10 mx-auto text-slate-300" />
                  <p className="text-xs">No active upload. Process a file on the left to inspect chunks.</p>
                </div>
              ) : (
                <div className="space-y-4 animate-in fade-in">
                  <div className="rounded-xl bg-emerald-50 p-4 border border-emerald-200/80 text-xs space-y-1">
                    <p className="font-bold text-emerald-900">Document Successfully Ingested!</p>
                    <p className="text-emerald-800">
                      File: <strong>{processedResult.version?.file_name}</strong> | Pages: {processedResult.version?.total_pages} | Chunks Created: {processedResult.chunks_count}
                    </p>
                  </div>

                  {/* Chunks Preview */}
                  <div>
                    <h4 className="font-semibold text-slate-800 text-xs mb-2">Extracted Chunks Preview:</h4>
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {processedResult.chunks_preview?.map((c: any, i: number) => (
                        <div key={i} className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
                          <div className="flex justify-between font-semibold text-slate-700">
                            <span>{c.section_title}</span>
                            <span className="text-slate-400">Page {c.page_number}</span>
                          </div>
                          <p className="text-slate-600 font-mono text-[11px] line-clamp-2">{c.content}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Two-Phase Approval Button */}
                  <div className="pt-4 border-t border-slate-200">
                    <button
                      onClick={() => handlePublishVersion(processedResult.version.policy_id, processedResult.version.id)}
                      className="w-full flex items-center justify-center space-x-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 transition shadow-sm"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Approve & Publish to Employees Now</span>
                    </button>
                    <p className="text-[10px] text-center text-slate-400 mt-2">
                      Approving will automatically mark older versions as superseded.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: POLICIES & VERSION GOVERNANCE */}
        {/* ========================================================================= */}
        {activeTab === 'policies' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-3.5">Policy Code & Title</th>
                    <th className="px-6 py-3.5">Category</th>
                    <th className="px-6 py-3.5">Department</th>
                    <th className="px-6 py-3.5">Active Version</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5">Effective Date</th>
                    <th className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {policies.map(p => {
                    const ver = p.current_version;
                    const isPublished = ver?.status === 'published';
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/80 transition">
                        <td className="px-6 py-4">
                          <span className="font-mono font-bold text-slate-900">{p.code}</span>
                          <div className="font-medium text-slate-700">{p.title}</div>
                        </td>
                        <td className="px-6 py-4 text-slate-600">{p.category?.name || 'General'}</td>
                        <td className="px-6 py-4 text-slate-600">{p.department?.name || 'All'}</td>
                        <td className="px-6 py-4 font-semibold text-slate-800">
                          v{ver?.version_number || '1.0'}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                            isPublished
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}>
                            {ver?.status || 'draft'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-slate-500">{formatDate(ver?.effective_date)}</td>
                        <td className="px-6 py-4 text-right space-x-2">
                          {!isPublished && ver && (
                            <button
                              onClick={() => handlePublishVersion(p.id, ver.id)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700 transition"
                            >
                              Publish
                            </button>
                          )}
                          <button
                            onClick={() => alert(`Policy Code: ${p.code}\nVersions on file: ${p.versions_count || 1}`)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
                          >
                            Details
                          </button>
                          <button
                            onClick={() => handleDeletePolicy(p.id, p.title)}
                            className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 transition"
                            title="Delete policy and chunks"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 4: EMPLOYEE ACCESS CONTROL */}
        {/* ========================================================================= */}
        {activeTab === 'employees' && (
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs space-y-4">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Employee Provisioning & RBAC</h3>
                <p className="text-xs text-slate-500">Manage employee roles, departments, and account access.</p>
              </div>
              <span className="text-xs font-semibold text-purple-700 bg-purple-50 border border-purple-200 px-2.5 py-1 rounded-lg">
                Self-Registration Disabled (Company Only)
              </span>
            </div>

            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Employee</th>
                  <th className="px-6 py-3.5">Role</th>
                  <th className="px-6 py-3.5">Department</th>
                  <th className="px-6 py-3.5">Account State</th>
                  <th className="px-6 py-3.5 text-right">Update Permissions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees.map(emp => {
                  const isPending = !emp.is_active && emp.approval_status === 'pending';
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/80 transition">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-slate-900">{emp.full_name}</div>
                        <div className="text-slate-500 text-[11px]">{emp.email}</div>
                      </td>
                      <td className="px-6 py-4">
                        <select
                          value={emp.role}
                          onChange={e => handleUpdateEmployee(emp.id, e.target.value, emp.is_active)}
                          className="rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs font-medium capitalize"
                        >
                          <option value="employee">Employee</option>
                          <option value="hr">HR</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="px-6 py-4 text-slate-600">{emp.department_name || 'General'}</td>
                      <td className="px-6 py-4">
                        {isPending ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                            Pending Approval
                          </span>
                        ) : emp.is_active ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-100 text-rose-800">
                            Deactivated
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right space-x-2">
                        {isPending ? (
                          <button
                            onClick={() => handleApproveEmployee(emp.id, emp.role || 'employee')}
                            className="px-3 py-1 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition cursor-pointer"
                          >
                            Approve Access
                          </button>
                        ) : (
                          <button
                            onClick={() => handleUpdateEmployee(emp.id, emp.role, !emp.is_active)}
                            className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                              emp.is_active
                                ? 'text-amber-700 bg-amber-50 hover:bg-amber-100'
                                : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                            }`}
                          >
                            {emp.is_active ? 'Deactivate' : 'Reactivate'}
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteEmployee(emp.id, emp.full_name)}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-700 border border-rose-200 hover:bg-rose-50 transition cursor-pointer"
                          title="Delete user permanently"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 5: AUDIT TRAIL */}
        {/* ========================================================================= */}
        {activeTab === 'audit' && (
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs space-y-4">
            <div className="p-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Security & Administrative Audit Logs</h3>
              <p className="text-xs text-slate-500">Chronological record of administrative and policy queries.</p>
            </div>

            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Timestamp</th>
                  <th className="px-6 py-3.5">Action</th>
                  <th className="px-6 py-3.5">User</th>
                  <th className="px-6 py-3.5">Target Entity</th>
                  <th className="px-6 py-3.5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map(log => (
                  <tr key={log.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-6 py-3 text-slate-500 font-mono text-[11px]">
                      {formatDateTime(log.created_at)}
                    </td>
                    <td className="px-6 py-3">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-slate-700 font-medium">
                      {log.user_email || 'System'}
                    </td>
                    <td className="px-6 py-3 text-slate-500">{log.entity_type}</td>
                    <td className="px-6 py-3 text-slate-600 font-mono text-[11px] max-w-xs truncate">
                      {JSON.stringify(log.details)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* Create Policy Metadata Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 p-6 space-y-4 animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm">Create New Policy Metadata</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreatePolicy} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Policy Title</label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={e => setNewTitle(e.target.value)}
                  placeholder="e.g. Parental and Adoption Leave Policy"
                  required
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2 text-xs"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Policy Code</label>
                <input
                  type="text"
                  value={newCode}
                  onChange={e => setNewCode(e.target.value)}
                  placeholder="e.g. HR-POL-010"
                  required
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Category</label>
                  <select
                    value={newCategoryId}
                    onChange={e => setNewCategoryId(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2 text-xs"
                  >
                    <option value="">-- Category --</option>
                    {categories.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Department</label>
                  <select
                    value={newDepartmentId}
                    onChange={e => setNewDepartmentId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2 text-xs"
                  >
                    <option value="">-- All / General --</option>
                    {departments.map(d => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Description</label>
                <textarea
                  rows={2}
                  value={newDescription}
                  onChange={e => setNewDescription(e.target.value)}
                  placeholder="Brief summary of what this policy regulates..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2 text-xs"
                />
              </div>

              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3 py-1.5 text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-purple-600 px-4 py-2 font-semibold text-white hover:bg-purple-700 transition"
                >
                  Save Policy
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
