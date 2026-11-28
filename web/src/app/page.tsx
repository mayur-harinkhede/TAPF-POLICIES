'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Navbar from '@/components/layout/Navbar';
import {
  Shield,
  Bot,
  BookOpen,
  CheckCircle2,
  Lock,
  ArrowRight,
  FileCheck,
  Search,
  Users,
  Sparkles,
} from 'lucide-react';
import { UserProfile } from '@/types';

export default function HomePage() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    fetch('/api/auth/me')
      .then(r => r.json())
      .then(data => {
        if (data.user) setCurrentUser(data.user);
      })
      .catch(console.error);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 flex flex-col justify-center items-center px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-4xl w-full text-center space-y-8 animate-in fade-in duration-500">
          {/* Badge */}
          <div className="inline-flex items-center space-x-2 rounded-full border border-blue-200/80 bg-blue-50/80 px-4 py-1.5 text-xs font-semibold text-blue-700 shadow-2xs">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Official Corporate Policy AI Assistant</span>
          </div>

          {/* Hero Heading */}
          <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight">
            Instant, Grounded Answers to All <br className="hidden sm:inline" />
            <span className="text-blue-600">Company Policies & Guidelines</span>
          </h1>

          {/* Subtitle */}
          <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Designed for 100–500 employees across all departments. Ask in plain English and receive
            accurate answers backed strictly by approved corporate policy documents with verifiable page and section citations.
          </p>

          {/* Call to Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Link
              href="/chat"
              className="w-full sm:w-auto flex items-center justify-center space-x-2.5 rounded-2xl bg-blue-600 px-7 py-3.5 text-sm font-semibold text-white hover:bg-blue-700 shadow-md shadow-blue-500/20 transition hover:scale-102"
            >
              <Bot className="h-5 w-5" />
              <span>Open Policy Chatbot</span>
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              href="/policies"
              className="w-full sm:w-auto flex items-center justify-center space-x-2 rounded-2xl border border-slate-300 bg-white px-7 py-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs transition"
            >
              <BookOpen className="h-4 w-4 text-slate-500" />
              <span>Browse Approved Policies</span>
            </Link>
          </div>

          {/* Value Propositions Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-12 text-left">
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs space-y-2">
              <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold">
                <FileCheck className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-900 text-sm">Verifiable Citations</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Zero hallucination. Every response quotes the exact policy document, active version, section header, and page number.
              </p>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs space-y-2">
              <div className="h-10 w-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center font-bold">
                <Shield className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-900 text-sm">Two-Phase Governance</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Uploaded policies enter as drafts and are never exposed to employees until reviewed and explicitly published by HR or Admins.
              </p>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs space-y-2">
              <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                <Lock className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-900 text-sm">Enterprise Security & RBAC</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Company-only provisioning with public self-signup disabled. Protected by Row-Level Security and full audit logging.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-400">
        <p>© 2026 TAPF Corporation • Confidential Internal Policy Knowledgebase</p>
      </footer>
    </div>
  );
}
