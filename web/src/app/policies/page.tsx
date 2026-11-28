'use client';

import React, { useState, useEffect } from 'react';
import Navbar from '@/components/layout/Navbar';
import Link from 'next/link';
import {
  BookOpen,
  Search,
  Filter,
  FileText,
  Calendar,
  Layers,
  Building2,
  Download,
  MessageSquare,
  CheckCircle2,
} from 'lucide-react';
import { Policy, PolicyCategory, Department } from '@/types';
import { formatDate } from '@/lib/utils';

export default function PoliciesPage() {
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [categories, setCategories] = useState<PolicyCategory[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetch('/api/policies')
      .then(r => r.json())
      .then(data => {
        if (data.policies) setPolicies(data.policies);
        if (data.categories) setCategories(data.categories);
        if (data.departments) setDepartments(data.departments);
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, []);

  const filtered = policies.filter(p => {
    const matchesCategory = selectedCategory === 'all' || p.category_id === selectedCategory;
    const matchesDept = selectedDepartment === 'all' || p.department_id === selectedDepartment;
    const matchesSearch =
      searchTerm === '' ||
      p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.description || '').toLowerCase().includes(searchTerm.toLowerCase());

    return matchesCategory && matchesDept && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200/80 pb-6">
          <div>
            <div className="flex items-center space-x-2">
              <span className="rounded-md bg-blue-100 p-1.5 text-blue-700">
                <BookOpen className="h-5 w-5" />
              </span>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Approved Policy Manual</h1>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Directory of current, legally binding corporate policies and standard operating procedures.
            </p>
          </div>

          <Link
            href="/chat"
            className="flex items-center space-x-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition shadow-sm w-fit"
          >
            <MessageSquare className="h-4 w-4" />
            <span>Ask Policy Assistant</span>
          </Link>
        </div>

        {/* Filters and Search Bar */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
          {/* Search Input */}
          <div className="md:col-span-2 relative">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Search by policy title, code, or topic..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-4 py-2 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
            />
          </div>

          {/* Category Filter */}
          <div>
            <select
              value={selectedCategory}
              onChange={e => setSelectedCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
            >
              <option value="all">All Categories ({categories.length})</option>
              {categories.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Department Filter */}
          <div>
            <select
              value={selectedDepartment}
              onChange={e => setSelectedDepartment(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
            >
              <option value="all">All Departments ({departments.length})</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Policy Grid */}
        {isLoading ? (
          <div className="text-center py-16 text-slate-400">Loading approved company policies...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-slate-200 p-8 space-y-3">
            <BookOpen className="h-10 w-10 text-slate-300 mx-auto" />
            <h3 className="font-semibold text-slate-700 text-base">No matching policies found</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Try adjusting your search criteria or category filter.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map(policy => {
              const currentVer = policy.current_version;
              return (
                <div
                  key={policy.id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    {/* Header Tags */}
                    <div className="flex items-center justify-between">
                      <span className="rounded bg-slate-100 px-2.5 py-1 text-xs font-mono font-bold text-slate-700">
                        {policy.code}
                      </span>
                      <span className="flex items-center text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="h-3 w-3 mr-1" />
                        Approved
                      </span>
                    </div>

                    {/* Title & Description */}
                    <div>
                      <h3 className="font-bold text-slate-900 text-base leading-snug">
                        {policy.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-3 leading-relaxed">
                        {policy.description || 'Official company operating policy.'}
                      </p>
                    </div>

                    {/* Metadata details */}
                    <div className="pt-3 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Active Version:</span>
                        <span className="font-semibold text-slate-800">
                          v{currentVer?.version_number || '1.0'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Effective Date:</span>
                        <span>{formatDate(currentVer?.effective_date)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Department:</span>
                        <span className="font-medium">{policy.department?.name || 'General'}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Category:</span>
                        <span className="text-blue-700 font-medium">{policy.category?.name || 'General'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                    <Link
                      href={`/chat?policy_id=${policy.id}`}
                      className="flex-1 flex items-center justify-center space-x-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 px-3 py-2 text-xs font-semibold text-[#003b7a] transition cursor-pointer"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Ask AI</span>
                    </Link>

                    <button
                      onClick={() => alert(`Viewing official approved PDF: ${policy.title} (v${currentVer?.version_number})`)}
                      className="flex items-center space-x-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>PDF</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
