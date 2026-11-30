'use client';

import React, { useState, useEffect, useRef } from 'react';
import Navbar from '@/components/layout/Navbar';
import ChatSidebar from '@/components/chat/ChatSidebar';
import MessageBubble from '@/components/chat/MessageBubble';
import CitationDrawer from '@/components/chat/CitationDrawer';
import Image from 'next/image';
import {
  ArrowUp,
  Sparkles,
  FileWarning,
  PanelLeftOpen,
  SquarePen,
  ChevronDown,
  MessageSquare,
  FileText,
  Layers,
  BookOpen,
  X,
} from 'lucide-react';
import { ChatMessage, ChatSession, Citation, Policy, PolicyCategory } from '@/types';

interface FAQItem {
  title: string;
  query: string;
  answer?: string;
  reference?: string;
  policyId?: string;
  policyTitle?: string;
  categoryId?: string;
}

export default function ChatPage() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [categories, setCategories] = useState<PolicyCategory[]>([]);
  const [selectedPolicyId, setSelectedPolicyId] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputQuery, setInputQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingPolicies, setIsFetchingPolicies] = useState(true);
  const [activeCitation, setActiveCitation] = useState<Citation | null>(null);
  const [expandedFaqIdx, setExpandedFaqIdx] = useState<number | null>(null);
  const [faqDynamicAnswers, setFaqDynamicAnswers] = useState<Record<string, { answer: string; reference?: string }>>({});
  const [faqLoadingIdx, setFaqLoadingIdx] = useState<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activePolicy = policies.find(p => p.id === selectedPolicyId);
  const currentCategoryObj = categories.find(c => c.id === selectedCategory);
  const scopeTitle = activePolicy
    ? activePolicy.title
    : currentCategoryObj
    ? currentCategoryObj.name
    : 'All Policies';

  const scopedPolicies =
    selectedCategory === 'all'
      ? policies
      : policies.filter(p => p.category_id === selectedCategory);

  const policyFaqs: FAQItem[] = React.useMemo(() => {
    const targetList = activePolicy ? [activePolicy] : scopedPolicies;
    const perPolicyLists: FAQItem[][] = targetList.map(pol => {
      if (pol.suggested_questions && pol.suggested_questions.length > 0) {
        return pol.suggested_questions.map(sq => ({
          title: sq.title,
          query: sq.query,
          answer: sq.answer,
          reference: sq.reference || pol.title,
          policyId: pol.id,
          policyTitle: pol.title,
          categoryId: pol.category_id,
        }));
      }
      return [
        {
          title: `Overview of ${pol.title}`,
          query: `What are the main rules and provisions covered in ${pol.title}?`,
          policyId: pol.id,
          policyTitle: pol.title,
          categoryId: pol.category_id,
        },
      ];
    });

    const collected: FAQItem[] = [];
    const seenQueries = new Set<string>();
    const maxLen = Math.max(0, ...perPolicyLists.map(list => list.length));

    // Round-robin across policies when viewing All Policies/Category, or take all 10 for single policy
    for (let i = 0; i < maxLen && collected.length < 10; i++) {
      for (const list of perPolicyLists) {
        if (collected.length >= 10) break;
        const item = list[i];
        if (!item) continue;
        const key = `${item.title.toLowerCase().trim()}::${item.query.toLowerCase().trim()}`;
        if (!seenQueries.has(key)) {
          seenQueries.add(key);
          collected.push(item);
        }
      }
    }

    return collected.slice(0, 10);
  }, [activePolicy, scopedPolicies]);

  useEffect(() => {
    setIsFetchingPolicies(true);
    fetch('/api/policies', { cache: 'no-store' })
      .then(r => r.json())
      .then(d => {
        if (d.categories) setCategories(d.categories);
        if (d.policies) {
          setPolicies(d.policies);
          if (typeof window !== 'undefined') {
            const queryPolId = new URLSearchParams(window.location.search).get('policy_id');
            if (queryPolId && d.policies.some((p: Policy) => p.id === queryPolId)) {
              const matched = d.policies.find((p: Policy) => p.id === queryPolId);
              setSelectedPolicyId(queryPolId);
              if (matched?.category_id) {
                setSelectedCategory(matched.category_id);
              }
            }
          }
        }
      })
      .catch(console.error)
      .finally(() => setIsFetchingPolicies(false));
  }, []);

  useEffect(() => {
    setExpandedFaqIdx(null);
    loadSessions(undefined, selectedCategory, selectedPolicyId, true);
  }, [selectedCategory, selectedPolicyId]);

  const loadSessions = async (search?: string, catId?: string, polId?: string, stayOnNew?: boolean) => {
    try {
      const activeCat = catId !== undefined ? catId : selectedCategory;
      const activePol = polId !== undefined ? polId : selectedPolicyId;
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (activePol && activePol !== 'all') {
        params.set('policy_id', activePol);
      } else if (activeCat && activeCat !== 'all') {
        params.set('category_id', activeCat);
      }

      const url = `/api/chat/sessions?${params.toString()}`;
      const res = await fetch(url, { cache: 'no-store' });
      const data = await res.json();
      if (data.sessions) {
        setSessions(data.sessions);
        if (!stayOnNew && !activeSessionId && data.sessions.length > 0) {
          selectSession(data.sessions[0].id);
        } else if (data.sessions.length === 0 || stayOnNew) {
          setActiveSessionId(null);
          setMessages([]);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const selectSession = async (sessionId: string) => {
    setActiveSessionId(sessionId);
    try {
      const res = await fetch(`/api/chat/sessions/${sessionId}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.messages) {
        setMessages(data.messages);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSelectPolicy = (polId: string) => {
    setSelectedPolicyId(polId);
    if (polId !== 'all') {
      const pol = policies.find(p => p.id === polId);
      if (pol?.category_id) {
        setSelectedCategory(pol.category_id);
      }
    }
    setActiveSessionId(null);
    setMessages([]);
    setExpandedFaqIdx(null);
  };

  const handleSelectCategory = (catId: string) => {
    setSelectedCategory(catId);
    if (catId === 'all') {
      setSelectedPolicyId('all');
    } else if (activePolicy && activePolicy.category_id !== catId) {
      setSelectedPolicyId('all');
    }
    setActiveSessionId(null);
    setMessages([]);
    setExpandedFaqIdx(null);
  };

  const handleNewSession = async () => {
    try {
      const sessionTitle = activePolicy ? `${activePolicy.code} Chat` : `${scopeTitle} Chat`;
      const res = await fetch('/api/chat/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: sessionTitle,
          category_id: selectedCategory,
          category_name: scopeTitle,
          policy_id: selectedPolicyId !== 'all' ? selectedPolicyId : undefined,
          policy_title: activePolicy ? activePolicy.title : undefined,
        }),
      });
      const data = await res.json();
      if (data.session) {
        setSessions([data.session, ...sessions]);
        setActiveSessionId(data.session.id);
        setMessages([]);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    try {
      await fetch(`/api/chat/sessions/${sessionId}`, { method: 'DELETE' });
      const remaining = sessions.filter(s => s.id !== sessionId);
      setSessions(remaining);
      if (activeSessionId === sessionId) {
        if (remaining.length > 0) {
          selectSession(remaining[0].id);
        } else {
          setActiveSessionId(null);
          setMessages([]);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleToggleFaq = async (idx: number, item: FAQItem) => {
    if (expandedFaqIdx === idx) {
      setExpandedFaqIdx(null);
      return;
    }
    setExpandedFaqIdx(idx);

    const cacheKey = `${item.policyId || 'all'}::${item.query}`;
    // If answer is already pre-extracted from the PDF or fetched once, show instantly (0 API calls!)
    if (item.answer || faqDynamicAnswers[cacheKey]) {
      return;
    }

    // Fallback for older uploads without pre-extracted answer: fetch once from PDF and cache
    setFaqLoadingIdx(idx);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: item.query,
          category_id: item.categoryId || selectedCategory,
          category_name: item.policyTitle || scopeTitle,
          policy_id: item.policyId || (selectedPolicyId !== 'all' ? selectedPolicyId : undefined),
          policy_title: item.policyTitle || activePolicy?.title,
        }),
      });
      const data = await res.json();
      if (res.ok && data.assistant_message?.content) {
        setFaqDynamicAnswers(prev => ({
          ...prev,
          [cacheKey]: {
            answer: data.assistant_message.content,
            reference: data.citations?.[0]
              ? `${data.citations[0].document_title} • p.${data.citations[0].page_number}`
              : item.policyTitle,
          },
        }));
      }
    } catch {
      // Ignore quietly
    } finally {
      setFaqLoadingIdx(null);
    }
  };

  useEffect(() => {
    if (messages.length > 0 || isLoading) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading]);

  const handleSubmit = async (e?: React.FormEvent, customQuery?: string) => {
    if (e) e.preventDefault();
    const query = customQuery || inputQuery;
    if (!query.trim() || isLoading) return;

    setInputQuery('');
    setIsLoading(true);

    const tempUserMsg: ChatMessage = {
      id: `temp-${Date.now()}`,
      session_id: activeSessionId || 'default',
      sender: 'user',
      content: query.trim(),
      citations: [],
      is_fallback: false,
      created_at: new Date().toISOString(),
    };
    setMessages(prev => [...prev, tempUserMsg]);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: query.trim(),
          session_id: activeSessionId,
          category_id: selectedCategory,
          category_name: scopeTitle,
          policy_id: selectedPolicyId !== 'all' ? selectedPolicyId : undefined,
          policy_title: activePolicy ? activePolicy.title : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to answer your request.');
      }
      if (data.assistant_message) {
        if (!activeSessionId && data.session_id) {
          setActiveSessionId(data.session_id);
          loadSessions(undefined, selectedCategory, selectedPolicyId);
        }
        setMessages(prev => [...prev, data.assistant_message]);
      }
    } catch (err: any) {
      console.error(err);
      const errorMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        session_id: activeSessionId || 'default',
        sender: 'assistant',
        content: err.message || 'Unable to complete request. Please try again.',
        citations: [],
        is_fallback: true,
        created_at: new Date().toISOString(),
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFeedbackSubmit = async (messageId: string, isHelpful: boolean, comment?: string) => {
    try {
      await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message_id: messageId,
          is_helpful: isHelpful,
          comment,
        }),
      });
    } catch (e) {
      console.error(e);
    }
  };

  const isFiltered = selectedCategory !== 'all' || selectedPolicyId !== 'all';

  const renderTopFilters = (compact = false) => (
    <div
      className={`flex items-center gap-2 min-w-0 ${
        compact ? 'w-full overflow-x-auto py-1' : 'max-w-2xl'
      }`}
    >
      {/* Category Pill Select */}
      <div className="relative flex items-center min-w-0">
        <Layers className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#003b7a]" />
        <select
          aria-label="Filter by category"
          value={selectedCategory}
          onChange={e => handleSelectCategory(e.target.value)}
          className={`appearance-none rounded-xl border text-xs font-medium transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#003b7a]/20 pl-8 pr-7 py-1.5 ${
            selectedCategory !== 'all'
              ? 'border-[#003b7a]/40 bg-blue-50/70 text-[#003b7a]'
              : 'border-slate-200 bg-slate-50/90 text-slate-700 hover:bg-white hover:border-slate-300'
          } ${compact ? 'max-w-[175px]' : 'max-w-[205px] xl:max-w-[230px]'}`}
        >
          <option value="all">All Categories ({policies.length})</option>
          {categories.map(cat => {
            const count = policies.filter(p => p.category_id === cat.id).length;
            return (
              <option key={cat.id} value={cat.id}>
                {cat.name} ({count})
              </option>
            );
          })}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-slate-400" />
      </div>

      {/* Policy Document Pill Select */}
      <div className="relative flex items-center min-w-0">
        <BookOpen className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#003b7a]" />
        <select
          aria-label="Filter by policy document"
          value={selectedPolicyId}
          onChange={e => handleSelectPolicy(e.target.value)}
          className={`appearance-none rounded-xl border text-xs font-medium transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#003b7a]/20 pl-8 pr-7 py-1.5 ${
            selectedPolicyId !== 'all'
              ? 'border-[#003b7a]/40 bg-blue-50/70 text-[#003b7a]'
              : 'border-slate-200 bg-slate-50/90 text-slate-700 hover:bg-white hover:border-slate-300'
          } ${compact ? 'max-w-[185px]' : 'max-w-[225px] xl:max-w-[260px]'}`}
        >
          <option value="all">All Policies ({scopedPolicies.length})</option>
          {scopedPolicies.map(p => (
            <option key={p.id} value={p.id}>
              {p.code} — {p.title}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-slate-400" />
      </div>

      {/* Quick Clear Filter Chip */}
      {isFiltered && (
        <button
          type="button"
          onClick={() => {
            setSelectedCategory('all');
            setSelectedPolicyId('all');
            setExpandedFaqIdx(null);
            setActiveSessionId(null);
            setMessages([]);
          }}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition flex-shrink-0 cursor-pointer"
          title="Reset filters to All Policies"
        >
          <X className="h-3 w-3" />
          <span className="hidden xl:inline">Reset</span>
        </button>
      )}
    </div>
  );

  return (
    <div className="h-screen overflow-hidden bg-white flex flex-col font-sans">
      <Navbar centerSlot={renderTopFilters(false)} />

      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Collapsible Bot Sidebar */}
        <ChatSidebar
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          sessions={sessions}
          activeSessionId={activeSessionId}
          selectedScopeName={scopeTitle}
          onSelectSession={selectSession}
          onNewSession={handleNewSession}
          onDeleteSession={handleDeleteSession}
          onSearch={term => loadSessions(term, selectedCategory, selectedPolicyId)}
        />

        {/* Main ChatBot Workspace */}
        <main className="flex-1 min-w-0 min-h-0 flex flex-col bg-white relative">
          {/* Slim Bot Header Bar */}
          <div className="h-12 px-4 flex items-center justify-between border-b border-slate-100 bg-white">
            <div className="flex items-center space-x-2 min-w-0">
              {!isSidebarOpen && (
                <div className="flex items-center space-x-1 mr-1">
                  <button
                    onClick={() => setIsSidebarOpen(true)}
                    className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
                    title="Show sidebar"
                  >
                    <PanelLeftOpen className="h-4 w-4" />
                  </button>
                  <button
                    onClick={handleNewSession}
                    className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
                    title="New chat"
                  >
                    <SquarePen className="h-4 w-4" />
                  </button>
                </div>
              )}

              <span className="text-sm font-semibold text-slate-800 truncate pl-1">
                {scopeTitle}
              </span>
            </div>

            <div className="flex items-center space-x-1.5 text-[11px] text-slate-400 flex-shrink-0">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span className="hidden sm:inline">Official Policy Bot</span>
            </div>
          </div>

          {/* Mobile / Tablet Filter Strip (< lg screens) */}
          <div className="lg:hidden px-4 py-1.5 border-b border-slate-100 bg-slate-50/60">
            {renderTopFilters(true)}
          </div>

          {/* Center Canvas: Google-style Policy Q&A Accordion + Optional Chat */}
          <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6">
            {messages.length === 0 ? (
              <div className="max-w-2xl mx-auto py-8 sm:py-10 space-y-6 animate-in fade-in duration-200">
                {/* Clean Header */}
                <div className="text-center space-y-2.5">
                  <div className="flex justify-center">
                    <Image
                      src="/tapf-icon.png"
                      alt="The Akshaya Patra Foundation"
                      width={56}
                      height={56}
                      priority
                      className="h-11 w-11 object-contain"
                    />
                  </div>
                  <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
                    {activePolicy ? activePolicy.title : scopeTitle}
                  </h1>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Browse common questions directly from the approved document below, or ask your own question in chat.
                  </p>
                </div>

                {/* Google "People also ask" style Expandable Q&A List */}
                {isFetchingPolicies ? (
                  <div className="text-center py-8 text-xs text-slate-400">Loading policy Q&amp;A...</div>
                ) : scopedPolicies.length === 0 ? (
                  <div className="w-full rounded-2xl border border-amber-200/80 bg-amber-50/50 p-5 text-center space-y-1.5">
                    <FileWarning className="h-6 w-6 text-amber-600 mx-auto" />
                    <p className="text-xs font-semibold text-slate-800">
                      No policy document published in &ldquo;{scopeTitle}&rdquo; yet
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Choose another category or policy from the top filter.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-xs font-semibold text-slate-500">
                        Frequently asked from {activePolicy ? activePolicy.title : scopeTitle}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {policyFaqs.length} questions
                      </span>
                    </div>

                    <div className="divide-y divide-slate-200 border-t border-b border-slate-200 bg-white">
                      {policyFaqs.map((item, idx) => {
                        const isOpen = expandedFaqIdx === idx;
                        const cacheKey = `${item.policyId || 'all'}::${item.query}`;
                        const resolvedAnswer = item.answer || faqDynamicAnswers[cacheKey]?.answer;
                        const resolvedRef = item.reference || faqDynamicAnswers[cacheKey]?.reference || item.policyTitle;
                        const isFaqLoading = faqLoadingIdx === idx;

                        return (
                          <div key={idx} className="transition-colors">
                            <button
                              type="button"
                              onClick={() => handleToggleFaq(idx, item)}
                              className="w-full py-3.5 px-1 flex items-center justify-between gap-4 text-left group cursor-pointer"
                            >
                              <span className="text-sm sm:text-[15px] font-normal text-slate-900 group-hover:text-[#003b7a] transition">
                                {item.query}
                              </span>
                              <span
                                className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full transition ${
                                  isOpen
                                    ? 'bg-blue-50 text-[#003b7a]'
                                    : 'bg-slate-100 text-slate-600 group-hover:bg-slate-200/80'
                                }`}
                              >
                                <ChevronDown
                                  className={`h-4 w-4 transition-transform duration-200 ${
                                    isOpen ? 'rotate-180' : ''
                                  }`}
                                />
                              </span>
                            </button>

                            {isOpen && (
                              <div className="pb-4 pl-1 pr-9 space-y-2.5 animate-in fade-in duration-150">
                                {isFaqLoading ? (
                                  <p className="text-xs text-slate-400">Looking up answer in the policy document...</p>
                                ) : resolvedAnswer ? (
                                  <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed whitespace-pre-line">
                                    {resolvedAnswer}
                                  </p>
                                ) : (
                                  <p className="text-xs text-slate-500">
                                    Click below to ask this question in chat.
                                  </p>
                                )}

                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                  {resolvedRef && (
                                    <span className="inline-flex items-center space-x-1 text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                                      <FileText className="h-3 w-3 text-[#003b7a]" />
                                      <span>{resolvedRef}</span>
                                    </span>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => handleSubmit(undefined, item.query)}
                                    className="inline-flex items-center space-x-1 text-[11px] font-semibold text-[#003b7a] hover:underline cursor-pointer"
                                  >
                                    <MessageSquare className="h-3 w-3" />
                                    <span>Discuss in chat →</span>
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Active Chat Conversation Thread */
              <div className="max-w-3xl mx-auto py-6 space-y-4">
                {messages.map(msg => (
                  <MessageBubble
                    key={msg.id}
                    message={msg}
                    onCitationClick={c => setActiveCitation(c)}
                    onFeedbackSubmit={handleFeedbackSubmit}
                  />
                ))}

                {isLoading && (
                  <div className="flex items-center space-x-3 my-4">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#003b7a] text-white shadow-xs">
                      <Sparkles className="h-4 w-4 animate-spin" />
                    </div>
                    <div className="text-xs text-slate-500 flex items-center space-x-2">
                      <span>Checking approved policy document...</span>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* Bottom Prompt Composer (Always available for custom questions) */}
          <div className="bg-white px-4 pb-4 pt-2">
            <form
              onSubmit={e => handleSubmit(e)}
              className="max-w-3xl mx-auto relative flex items-center rounded-3xl border border-slate-200 bg-slate-50/80 shadow-xs focus-within:bg-white focus-within:border-slate-300 focus-within:shadow-md transition"
            >
              <input
                type="text"
                value={inputQuery}
                onChange={e => setInputQuery(e.target.value)}
                placeholder={`Ask anything about ${scopeTitle}...`}
                disabled={isLoading}
                className="w-full bg-transparent pl-5 pr-14 py-3.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!inputQuery.trim() || isLoading}
                className="absolute right-2 flex h-9 w-9 items-center justify-center rounded-full bg-[#003b7a] hover:bg-[#002d5e] text-white disabled:opacity-30 transition cursor-pointer"
                title="Send message"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </form>
            <p className="text-center text-[11px] text-slate-400 mt-2">
              Answers are grounded strictly in approved TAPF policy documents.
            </p>
          </div>
        </main>
      </div>

      {/* Citation Inspector Drawer */}
      <CitationDrawer citation={activeCitation} onClose={() => setActiveCitation(null)} />
    </div>
  );
}
