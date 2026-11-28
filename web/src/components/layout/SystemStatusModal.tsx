'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Cpu,
  Database,
  FileText,
  Key,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Sparkles,
  Server,
  Layers,
} from 'lucide-react';

interface SystemStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SystemStatusModal({ isOpen, onClose }: SystemStatusModalProps) {
  const [status, setStatus] = useState<any>(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isReindexing, setIsReindexing] = useState(false);
  const [reindexMessage, setReindexMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadStatus();
      setVerifyMessage(null);
      setReindexMessage(null);
    }
  }, [isOpen]);

  const loadStatus = async () => {
    try {
      const res = await fetch('/api/settings/ai');
      const data = await res.json();
      setStatus(data);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKeyInput.trim()) return;

    setIsVerifying(true);
    setVerifyMessage(null);

    try {
      const res = await fetch('/api/settings/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: apiKeyInput.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to verify API key');
      }

      setVerifyMessage({ type: 'success', text: `Key verified with Google Gemini! Test response: "${data.test_reply}"` });
      setApiKeyInput('');
      loadStatus();
    } catch (err: any) {
      setVerifyMessage({ type: 'error', text: err.message });
    } finally {
      setIsVerifying(false);
    }
  };

  const handleReindex = async () => {
    setIsReindexing(true);
    setReindexMessage(null);
    try {
      const res = await fetch('/api/policies/reindex', { method: 'POST' });
      const data = await res.json();
      setReindexMessage(`Re-indexed: ${data.policies_count} policies, ${data.chunks_count} chunks.`);
      loadStatus();
    } catch (e: any) {
      setReindexMessage('Re-indexing failed: ' + e.message);
    } finally {
      setIsReindexing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-blue-600 text-white shadow-sm">
              <Server className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">System, AI & RAG Infrastructure</h3>
              <p className="text-[11px] text-slate-500">Live configuration for AI generation, vector storage, and PDF documents</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs text-slate-700">
          {/* Section 1: AI Provider (Google Gemini) */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-3 bg-white shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Sparkles className="h-4 w-4 text-blue-600" />
                <span className="font-bold text-slate-900 text-sm">AI Generative Model (Google Gemini)</span>
              </div>
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                status?.is_gemini_configured
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}>
                {status?.is_gemini_configured ? 'Active (Gemini 2.0 Flash)' : 'Key Not Configured'}
              </span>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              When configured, the assistant sends strictly retrieved PDF chunks to Google Gemini to formulate concise, grounded natural language responses. Without a key, the system presents direct grounded PDF excerpts.
            </p>

            {/* Input Form */}
            <form onSubmit={handleSaveApiKey} className="space-y-2 pt-1">
              <label className="font-semibold text-slate-700 block text-[11px]">
                {status?.is_gemini_configured ? 'Update Gemini API Key:' : 'Enter Free Gemini API Key:'}
              </label>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={apiKeyInput}
                  onChange={e => setApiKeyInput(e.target.value)}
                  placeholder={status?.key_preview ? `Current: ${status.key_preview}` : 'Paste AIzaSy... API key'}
                  className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/60 font-mono"
                />
                <button
                  type="submit"
                  disabled={isVerifying || !apiKeyInput.trim()}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition shadow-xs flex items-center space-x-1.5"
                >
                  {isVerifying ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Key className="h-3.5 w-3.5" />}
                  <span>{isVerifying ? 'Verifying...' : 'Connect Key'}</span>
                </button>
              </div>

              {verifyMessage && (
                <div className={`p-2.5 rounded-lg text-[11px] flex items-start space-x-2 ${
                  verifyMessage.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}>
                  {verifyMessage.type === 'success' ? <CheckCircle2 className="h-4 w-4 mt-0.5 flex-shrink-0" /> : <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />}
                  <span>{verifyMessage.text}</span>
                </div>
              )}

              <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                <span>Free tier: 15 RPM, 1M TPM, 1,500 RPD (no credit card required).</span>
                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 hover:underline flex items-center space-x-1 font-medium"
                >
                  <span>Get Free Gemini Key</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </form>
          </div>

          {/* Section 2: Database & Vector Search (Supabase pgvector) */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-2.5 bg-white shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Database className="h-4 w-4 text-emerald-600" />
                <span className="font-bold text-slate-900 text-sm">Database & Vector Search</span>
              </div>
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                status?.is_supabase_configured
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-100 text-slate-700'
              }`}>
                {status?.database_mode || 'Local In-Memory Index'}
              </span>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              <strong>Architecture:</strong> Dual-mode architecture. In local test mode, documents are parsed and chunked directly via PyMuPDF. When Supabase is connected in <code className="bg-slate-100 px-1 py-0.5 rounded text-[10px]">web/.env.local</code>, queries execute via PostgreSQL <code className="bg-slate-100 px-1 py-0.5 rounded text-[10px]">pgvector</code> cosine similarity.
            </p>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-[11px] text-slate-600 flex items-center justify-between">
              <span>Supabase Connection: <strong>{status?.supabase_url_preview}</strong></span>
              <span className="text-slate-400 font-mono">pgvector: vector(768)</span>
            </div>
          </div>

          {/* Section 3: Active PDF Documents Corpus */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-3 bg-white shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <FileText className="h-4 w-4 text-purple-600" />
                <span className="font-bold text-slate-900 text-sm">Indexed Policy Documents ({status?.indexed_policies_count || 0})</span>
              </div>
              <button
                onClick={handleReindex}
                disabled={isReindexing}
                className="flex items-center space-x-1 text-[11px] text-blue-600 hover:text-blue-800 font-medium disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${isReindexing ? 'animate-spin' : ''}`} />
                <span>{isReindexing ? 'Reindexing...' : 'Refresh from test_policies/'}</span>
              </button>
            </div>

            <p className="text-[11px] text-slate-500">
              Active test PDFs currently parsed with page numbers and sections preserved ({status?.indexed_chunks_count || 0} chunks indexed):
            </p>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px]">
                <div className="flex items-center space-x-2">
                  <span className="font-bold text-blue-700 bg-blue-100/70 px-1.5 py-0.5 rounded text-[10px]">HR-POL-001</span>
                  <span className="font-medium text-slate-800">Leave and Attendance Policy.pdf</span>
                </div>
                <span className="text-slate-500 text-[10px]">2 Pages • 4 Chunks</span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px]">
                <div className="flex items-center space-x-2">
                  <span className="font-bold text-emerald-700 bg-emerald-100/70 px-1.5 py-0.5 rounded text-[10px]">IT-POL-001</span>
                  <span className="font-medium text-slate-800">IT Security and Remote Work Policy.pdf</span>
                </div>
                <span className="text-slate-500 text-[10px]">1 Page • 2 Chunks</span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px]">
                <div className="flex items-center space-x-2">
                  <span className="font-bold text-amber-700 bg-amber-100/70 px-1.5 py-0.5 rounded text-[10px]">FIN-POL-001</span>
                  <span className="font-medium text-slate-800">Travel and Expense Reimbursement Policy.pdf</span>
                </div>
                <span className="text-slate-500 text-[10px]">1 Page • 2 Chunks</span>
              </div>
            </div>

            {reindexMessage && (
              <p className="text-[11px] text-emerald-600 font-medium animate-in fade-in">{reindexMessage}</p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 px-6 py-3 bg-slate-50 text-[11px] text-slate-500">
          <span>RAG Pipeline: PDF Layout Extraction → Semantic Chunks → Vector Grounding → LLM Synthesis</span>
          <button
            onClick={onClose}
            className="rounded-lg bg-slate-800 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-900 transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
