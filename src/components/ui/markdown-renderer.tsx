'use client';

/**
 * MarkdownRenderer — Zero-dependency inline Markdown parser/renderer.
 * Handles: headings (h1–h4), bold/italic/code inline, fenced code blocks,
 * blockquotes, unordered & ordered lists (with nesting), horizontal rules,
 * tables, and paragraph wrapping.
 *
 * Renders only safe, pre-trusted content (project/AI markdown from our own
 * content pipeline). No raw dangerouslySetInnerHTML — all rendered via React.
 */

import * as React from 'react';
import { CodeBlock } from './code-block';

// ─── Types ───────────────────────────────────────────────────────────────────

interface MarkdownRendererProps {
  content: string;
  /** prose-sm or prose-base scaling. Default: 'base' */
  size?: 'sm' | 'base';
  className?: string;
}

// ─── Inline Parser ────────────────────────────────────────────────────────────

/**
 * Parses inline markdown segments: **bold**, *italic*, `code`, [link](url),
 * and plain text — returns an array of React nodes.
 */
function parseInline(text: string, keyPrefix: string): React.ReactNode[] {
  // Pattern: bold, italic, inline code, link
  const TOKEN = /(\*\*\*.*?\*\*\*|\*\*.*?\*\*|\*.*?\*|`[^`]+`|\[([^\]]+)\]\(([^)]+)\))/g;
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = TOKEN.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];

    if (token.startsWith('***') && token.endsWith('***')) {
      nodes.push(
        <strong key={`${keyPrefix}-${match.index}-bdi`} className="font-bold italic text-foreground">
          {token.slice(3, -3)}
        </strong>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`${keyPrefix}-${match.index}-b`} className="font-semibold text-foreground">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={`${keyPrefix}-${match.index}-i`} className="italic text-foreground/85">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`${keyPrefix}-${match.index}-c`}
          className="px-1.5 py-0.5 rounded-md bg-surface-3 text-accent-light font-mono text-[0.82em] border border-border/60"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (match[2] && match[3]) {
      // [text](url)
      nodes.push(
        <a
          key={`${keyPrefix}-${match.index}-a`}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent-light underline underline-offset-2 hover:text-accent transition-colors"
        >
          {match[2]}
        </a>
      );
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

// ─── Block Tokenizer ─────────────────────────────────────────────────────────

type BlockToken =
  | { type: 'heading'; level: 1 | 2 | 3 | 4; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'code'; lang: string; code: string }
  | { type: 'blockquote'; lines: string[] }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'hr' }
  | { type: 'table'; header: string[]; rows: string[][] };

function tokenizeBlocks(raw: string): BlockToken[] {
  const lines = raw.split('\n');
  const tokens: BlockToken[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.match(/^```/)) {
      const langMatch = line.match(/^```(\w*)/);
      const lang = langMatch?.[1] ?? '';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].match(/^```/)) {
        codeLines.push(lines[i]);
        i++;
      }
      tokens.push({ type: 'code', lang, code: codeLines.join('\n') });
      i++; // skip closing ```
      continue;
    }

    // Horizontal rule
    if (line.match(/^(\-{3,}|\*{3,}|_{3,})\s*$/)) {
      tokens.push({ type: 'hr' });
      i++;
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,4})\s+(.+)/);
    if (headingMatch) {
      tokens.push({
        type: 'heading',
        level: headingMatch[1].length as 1 | 2 | 3 | 4,
        text: headingMatch[2].trim(),
      });
      i++;
      continue;
    }

    // Blockquote
    if (line.startsWith('> ')) {
      const bqLines: string[] = [];
      while (i < lines.length && lines[i].startsWith('> ')) {
        bqLines.push(lines[i].slice(2));
        i++;
      }
      tokens.push({ type: 'blockquote', lines: bqLines });
      continue;
    }

    // Unordered list
    if (line.match(/^(\s*[-*+]\s)/)) {
      const items: string[] = [];
      while (i < lines.length && lines[i].match(/^(\s*[-*+]\s)/)) {
        items.push(lines[i].replace(/^\s*[-*+]\s+/, '').trim());
        i++;
      }
      tokens.push({ type: 'ul', items });
      continue;
    }

    // Ordered list
    if (line.match(/^\d+\.\s/)) {
      const items: string[] = [];
      while (i < lines.length && lines[i].match(/^\d+\.\s/)) {
        items.push(lines[i].replace(/^\d+\.\s+/, '').trim());
        i++;
      }
      tokens.push({ type: 'ol', items });
      continue;
    }

    // Table (GitHub-flavored)
    if (line.includes('|') && i + 1 < lines.length && lines[i + 1].match(/^\|?[\s\-|:]+\|?$/)) {
      const parseRow = (r: string) =>
        r
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());

      const header = parseRow(line);
      i += 2; // skip separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes('|')) {
        rows.push(parseRow(lines[i]));
        i++;
      }
      tokens.push({ type: 'table', header, rows });
      continue;
    }

    // Empty line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Paragraph — collect until blank or block token
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].match(/^#{1,4}\s/) &&
      !lines[i].match(/^```/) &&
      !lines[i].startsWith('> ') &&
      !lines[i].match(/^(\s*[-*+]\s)/) &&
      !lines[i].match(/^\d+\.\s/) &&
      !lines[i].match(/^(\-{3,}|\*{3,}|_{3,})\s*$/)
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    if (paraLines.length > 0) {
      tokens.push({ type: 'paragraph', text: paraLines.join(' ') });
    }
  }

  return tokens;
}

// ─── Block Renderer ───────────────────────────────────────────────────────────

function renderBlock(token: BlockToken, idx: number, size: 'sm' | 'base'): React.ReactNode {
  const keyBase = `blk-${idx}`;
  const textBase = size === 'sm' ? 'text-sm leading-relaxed' : 'text-[15px] sm:text-base leading-[1.72]';

  switch (token.type) {
    case 'heading': {
      const klass = {
        1: `text-2xl sm:text-[1.75rem] font-bold text-foreground tracking-tight mt-6 mb-2.5`,
        2: `text-lg sm:text-xl font-semibold text-foreground mt-6 mb-2 pt-4 border-t border-border/40`,
        3: `text-base sm:text-lg font-semibold text-foreground/95 mt-4 mb-1.5`,
        4: `text-sm sm:text-base font-semibold text-muted mt-3 mb-1`,
      }[token.level];
      const Tag = `h${token.level}` as keyof React.JSX.IntrinsicElements;
      return (
        <Tag key={keyBase} className={klass}>
          {parseInline(token.text, keyBase)}
        </Tag>
      );
    }

    case 'paragraph':
      return (
        <p key={keyBase} className={`${textBase} text-foreground/85 my-2.5`}>
          {parseInline(token.text, keyBase)}
        </p>
      );

    case 'code':
      return <CodeBlock key={keyBase} lang={token.lang} code={token.code} />;

    case 'blockquote':
      return (
        <blockquote
          key={keyBase}
          className="my-3.5 pl-4 border-l-4 border-accent/60 bg-accent-muted/30 rounded-r-xl py-3 pr-4"
        >
          {token.lines.map((l, li) => (
            <p key={li} className={`${textBase} text-foreground/80`}>
              {parseInline(l, `${keyBase}-bq${li}`)}
            </p>
          ))}
        </blockquote>
      );

    case 'ul':
      return (
        <ul key={keyBase} className="my-2.5 space-y-1.5 pl-5 list-none">
          {token.items.map((item, ii) => (
            <li key={ii} className={`${textBase} text-foreground/85 flex gap-2.5`}>
              <span className="mt-[0.55em] flex-shrink-0 h-1.5 w-1.5 rounded-full bg-accent/80" />
              <span>{parseInline(item, `${keyBase}-ul${ii}`)}</span>
            </li>
          ))}
        </ul>
      );

    case 'ol':
      return (
        <ol key={keyBase} className="my-2.5 space-y-1.5 pl-5 list-none">
          {token.items.map((item, ii) => (
            <li key={ii} className={`${textBase} text-foreground/85 flex gap-2.5`}>
              <span className="flex-shrink-0 font-mono text-xs sm:text-sm text-accent-light mt-[0.22em] min-w-[1.25rem]">
                {ii + 1}.
              </span>
              <span>{parseInline(item, `${keyBase}-ol${ii}`)}</span>
            </li>
          ))}
        </ol>
      );

    case 'hr':
      return <hr key={keyBase} className="my-5 border-t border-border/50" />;

    case 'table':
      return (
        <div key={keyBase} className="my-4 overflow-x-auto rounded-xl border border-border/60">
          <table className="w-full text-xs sm:text-sm text-left">
            <thead className="bg-surface-2 border-b border-border/60">
              <tr>
                {token.header.map((h, hi) => (
                  <th
                    key={hi}
                    className="px-3.5 py-2.5 font-semibold text-foreground/95 whitespace-nowrap"
                  >
                    {parseInline(h, `${keyBase}-th${hi}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {token.rows.map((row, ri) => (
                <tr
                  key={ri}
                  className="border-b border-border/30 last:border-0 hover:bg-surface-2/60 transition-colors"
                >
                  {row.map((cell, ci) => (
                    <td key={ci} className="px-3.5 py-2.5 text-foreground/80">
                      {parseInline(cell, `${keyBase}-td${ri}-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    default:
      return null;
  }
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function MarkdownRenderer({ content, size = 'base', className = '' }: MarkdownRendererProps) {
  const tokens = React.useMemo(() => tokenizeBlocks(content), [content]);

  return (
    <div className={`markdown-body ${className}`}>
      {tokens.map((token, idx) => renderBlock(token, idx, size))}
    </div>
  );
}

/**
 * Strips Markdown tokens to produce a plain-text excerpt.
 * Used for project card snippets.
 */
export function stripMarkdown(text: string): string {
  return text
    .replace(/^#{1,6}\s+/gm, '')          // headings
    .replace(/\*\*\*(.*?)\*\*\*/g, '$1')   // bold+italic
    .replace(/\*\*(.*?)\*\*/g, '$1')       // bold
    .replace(/\*(.*?)\*/g, '$1')           // italic
    .replace(/`([^`]+)`/g, '$1')           // inline code
    .replace(/^>\s+/gm, '')                // blockquotes
    .replace(/^[-*+]\s+/gm, '')            // list bullets
    .replace(/^\d+\.\s+/gm, '')            // numbered lists
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // links
    .replace(/---/g, '')                   // hr
    .replace(/\n{2,}/g, ' ')              // collapse newlines
    .trim();
}
