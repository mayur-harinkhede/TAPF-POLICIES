'use client';

import React, { useState } from 'react';
import { Bot, User, ThumbsUp, ThumbsDown, FileText, CheckCircle2 } from 'lucide-react';
import { ChatMessage, Citation } from '@/types';
import MarkdownMessage from './MarkdownMessage';

interface MessageBubbleProps {
  message: ChatMessage;
  onCitationClick: (citation: Citation) => void;
  onFeedbackSubmit: (messageId: string, isHelpful: boolean, comment?: string) => void;
}

export default function MessageBubble({ message, onCitationClick, onFeedbackSubmit }: MessageBubbleProps) {
  const isUser = message.sender === 'user';
  const [feedbackGiven, setFeedbackGiven] = useState<'helpful' | 'unhelpful' | null>(
    message.feedback ? (message.feedback.is_helpful ? 'helpful' : 'unhelpful') : null
  );
  const [showCommentBox, setShowCommentBox] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [feedbackSaved, setFeedbackSaved] = useState(false);

  const handleFeedback = (isHelpful: boolean) => {
    const val = isHelpful ? 'helpful' : 'unhelpful';
    setFeedbackGiven(val);
    setFeedbackSaved(true);
    onFeedbackSubmit(message.id, isHelpful);
    if (!isHelpful) {
      setShowCommentBox(true);
    }
    setTimeout(() => setFeedbackSaved(false), 2500);
  };

  const handleSendComment = () => {
    if (commentText.trim()) {
      onFeedbackSubmit(message.id, false, commentText.trim());
      setShowCommentBox(false);
      setFeedbackSaved(true);
      setTimeout(() => setFeedbackSaved(false), 2500);
    }
  };

  return (
    <div className={`flex w-full space-x-3.5 my-5 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {/* Avatar for Assistant */}
      {!isUser && (
        <div className="flex-shrink-0 flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-700 to-indigo-600 text-white shadow-md shadow-blue-500/10 mt-1">
          <Bot className="h-4 w-4" />
        </div>
      )}

      {/* Bubble Container */}
      <div className={`max-w-[85%] md:max-w-2xl rounded-2xl px-5 py-4 transition ${
        isUser
          ? 'bg-blue-600 text-white rounded-br-xs shadow-sm'
          : 'bg-white border border-slate-200/90 text-slate-800 rounded-bl-xs shadow-xs'
      }`}>
        {/* Rendered Rich Markdown Message */}
        <MarkdownMessage content={message.content} isUser={isUser} />

        {/* Citations Badges */}
        {!isUser && message.citations && message.citations.length > 0 && (
          <div className="mt-4 pt-3 border-t border-slate-100">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-2 flex items-center space-x-1.5">
              <span>Verified Policy References</span>
              <span className="rounded-full bg-blue-100 text-blue-700 px-1.5 py-0.2 text-[9px] font-bold">
                {message.citations.length}
              </span>
            </p>
            <div className="flex flex-wrap gap-2">
              {message.citations.map((c, i) => (
                <button
                  key={i}
                  onClick={() => onCitationClick(c)}
                  className="flex items-center space-x-1.5 rounded-lg border border-blue-200/80 bg-blue-50/60 hover:bg-blue-100/70 hover:border-blue-300 px-2.5 py-1 text-xs text-blue-900 transition font-medium text-left shadow-2xs group"
                >
                  <FileText className="h-3.5 w-3.5 text-blue-600 group-hover:scale-105 transition flex-shrink-0" />
                  <span className="truncate max-w-[280px]">
                    <strong>{c.policy_code}</strong>: {c.document_title} • Page {c.page_number}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Assistant Footer: Timestamp & Feedback */}
        {!isUser && (
          <div className="mt-3.5 flex items-center justify-between pt-2.5 text-[11px] text-slate-400 border-t border-slate-50">
            <span className="font-mono text-[10px]">
              {new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>

            {/* Helpful / Not Helpful Buttons */}
            <div className="flex items-center space-x-2">
              {feedbackSaved && (
                <span className="text-[10px] text-emerald-600 flex items-center space-x-1 font-medium animate-in fade-in">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>Feedback recorded</span>
                </span>
              )}
              <span className="text-[10px] text-slate-400">Helpful?</span>
              <button
                onClick={() => handleFeedback(true)}
                className={`flex items-center space-x-1 rounded-md px-2 py-0.5 text-xs transition ${
                  feedbackGiven === 'helpful'
                    ? 'bg-emerald-100 text-emerald-800 font-semibold'
                    : 'hover:bg-slate-100 text-slate-500'
                }`}
                title="Helpful"
              >
                <ThumbsUp className="h-3 w-3" />
                <span>Yes</span>
              </button>

              <button
                onClick={() => handleFeedback(false)}
                className={`flex items-center space-x-1 rounded-md px-2 py-0.5 text-xs transition ${
                  feedbackGiven === 'unhelpful'
                    ? 'bg-rose-100 text-rose-800 font-semibold'
                    : 'hover:bg-slate-100 text-slate-500'
                }`}
                title="Not Helpful"
              >
                <ThumbsDown className="h-3 w-3" />
                <span>No</span>
              </button>
            </div>
          </div>
        )}

        {/* Optional Comment Input for Negative Feedback */}
        {showCommentBox && (
          <div className="mt-3 p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs animate-in fade-in">
            <p className="font-medium text-slate-700">How can we improve this policy answer?</p>
            <input
              type="text"
              value={commentText}
              onChange={e => setCommentText(e.target.value)}
              placeholder="e.g. Please specify the carry-over timeline..."
              className="w-full rounded-lg border border-slate-300 p-2 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white shadow-2xs"
            />
            <div className="flex justify-end space-x-2">
              <button
                onClick={() => setShowCommentBox(false)}
                className="px-2.5 py-1 text-slate-500 hover:text-slate-800 text-[11px]"
              >
                Cancel
              </button>
              <button
                onClick={handleSendComment}
                className="rounded-lg bg-blue-600 px-3 py-1 font-medium text-white hover:bg-blue-700 text-[11px] shadow-xs"
              >
                Submit Feedback
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Avatar for User */}
      {isUser && (
        <div className="flex-shrink-0 flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm mt-1">
          <User className="h-4 w-4" />
        </div>
      )}
    </div>
  );
}
