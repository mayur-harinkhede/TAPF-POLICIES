'use client';

import React from 'react';
import { BookOpen } from 'lucide-react';

interface MarkdownMessageProps {
  content: string;
  isUser?: boolean;
}

/**
 * Enterprise-grade Markdown Message Renderer
 * Formats headings, bullet lists, bold metrics, source footers, and numbered items cleanly
 * without exposing raw markdown asterisks or harsh unformatted walls of text.
 */
export default function MarkdownMessage({ content, isUser = false }: MarkdownMessageProps) {
  if (isUser) {
    return <p className="text-sm leading-relaxed whitespace-pre-wrap">{content}</p>;
  }

  // Split content into paragraph/block segments
  const lines = content.split('\n');
  const renderedElements: React.ReactNode[] = [];
  let currentList: { type: 'bullet' | 'number'; items: string[] } | null = null;

  const flushList = () => {
    if (!currentList) return;
    const listKey = `list-${renderedElements.length}`;
    if (currentList.type === 'bullet') {
      renderedElements.push(
        <ul key={listKey} className="my-2.5 space-y-1.5 pl-1">
          {currentList.items.map((item, idx) => (
            <li key={idx} className="flex items-start space-x-2.5 text-xs text-slate-700 leading-relaxed">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-blue-600 mt-1.5 flex-shrink-0" />
              <div className="flex-1">{formatInline(item)}</div>
            </li>
          ))}
        </ul>
      );
    } else {
      renderedElements.push(
        <ol key={listKey} className="my-2.5 space-y-1.5 pl-1">
          {currentList.items.map((item, idx) => (
            <li key={idx} className="flex items-start space-x-2.5 text-xs text-slate-700 leading-relaxed">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-700 mt-0.5 flex-shrink-0">
                {idx + 1}
              </span>
              <div className="flex-1">{formatInline(item)}</div>
            </li>
          ))}
        </ol>
      );
    }
    currentList = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      flushList();
      continue;
    }

    // Source Citation Footnote (e.g. *Source: ...* or Source: ...)
    if (
      trimmed.toLowerCase().startsWith('*source:') ||
      trimmed.toLowerCase().startsWith('source:') ||
      trimmed.toLowerCase().startsWith('verified source:')
    ) {
      flushList();
      const cleanSource = trimmed.replace(/^\*+|\*+$/g, '');
      renderedElements.push(
        <div
          key={`source-${i}`}
          className="my-3 flex items-start space-x-2 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3.5 py-2 text-[11px] text-slate-600 font-medium"
        >
          <BookOpen className="h-3.5 w-3.5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1 italic">{formatInline(cleanSource)}</div>
        </div>
      );
      continue;
    }

    // Headings (### or ## or #)
    if (trimmed.startsWith('#')) {
      flushList();
      const level = (trimmed.match(/^#+/) || ['#'])[0].length;
      const text = trimmed.replace(/^#+\s*/, '');
      if (level <= 2) {
        renderedElements.push(
          <h3 key={`h-${i}`} className="font-bold text-slate-900 text-sm tracking-tight mt-3 mb-1.5 flex items-center space-x-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-600 inline-block" />
            <span>{formatInline(text)}</span>
          </h3>
        );
      } else {
        renderedElements.push(
          <h4 key={`h-${i}`} className="font-semibold text-slate-800 text-xs tracking-tight mt-2.5 mb-1 text-slate-900">
            {formatInline(text)}
          </h4>
        );
      }
      continue;
    }

    // Bullet Items (- or * or •)
    const bulletMatch = trimmed.match(/^[-*•]\s+(.*)/);
    if (bulletMatch) {
      if (!currentList || currentList.type !== 'bullet') {
        flushList();
        currentList = { type: 'bullet', items: [] };
      }
      currentList.items.push(bulletMatch[1]);
      continue;
    }

    // Numbered Items (1. or 2.)
    const numberMatch = trimmed.match(/^\d+\.\s+(.*)/);
    if (numberMatch) {
      if (!currentList || currentList.type !== 'number') {
        flushList();
        currentList = { type: 'number', items: [] };
      }
      currentList.items.push(numberMatch[1]);
      continue;
    }

    // Blockquote (> ...)
    if (trimmed.startsWith('>')) {
      flushList();
      const quoteText = trimmed.replace(/^>\s*/, '');
      renderedElements.push(
        <blockquote
          key={`quote-${i}`}
          className="my-2 border-l-2 border-blue-600 bg-blue-50/40 pl-3 py-1.5 text-xs text-slate-700 italic rounded-r-lg"
        >
          {formatInline(quoteText)}
        </blockquote>
      );
      continue;
    }

    // Regular Paragraph
    flushList();
    renderedElements.push(
      <p key={`p-${i}`} className="text-xs text-slate-700 leading-relaxed my-1.5">
        {formatInline(trimmed)}
      </p>
    );
  }

  flushList();

  return <div className="space-y-1">{renderedElements}</div>;
}

/**
 * Helper to parse inline markdown:
 * - **bold**
 * - *italic*
 * - `code`
 */
function formatInline(text: string): React.ReactNode {
  // Regex splitting by bold (**...**), code (`...`), and italics (*...*)
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);

  return tokens.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={index} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={index} className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-slate-800">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return (
        <em key={index} className="italic text-slate-600">
          {part.slice(1, -1)}
        </em>
      );
    }
    return part;
  });
}
