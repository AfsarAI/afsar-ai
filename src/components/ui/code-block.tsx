'use client';

/**
 * CodeBlock — Fenced code block with:
 * - Language badge
 * - Syntax-highlighted background (dark surface)
 * - Copy-to-clipboard button
 * - Horizontal scroll for long lines
 */

import * as React from 'react';
import { Copy, Check } from 'lucide-react';

// Map of common language identifiers → display label
const LANG_LABELS: Record<string, string> = {
  js: 'JavaScript',
  javascript: 'JavaScript',
  ts: 'TypeScript',
  typescript: 'TypeScript',
  jsx: 'JSX',
  tsx: 'TSX',
  py: 'Python',
  python: 'Python',
  bash: 'Bash',
  sh: 'Shell',
  shell: 'Shell',
  json: 'JSON',
  yaml: 'YAML',
  yml: 'YAML',
  sql: 'SQL',
  html: 'HTML',
  css: 'CSS',
  rust: 'Rust',
  go: 'Go',
  java: 'Java',
  cpp: 'C++',
  c: 'C',
  md: 'Markdown',
  markdown: 'Markdown',
  txt: 'Text',
  text: 'Text',
};

// Language → accent color class
const LANG_COLOR: Record<string, string> = {
  python: 'text-cyan-light',
  py: 'text-cyan-light',
  javascript: 'text-yellow-400',
  js: 'text-yellow-400',
  typescript: 'text-blue-400',
  ts: 'text-blue-400',
  tsx: 'text-blue-400',
  jsx: 'text-yellow-400',
  bash: 'text-emerald-light',
  sh: 'text-emerald-light',
  shell: 'text-emerald-light',
  json: 'text-orange-400',
  yaml: 'text-orange-400',
  yml: 'text-orange-400',
  sql: 'text-purple-400',
  html: 'text-red-400',
  css: 'text-pink-400',
  rust: 'text-orange-500',
  go: 'text-cyan-400',
};

interface CodeBlockProps {
  code: string;
  lang?: string;
  className?: string;
}

export function CodeBlock({ code, lang = '', className = '' }: CodeBlockProps) {
  const [copied, setCopied] = React.useState(false);
  const normalizedLang = lang.toLowerCase().trim();
  const label = LANG_LABELS[normalizedLang] ?? (lang || 'Code');
  const colorClass = LANG_COLOR[normalizedLang] ?? 'text-muted';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable (e.g., in some iframes)
    }
  };

  return (
    <div
      className={`my-3 rounded-xl border border-border/60 bg-surface-2 overflow-hidden shadow-sm ${className}`}
    >
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 bg-surface-3 border-b border-border/50">
        <span className={`text-xs font-mono font-semibold ${colorClass}`}>
          {label}
        </span>
        <button
          onClick={handleCopy}
          title="Copy code"
          className="flex items-center gap-1 px-2 py-0.5 rounded-md text-xs text-muted hover:text-foreground hover:bg-surface-2 transition-all active:scale-95"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-light" />
              <span className="text-emerald-light">Copied!</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      {/* Code content */}
      <div className="overflow-x-auto">
        <pre className="p-4 text-xs sm:text-sm font-mono text-foreground/85 leading-relaxed whitespace-pre">
          <code>{code}</code>
        </pre>
      </div>
    </div>
  );
}
