'use client';

import React, { useState } from 'react';
import {
  Plus,
  MessageSquare,
  Search,
  Trash2,
  PanelLeftClose,
  X,
} from 'lucide-react';
import { ChatSession } from '@/types';

interface ChatSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  sessions: ChatSession[];
  activeSessionId: string | null;
  selectedScopeName?: string;
  onSelectSession: (sessionId: string) => void;
  onNewSession: () => void;
  onDeleteSession: (sessionId: string) => void;
  onSearch: (term: string) => void;
}

export default function ChatSidebar({
  isOpen,
  onClose,
  sessions,
  activeSessionId,
  selectedScopeName = 'All Policies',
  onSelectSession,
  onNewSession,
  onDeleteSession,
  onSearch,
}: ChatSidebarProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showSearch, setShowSearch] = useState(false);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    onSearch(e.target.value);
  };

  const getScopeBadge = (session: ChatSession) => {
    if (session.policy_title) {
      return { label: session.policy_title.slice(0, 12), bg: 'bg-blue-50 text-[#003b7a] border-blue-200/70' };
    }
    if (session.category_name && session.category_name !== 'All Policies') {
      return {
        label: session.category_name.split(' ')[0].slice(0, 10),
        bg: 'bg-slate-100 text-slate-700 border-slate-200',
      };
    }
    return null;
  };

  return (
    <aside
      className={`flex-shrink-0 bg-[#f8fafc] border-r border-slate-200/80 flex flex-col h-full select-none transition-all duration-200 ease-in-out ${
        isOpen ? 'w-72 opacity-100' : 'w-0 border-r-0 opacity-0 overflow-hidden'
      }`}
    >
      <div className="w-72 flex flex-col h-full">
        {/* Sidebar Top Bar (ChatGPT-style header with Search & Collapse button) */}
        <div className="h-12 px-3 flex items-center justify-between border-b border-slate-200/60">
          <span className="text-xs font-bold text-slate-700 tracking-tight pl-1">
            TAPF Policy Bot
          </span>
          <div className="flex items-center space-x-1">
            <button
              onClick={() => {
                setShowSearch(!showSearch);
                if (showSearch && searchTerm) {
                  setSearchTerm('');
                  onSearch('');
                }
              }}
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                showSearch
                  ? 'bg-slate-200 text-slate-900'
                  : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-800'
              }`}
              title="Search conversations"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 transition cursor-pointer"
              title="Hide panel"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* New Chat + Optional Search */}
        <div className="p-3 space-y-2.5 border-b border-slate-200/60">
          <button
            onClick={onNewSession}
            className="w-full flex items-center justify-between rounded-xl bg-white hover:bg-slate-100/80 border border-slate-200/90 px-3 py-2 text-xs font-semibold text-slate-800 transition shadow-2xs cursor-pointer"
          >
            <span className="flex items-center space-x-2 truncate">
              <Plus className="h-4 w-4 text-[#003b7a] flex-shrink-0" />
              <span className="truncate">New Chat</span>
            </span>
            <span className="text-[10px] text-slate-400 font-normal truncate max-w-[100px]">
              {selectedScopeName}
            </span>
          </button>

          {showSearch && (
            <div className="relative animate-in fade-in duration-150">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={handleSearchChange}
                autoFocus
                placeholder="Search chat history..."
                className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-7 py-1.5 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#003b7a]"
              />
              {searchTerm && (
                <button
                  onClick={() => {
                    setSearchTerm('');
                    onSearch('');
                  }}
                  className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Conversations History */}
        <div className="flex-1 overflow-y-auto p-2.5 space-y-0.5 min-h-0">
          <div className="px-2 py-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <span className="truncate max-w-[180px]">Recent • {selectedScopeName}</span>
            <span>{sessions.length}</span>
          </div>

          {sessions.length === 0 ? (
            <div className="text-center py-8 px-4">
              <p className="text-xs text-slate-400">No conversations yet.</p>
            </div>
          ) : (
            sessions.map(s => {
              const isActive = s.id === activeSessionId;
              const badge = getScopeBadge(s);
              return (
                <div
                  key={s.id}
                  onClick={() => onSelectSession(s.id)}
                  className={`group flex items-center justify-between rounded-xl px-2.5 py-2 text-xs transition cursor-pointer ${
                    isActive
                      ? 'bg-slate-200/80 text-slate-900 font-semibold'
                      : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center space-x-2 overflow-hidden flex-1 min-w-0">
                    <MessageSquare
                      className={`h-3.5 w-3.5 flex-shrink-0 ${
                        isActive ? 'text-[#003b7a]' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{s.title || 'New Chat'}</span>
                    {badge && (
                      <span
                        className={`text-[9px] font-medium px-1.5 py-0.2 rounded border flex-shrink-0 ${badge.bg}`}
                      >
                        {badge.label}
                      </span>
                    )}
                  </div>

                  <button
                    onClick={e => {
                      e.stopPropagation();
                      onDeleteSession(s.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-400 hover:text-rose-600 transition ml-1 cursor-pointer"
                    title="Delete chat"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
}
