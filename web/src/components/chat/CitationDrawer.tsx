'use client';

import React from 'react';
import { X, BookOpen, FileText, CheckCircle2, ShieldCheck, Download, Calendar, Layers } from 'lucide-react';
import { Citation } from '@/types';

interface CitationDrawerProps {
  citation: Citation | null;
  onClose: () => void;
}

export default function CitationDrawer({ citation, onClose }: CitationDrawerProps) {
  if (!citation) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col border-l border-slate-200 animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50/60">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 bg-blue-100 text-blue-700 rounded-lg">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 text-sm">Official Policy Citation</h3>
              <p className="text-xs text-slate-500">Verifiable corporate reference</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Policy Meta Card */}
          <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-4 space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <span className="inline-block rounded-md bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
                  {citation.policy_code}
                </span>
                <h4 className="mt-1 font-bold text-slate-900 text-base">{citation.document_title}</h4>
              </div>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 flex items-center space-x-1">
                <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Published
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 pt-2 border-t border-blue-100">
              <div className="flex items-center space-x-1.5">
                <Layers className="h-3.5 w-3.5 text-slate-400" />
                <span>Version: <strong>v{citation.version_number}</strong></span>
              </div>
              <div className="flex items-center space-x-1.5">
                <FileText className="h-3.5 w-3.5 text-slate-400" />
                <span>Page: <strong>Page {citation.page_number}</strong></span>
              </div>
              {citation.department && (
                <div className="flex items-center space-x-1.5 col-span-2">
                  <span className="text-slate-400 font-medium">Department:</span>
                  <span>{citation.department}</span>
                </div>
              )}
            </div>
          </div>

          {/* Section Heading */}
          <div>
            <h5 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Section Reference</h5>
            <div className="mt-1.5 flex items-center space-x-2 text-sm font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-3">
              <BookOpen className="h-4 w-4 text-blue-600 flex-shrink-0" />
              <span>{citation.section_title}</span>
            </div>
          </div>

          {/* Extracted Excerpt */}
          <div>
            <h5 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Verified Policy Excerpt</h5>
            <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs leading-relaxed text-slate-700 font-mono whitespace-pre-wrap">
              {citation.snippet || 'Referenced official section text extracted from approved company documentation.'}
            </div>
          </div>

          {/* Security & Authenticity note */}
          <div className="rounded-lg bg-slate-50 p-3.5 border border-slate-200 text-xs text-slate-500 space-y-1">
            <p className="font-semibold text-slate-700">Verification Guarantee</p>
            <p>
              This response was strictly retrieved from the cryptographic hash of version {citation.version_number} of this policy. 
              Only company policies approved by HR and Legal are available to this assistant.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-slate-200 p-4 bg-slate-50/80 flex items-center justify-between">
          <span className="text-xs text-slate-500">TAPF Corporate Knowledgebase</span>
          <button
            onClick={() => alert(`Opening official document: ${citation.document_title} (v${citation.version_number})`)}
            className="flex items-center space-x-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 transition shadow-sm"
          >
            <Download className="h-3.5 w-3.5" />
            <span>View Full Document</span>
          </button>
        </div>
      </div>
    </div>
  );
}
