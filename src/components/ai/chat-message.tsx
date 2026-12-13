'use client';

import * as React from 'react';
import { User, Sparkles, Copy, Check, RotateCcw, AlertCircle } from 'lucide-react';
import { SourceCitations, SourceCitation } from './source-citations';
import { ToolIndicator } from './tool-indicator';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer';
import {
  buildToolFallbackSummary,
  ToolCallMetadata,
  ToolCallPayload,
} from '@/lib/agent/tool-metadata';
import { PortfolioManifest } from '@/lib/content/schema';

export interface MessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt?: string;
  toolCall?: ToolCallPayload;
  toolCalls?: ToolCallMetadata[];
  sources?: SourceCitation[];
  isStreaming?: boolean;
  isError?: boolean;
  suggestedFollowups?: string[];
}

interface ChatMessageProps {
  message: MessageItem;
  manifest?: PortfolioManifest;
  onNavigate?: (url: string) => void;
  onSelectFollowup?: (prompt: string) => void;
  onRetry?: () => void;
  onTriggerTool?: (toolCall: ToolCallPayload) => void;
}

export function ChatMessage({
  message,
  manifest,
  onNavigate,
  onSelectFollowup,
  onRetry,
  onTriggerTool,
}: ChatMessageProps) {
  const [copied, setCopied] = React.useState(false);
  const isUser = message.role === 'user';
  const ownerShort = manifest?.owner.shortName || 'Afsar';

  const resolvedToolCalls: ToolCallPayload[] = React.useMemo(() => {
    if (message.toolCalls && message.toolCalls.length > 0) {
      return message.toolCalls;
    }
    if (message.toolCall) {
      return [message.toolCall];
    }
    return [];
  }, [message.toolCalls, message.toolCall]);

  // Never render an assistant tool-call turn completely blank
  const displayContent = React.useMemo(() => {
    if (message.content && message.content.trim().length > 0) {
      return message.content;
    }
    if (!isUser && !message.isStreaming && resolvedToolCalls.length > 0) {
      return buildToolFallbackSummary(resolvedToolCalls, manifest);
    }
    return message.content;
  }, [message.content, message.isStreaming, isUser, resolvedToolCalls, manifest]);

  const handleCopy = () => {
    navigator.clipboard.writeText(displayContent || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className={`group flex gap-3.5 py-3 transition-colors ${
        isUser ? 'justify-end' : 'justify-start'
      }`}
    >
      {/* Assistant Avatar */}
      {!isUser && (
        <div className="flex-shrink-0 mt-0.5">
          <div className="h-8 w-8 rounded-xl bg-accent/15 border border-accent/30 flex items-center justify-center text-accent-light shadow-sm">
            <Sparkles className="h-4 w-4 text-accent-light" />
          </div>
        </div>
      )}

      {/* Message Body */}
      <div
        className={`max-w-[85%] sm:max-w-[80%] rounded-2xl p-4 ${
          isUser
            ? 'bg-surface-2/90 border border-white/[0.08] text-foreground'
            : message.isError
            ? 'bg-[#10131a]/90 border border-red-500/30 text-foreground'
            : 'bg-[#10131a]/90 border border-white/[0.07] text-foreground shadow-sm'
        }`}
      >
        {/* Header: Role label + copy button */}
        <div className="flex items-center justify-between gap-4 mb-1.5">
          <span className="text-xs font-semibold text-muted">
            {isUser ? 'You' : `${ownerShort} AI`}
          </span>
          {!isUser && !message.isStreaming && displayContent && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleCopy}
                className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-surface-2 text-muted hover:text-foreground text-xs flex items-center gap-1"
                title="Copy response"
              >
                {copied ? (
                  <Check className="h-3 w-3 text-accent-light" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
            </div>
          )}
        </div>

        {/* Content */}
        <div>
          {message.isError && (
            <div className="flex items-center gap-2 text-red-400 text-xs font-medium mb-2">
              <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
              <span>Service notice</span>
            </div>
          )}

          {isUser ? (
            <p className="text-sm sm:text-base text-foreground/90 leading-relaxed whitespace-pre-wrap">
              {displayContent}
            </p>
          ) : (
            displayContent && <MarkdownRenderer content={displayContent} size="base" />
          )}

          {message.isStreaming && (
            <span className="inline-block w-1.5 h-4 bg-accent animate-pulse ml-0.5 align-middle" />
          )}
        </div>

        {/* Retry on error */}
        {message.isError && onRetry && (
          <div className="mt-3 pt-2 border-t border-border/50">
            <button
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium text-foreground transition-all"
            >
              <RotateCcw className="h-3 w-3 text-accent-light" />
              <span>Retry Question</span>
            </button>
          </div>
        )}

        {/* Tool Action Confirmation Cards */}
        {resolvedToolCalls.length > 0 && (
          <div className="space-y-1.5">
            {resolvedToolCalls.map((tc, idx) => (
              <ToolIndicator
                key={`${tc.name}-${idx}`}
                toolCall={tc}
                manifest={manifest}
                onReTrigger={onTriggerTool}
              />
            ))}
          </div>
        )}

        {/* Grounded Sources */}
        {message.sources && message.sources.length > 0 && (
          <SourceCitations sources={message.sources} onNavigate={onNavigate} />
        )}

        {/* Suggested Followups */}
        {!message.isStreaming &&
          message.suggestedFollowups &&
          message.suggestedFollowups.length > 0 && (
            <div className="mt-3 pt-3 border-t border-border/50 flex flex-wrap gap-1.5">
              {message.suggestedFollowups.map((prompt, i) => (
                <button
                  key={i}
                  onClick={() => onSelectFollowup?.(prompt)}
                  className="px-2.5 py-1 rounded-lg text-xs bg-surface-2 hover:bg-surface-3 text-muted hover:text-foreground border border-border transition-all active:scale-95"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}
      </div>

      {/* User Avatar */}
      {isUser && (
        <div className="flex-shrink-0 mt-0.5">
          <div className="h-8 w-8 rounded-xl bg-surface-2 border border-border flex items-center justify-center text-muted">
            <User className="h-4 w-4" />
          </div>
        </div>
      )}
    </div>
  );
}
