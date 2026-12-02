import React from 'react';

/**
 * Minimal markdown subset for blog articles — no external dependency.
 * Supported: ## / ### headings, - or * lists, blank-line paragraphs,
 * **bold** and [text](url) inline. Everything renders as React text nodes,
 * so content is XSS-safe by construction (no dangerouslySetInnerHTML).
 */

/** Pure block parser → [{ type: 'h2'|'h3'|'p', text } | { type: 'ul', items }] */
export function parseMarkdownBlocks(md) {
  const lines = String(md || '').replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let para = [];
  let list = null;

  const flushPara = () => {
    if (para.length) { blocks.push({ type: 'p', text: para.join(' ') }); para = []; }
  };
  const flushList = () => {
    if (list) { blocks.push({ type: 'ul', items: list }); list = null; }
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flushPara(); flushList(); continue; }
    if (line.startsWith('### '))      { flushPara(); flushList(); blocks.push({ type: 'h3', text: line.slice(4) }); }
    else if (line.startsWith('## '))  { flushPara(); flushList(); blocks.push({ type: 'h2', text: line.slice(3) }); }
    else if (line.startsWith('# '))   { flushPara(); flushList(); blocks.push({ type: 'h2', text: line.slice(2) }); }
    else if (/^[-*] /.test(line))     { flushPara(); if (!list) list = []; list.push(line.slice(2)); }
    else para.push(line);
  }
  flushPara(); flushList();
  return blocks;
}

/** Inline **bold** and [text](url) → array of strings/React elements */
export function renderInline(text) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, i) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const href = link[2];
      const isExternal = /^https?:\/\//.test(href);
      return (
        <a
          key={i}
          href={href}
          {...(isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          className="text-blue-600 hover:underline"
        >
          {link[1]}
        </a>
      );
    }
    return part;
  });
}

/** Article body renderer used by the public blog pages */
export function BlogMarkdown({ content }) {
  const blocks = parseMarkdownBlocks(content);
  return (
    <div className="space-y-4">
      {blocks.map((block, i) => {
        if (block.type === 'h2') {
          return <h2 key={i} className="text-xl font-black text-slate-900 pt-4">{renderInline(block.text)}</h2>;
        }
        if (block.type === 'h3') {
          return <h3 key={i} className="text-base font-bold text-slate-900 pt-2">{renderInline(block.text)}</h3>;
        }
        if (block.type === 'ul') {
          return (
            <ul key={i} className="list-disc list-inside space-y-1.5 ml-2 text-sm text-slate-500 leading-relaxed">
              {block.items.map((item, j) => <li key={j}>{renderInline(item)}</li>)}
            </ul>
          );
        }
        return <p key={i} className="text-sm text-slate-500 leading-relaxed">{renderInline(block.text)}</p>;
      })}
    </div>
  );
}
