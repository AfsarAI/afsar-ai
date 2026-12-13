'use client';

import * as React from 'react';
import { Sparkles, Trash2, ArrowDown, Compass, History, Plus } from 'lucide-react';
import { ChatMessage, MessageItem } from './chat-message';
import { ChatInput } from './chat-input';
import { ChatSidebar } from './chat-sidebar';
import {
  listSessions,
  loadSession,
  saveSession,
  deleteSession,
  clearAllSessions,
  getActiveSessionId,
  setActiveSessionId,
  getGuestId,
  deriveSessionTitle,
  toStoredMessage,
  fromStoredMessage,
  buildHistoryPayload,
  ChatSession,
  SessionSummary,
  StoredMessage,
} from '@/lib/chat-storage';
import {
  buildToolFallbackSummary,
  getToolCallMetadata,
  ToolCallMetadata,
  ToolCallPayload,
} from '@/lib/agent/tool-metadata';
import {
  PortfolioManifest,
  isSafeHttpOrMailOrRelativeUrl,
} from '@/lib/content/schema';

interface ChatContainerProps {
  manifest: PortfolioManifest;
  onOpenProject?: (projectId: string) => void;
  onNavigateSection?: (sectionId: string) => void;
  onSwitchToExplore?: () => void;
  isVisible?: boolean;
  sidebarOpen?: boolean;
  onSetSidebarOpen?: (open: boolean) => void;
  className?: string;
}

function hydrateMessage(stored: StoredMessage): MessageItem {
  const ui = fromStoredMessage(stored);
  return {
    id: ui.id,
    role: ui.role,
    content: ui.content,
    createdAt: ui.createdAt,
    sources: ui.sources,
    toolCall: ui.toolCall,
    toolCalls: ui.toolCalls,
    suggestedFollowups: ui.suggestedFollowups,
  };
}

function hasRenderableContent(msg: MessageItem): boolean {
  return (
    msg.content.trim().length > 0 ||
    (Array.isArray(msg.toolCalls) && msg.toolCalls.length > 0) ||
    Boolean(msg.toolCall)
  );
}

export function ChatContainer({
  manifest,
  onOpenProject,
  onNavigateSection,
  onSwitchToExplore,
  isVisible = true,
  sidebarOpen = false,
  onSetSidebarOpen,
  className = '',
}: ChatContainerProps) {
  const ownerShort = manifest.owner.shortName || 'Afsar';
  const suggestedPrompts = manifest.suggestedPrompts;
  const externalUrls = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const link of manifest.externalLinks) {
      if (isSafeHttpOrMailOrRelativeUrl(link.url)) {
        map[link.platform] = link.url;
      }
    }
    return map;
  }, [manifest.externalLinks]);
  const [messages, setMessages] = React.useState<MessageItem[]>([]);
  const [sessions, setSessions] = React.useState<SessionSummary[]>([]);
  const [activeSessionId, setActiveSessionIdState] = React.useState<string | null>(null);
  const [activeSessionMeta, setActiveSessionMeta] = React.useState<{
    title: string;
    createdAt: string;
  } | null>(null);
  const [isStreaming, setIsStreaming] = React.useState(false);
  const [lastUserMessage, setLastUserMessage] = React.useState<string | null>(null);
  const [restoredSessionId, setRestoredSessionId] = React.useState<string | null>(null);

  const abortControllerRef = React.useRef<AbortController | null>(null);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);
  const activeSessionIdRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    activeSessionIdRef.current = activeSessionId;
  }, [activeSessionId]);

  const hasMessages = messages.length > 0;

  // ── Hydrate multi-session state on mount (client-only) ────────────────────
  React.useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      const summaries = await listSessions();
      if (cancelled) return;
      setSessions(summaries);

      const savedActiveId = getActiveSessionId();
      if (savedActiveId) {
        const session = await loadSession(savedActiveId);
        if (cancelled) return;

        if (session && session.messages.length > 0) {
          const restored = session.messages
            .map(hydrateMessage)
            .filter(hasRenderableContent);

          if (restored.length > 0) {
            setActiveSessionIdState(session.sessionId);
            activeSessionIdRef.current = session.sessionId;
            setActiveSessionMeta({
              title: session.title,
              createdAt: session.createdAt,
            });
            setMessages(restored);
            setRestoredSessionId(session.sessionId);
          }
        }
      }
    }

    hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  // ── Scroll to bottom only when visible & active ───────────────────────────
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  React.useEffect(() => {
    if (hasMessages && isVisible) {
      scrollToBottom();
    }
  }, [messages, isStreaming, hasMessages, isVisible]);

  // ── Persist session snapshot helper ───────────────────────────────────────
  const persistSessionSnapshot = React.useCallback(
    async (
      sessionId: string,
      title: string,
      createdAt: string,
      msgs: MessageItem[]
    ) => {
      const settled = msgs
        .filter((m) => !m.isStreaming && !m.isError)
        .map(toStoredMessage)
        .filter(
          (m) =>
            m.content.trim().length > 0 ||
            (Array.isArray(m.toolCalls) && m.toolCalls.length > 0)
        );

      const sessionObj: ChatSession = {
        sessionId,
        guestId: getGuestId(),
        title: title && title !== 'New Conversation' ? title : deriveSessionTitle(settled),
        createdAt,
        updatedAt: new Date().toISOString(),
        messageCount: settled.length,
        messages: settled,
      };

      await saveSession(sessionObj);
      const updatedSummaries = await listSessions();
      setSessions(updatedSummaries);
    },
    []
  );

  // ── Tool call executor (also used by action card re-trigger) ──────────────
  const handleToolCall = React.useCallback(
    (toolCall: ToolCallPayload) => {
      const { name, arguments: args } = toolCall;

      if (name === 'openSection') {
        const section = (args.section as string) || 'projects';
        onNavigateSection?.(section);
      } else if (name === 'openProject') {
        const projectId = (args.projectId as string) || '';
        const isKnown = manifest.projects.some((p) => p.id === projectId);
        if (projectId && isKnown) onOpenProject?.(projectId);
      } else if (name === 'openResume') {
        window.open('/resume.pdf', '_blank', 'noopener,noreferrer');
      } else if (name === 'openExternalLink') {
        const platform = (args.platform as string) || '';
        const targetUrl = externalUrls[platform];
        if (targetUrl && isSafeHttpOrMailOrRelativeUrl(targetUrl)) {
          window.open(targetUrl, '_blank', 'noopener,noreferrer');
        }
      }
    },
    [onNavigateSection, onOpenProject, manifest.projects, externalUrls]
  );

  const handleStopStreaming = React.useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  }, []);

  // ── Session Management Handlers ───────────────────────────────────────────
  const handleNewChat = React.useCallback(() => {
    if (isStreaming) handleStopStreaming();
    setActiveSessionId(null);
    setActiveSessionIdState(null);
    activeSessionIdRef.current = null;
    setActiveSessionMeta(null);
    setMessages([]);
    setLastUserMessage(null);
    setRestoredSessionId(null);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      onSetSidebarOpen?.(false);
    }
  }, [isStreaming, handleStopStreaming, onSetSidebarOpen]);

  const handleSelectSession = React.useCallback(
    async (sessionId: string) => {
      if (isStreaming) handleStopStreaming();
      const loaded = await loadSession(sessionId);
      if (!loaded) return;

      setActiveSessionId(loaded.sessionId);
      setActiveSessionIdState(loaded.sessionId);
      activeSessionIdRef.current = loaded.sessionId;
      setActiveSessionMeta({
        title: loaded.title,
        createdAt: loaded.createdAt,
      });
      setMessages(loaded.messages.map(hydrateMessage).filter(hasRenderableContent));
      setRestoredSessionId(loaded.sessionId);
      setLastUserMessage(null);

      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        onSetSidebarOpen?.(false);
      }
    },
    [isStreaming, handleStopStreaming, onSetSidebarOpen]
  );

  const handleDeleteSession = React.useCallback(
    async (sessionId: string) => {
      if (isStreaming && activeSessionIdRef.current === sessionId) {
        handleStopStreaming();
      }
      const remaining = await deleteSession(sessionId);
      setSessions(remaining);

      if (activeSessionIdRef.current === sessionId) {
        setActiveSessionId(null);
        setActiveSessionIdState(null);
        activeSessionIdRef.current = null;
        setActiveSessionMeta(null);
        setMessages([]);
        setLastUserMessage(null);
        setRestoredSessionId(null);
      }
    },
    [isStreaming, handleStopStreaming]
  );

  const handleClearAllHistory = React.useCallback(async () => {
    if (isStreaming) handleStopStreaming();
    await clearAllSessions();
    setSessions([]);
    setActiveSessionIdState(null);
    activeSessionIdRef.current = null;
    setActiveSessionMeta(null);
    setMessages([]);
    setLastUserMessage(null);
    setRestoredSessionId(null);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      onSetSidebarOpen?.(false);
    }
  }, [isStreaming, handleStopStreaming, onSetSidebarOpen]);

  // ── Main Send Message Handler ─────────────────────────────────────────────
  const handleSendMessage = async (text: string) => {
    const trimmedPrompt = text.trim();
    if (!trimmedPrompt || isStreaming) return;

    setLastUserMessage(trimmedPrompt);
    const nowIso = new Date().toISOString();
    const userMessageId = `user-${Date.now()}`;
    const assistantMessageId = `asst-${Date.now() + 1}`;

    // Create or reuse active session
    let targetSessionId = activeSessionIdRef.current;
    let targetTitle = activeSessionMeta?.title || 'New Conversation';
    let targetCreatedAt = activeSessionMeta?.createdAt || nowIso;

    if (!targetSessionId) {
      targetSessionId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      targetTitle = deriveSessionTitle([{ role: 'user', content: trimmedPrompt }]);
      targetCreatedAt = nowIso;
      setActiveSessionId(targetSessionId);
      setActiveSessionIdState(targetSessionId);
      activeSessionIdRef.current = targetSessionId;
      setActiveSessionMeta({ title: targetTitle, createdAt: targetCreatedAt });
    } else if (targetTitle === 'New Conversation') {
      targetTitle = deriveSessionTitle([{ role: 'user', content: trimmedPrompt }]);
      setActiveSessionMeta({ title: targetTitle, createdAt: targetCreatedAt });
    }

    const userMsg: MessageItem = {
      id: userMessageId,
      role: 'user',
      content: trimmedPrompt,
      createdAt: nowIso,
    };
    const priorMessages = messages;
    const currentMessages = [...priorMessages, userMsg];

    const historyPayload = buildHistoryPayload(
      priorMessages.map((m) => ({
        role: m.role,
        content: m.content,
        toolCalls: m.toolCalls,
        toolCall: m.toolCall,
      })),
      10,
      800,
      6000
    );

    setMessages([
      ...currentMessages,
      {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        createdAt: nowIso,
        isStreaming: true,
      },
    ]);
    setIsStreaming(true);

    // Persist user turn right away
    await persistSessionSnapshot(
      targetSessionId,
      targetTitle,
      targetCreatedAt,
      currentMessages
    );

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    let accumulatedText = '';
    const detectedToolCalls: ToolCallMetadata[] = [];
    let detectedSources: NonNullable<MessageItem['sources']> = [];

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmedPrompt, history: historyPayload }),
        signal: abortController.signal,
      });

      if (!response.ok) {
        const errorJson = await response.json().catch(() => ({}));
        throw new Error(errorJson.error || `Server responded with status ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No readable stream available');

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data: ')) continue;

          try {
            const parsed = JSON.parse(trimmed.slice(6));

            if (parsed.type === 'text' && parsed.content) {
              accumulatedText += parsed.content;
              if (activeSessionIdRef.current === targetSessionId) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMessageId
                      ? { ...m, content: accumulatedText, isStreaming: true }
                      : m
                  )
                );
              }
            } else if (parsed.type === 'tool_call' && parsed.toolCall) {
              const richCall = getToolCallMetadata(parsed.toolCall, manifest);
              const sig = `${richCall.name}:${JSON.stringify(richCall.arguments)}`;
              if (
                !detectedToolCalls.some(
                  (d) => `${d.name}:${JSON.stringify(d.arguments)}` === sig
                )
              ) {
                detectedToolCalls.push(richCall);
              }

              if (activeSessionIdRef.current === targetSessionId) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMessageId
                      ? {
                          ...m,
                          toolCall: detectedToolCalls[0],
                          toolCalls: [...detectedToolCalls],
                        }
                      : m
                  )
                );
              }

              // Persist interim assistant state before navigating/opening modal
              await persistSessionSnapshot(
                targetSessionId,
                targetTitle,
                targetCreatedAt,
                [
                  ...currentMessages,
                  {
                    id: assistantMessageId,
                    role: 'assistant',
                    content:
                      accumulatedText.trim().length > 0
                        ? accumulatedText
                        : buildToolFallbackSummary(detectedToolCalls, manifest),
                    createdAt: new Date().toISOString(),
                    toolCall: detectedToolCalls[0],
                    toolCalls: [...detectedToolCalls],
                    sources: detectedSources,
                  },
                ]
              );

              handleToolCall(parsed.toolCall);
            } else if (parsed.type === 'sources' && Array.isArray(parsed.sources)) {
              detectedSources = parsed.sources;
              if (activeSessionIdRef.current === targetSessionId) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMessageId ? { ...m, sources: detectedSources } : m
                  )
                );
              }
            }
          } catch {
            // Ignore partial chunk JSON errors
          }
        }
      }

      // Generate dynamic context-aware followups from manifest
      const suggestedFollowups: string[] = [];
      const lower = trimmedPrompt.toLowerCase();
      const topFeatured = manifest.projects.find((p) => p.featured) || manifest.projects[0];
      const topProjectLabel = topFeatured
        ? topFeatured.title.split(/\s+[—–]\s+/)[0].trim()
        : '';

      if (lower.includes('project') || lower.includes('build')) {
        suggestedFollowups.push('Open Projects Section');
        if (topProjectLabel) suggestedFollowups.push(`Tell me about ${topProjectLabel}`);
      } else if (lower.includes('who') || lower.includes('about')) {
        suggestedFollowups.push('What projects has he built?', 'What is his education?');
      } else if (lower.includes('skill') || lower.includes('technolog')) {
        if (topProjectLabel) suggestedFollowups.push(`Tell me about ${topProjectLabel}`);
        suggestedFollowups.push('Tell me about his work experience');
      } else {
        suggestedFollowups.push('What projects has he built?', 'What technologies does he use?');
      }

      // Guarantee non-blank text when a tool call executed without text
      const finalContent =
        accumulatedText.trim().length > 0
          ? accumulatedText
          : detectedToolCalls.length > 0
          ? buildToolFallbackSummary(detectedToolCalls, manifest)
          : accumulatedText;

      const finalAssistantMsg: MessageItem = {
        id: assistantMessageId,
        role: 'assistant',
        content: finalContent,
        createdAt: new Date().toISOString(),
        isStreaming: false,
        toolCall: detectedToolCalls[0],
        toolCalls: detectedToolCalls.length > 0 ? [...detectedToolCalls] : undefined,
        sources: detectedSources.length > 0 ? detectedSources : undefined,
        suggestedFollowups,
      };

      if (activeSessionIdRef.current === targetSessionId) {
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantMessageId ? finalAssistantMsg : m))
        );
      }

      await persistSessionSnapshot(
        targetSessionId,
        targetTitle,
        targetCreatedAt,
        [...currentMessages, finalAssistantMsg]
      );
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        const stoppedContent = accumulatedText
          ? accumulatedText + ' *(Response stopped)*'
          : detectedToolCalls.length > 0
          ? buildToolFallbackSummary(detectedToolCalls)
          : '*(Response stopped)*';

        const stoppedMsg: MessageItem = {
          id: assistantMessageId,
          role: 'assistant',
          content: stoppedContent,
          createdAt: new Date().toISOString(),
          isStreaming: false,
          toolCall: detectedToolCalls[0],
          toolCalls: detectedToolCalls.length > 0 ? [...detectedToolCalls] : undefined,
          sources: detectedSources.length > 0 ? detectedSources : undefined,
        };

        if (activeSessionIdRef.current === targetSessionId) {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMessageId ? stoppedMsg : m))
          );
        }

        await persistSessionSnapshot(
          targetSessionId,
          targetTitle,
          targetCreatedAt,
          [...currentMessages, stoppedMsg]
        );
      } else {
        if (activeSessionIdRef.current === targetSessionId) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMessageId
                ? {
                    ...m,
                    content:
                      'The portfolio assistant is temporarily experiencing high demand or configuring services. Please click retry or ask another question.',
                    isStreaming: false,
                    isError: true,
                  }
                : m
            )
          );
        }
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const handleRetry = () => {
    if (lastUserMessage) {
      setMessages((prev) => prev.slice(0, -1));
      handleSendMessage(lastUserMessage);
    }
  };

  const desktopShiftClass = sidebarOpen ? 'lg:pl-72' : 'lg:pl-0';

  return (
    <div className={`relative transition-[padding] duration-300 ease-out ${desktopShiftClass} ${className}`}>
      {/* Collapsible Left Session Sidebar */}
      <ChatSidebar
        isOpen={sidebarOpen}
        onClose={() => onSetSidebarOpen?.(false)}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onNewChat={handleNewChat}
        onSelectSession={handleSelectSession}
        onDeleteSession={handleDeleteSession}
        onClearAll={handleClearAllHistory}
      />

      {/* 1. MINIMAL ABOVE-THE-FOLD LANDING STATE */}
      {!hasMessages ? (
        <div className="w-full max-w-2xl mx-auto px-4 py-20 sm:py-28 flex flex-col items-center text-center">
          {/* Greeting Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-2/90 border border-border text-xs text-muted mb-8 shadow-sm">
            <span className="h-2 w-2 rounded-full bg-accent animate-pulse" />
            <span className="font-medium text-foreground">{ownerShort} AI</span>
            <span className="text-border">·</span>
            <span>Interactive Portfolio Assistant</span>
          </div>

          {/* Hero Greeting */}
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-foreground mb-3">
            Hi, I&apos;m {ownerShort} 👋
          </h1>
          <p className="text-base sm:text-lg text-muted mb-10 max-w-md mx-auto leading-relaxed">
            {manifest.owner.tagline || 'Ask anything about my projects, engineering background, skills, or portfolio.'}
          </p>

          {/* Central Chat Input */}
          <div className="w-full mb-8">
            <ChatInput
              onSendMessage={handleSendMessage}
              isStreaming={isStreaming}
              onStopStreaming={handleStopStreaming}
              placeholder={`Ask anything about ${ownerShort}...`}
              autoFocus
            />
          </div>

          {/* Suggested Prompts */}
          <div className="w-full max-w-xl flex flex-col items-center gap-2.5 mb-14">
            <span className="text-xs text-muted font-medium uppercase tracking-wider font-mono">
              Try asking
            </span>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {suggestedPrompts.map((prompt, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendMessage(prompt)}
                  className="px-3.5 py-2 rounded-xl bg-surface-2/80 hover:bg-surface-3 text-muted hover:text-foreground border border-border hover:border-border-hover transition-all text-xs font-medium active:scale-95 shadow-sm"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* Explore portfolio link */}
          <button
            onClick={onSwitchToExplore}
            className="inline-flex items-center gap-2 text-xs text-muted hover:text-foreground transition-colors group py-2 px-4 rounded-full hover:bg-surface-2 border border-transparent hover:border-border"
          >
            <span>Prefer browsing normally? Explore Portfolio</span>
            <ArrowDown className="h-3.5 w-3.5 group-hover:translate-y-0.5 transition-transform" />
          </button>
        </div>
      ) : (
        /* 2. ACTIVE CONVERSATION THREAD */
        <div className="w-full max-w-3xl mx-auto px-4 flex flex-col min-h-[calc(100vh-5rem)] pb-36">
          {/* Streamlined Chat Subheader */}
          <div className="flex items-center justify-between gap-3 py-3 mb-2 border-b border-white/[0.06]">
            <div className="flex items-center gap-2 text-xs text-muted min-w-0">
              <Sparkles className="h-3.5 w-3.5 text-accent-light flex-shrink-0" />
              <span className="font-medium text-foreground truncate">
                {activeSessionMeta?.title || `Conversation with ${ownerShort} AI`}
              </span>
              {restoredSessionId === activeSessionId && (
                <span className="hidden sm:inline-flex items-center gap-1 ml-1 px-2 py-0.5 rounded-md bg-surface-2/80 border border-white/[0.08] text-[10px] text-muted font-mono flex-shrink-0">
                  <History className="h-2.5 w-2.5 text-accent-light" />
                  Restored
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-shrink-0">
              <button
                type="button"
                onClick={handleNewChat}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-2/80 hover:bg-surface-3 border border-white/[0.08] text-xs font-medium text-foreground/90 hover:text-foreground transition-colors"
                title="Start a new chat"
              >
                <Plus className="h-3 w-3 text-accent-light" />
                <span>New Chat</span>
              </button>
              <button
                type="button"
                onClick={onSwitchToExplore}
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-transparent hover:bg-surface-2 border border-white/[0.07] text-xs text-muted hover:text-foreground transition-colors"
                title="Switch to manual portfolio exploration"
              >
                <Compass className="h-3 w-3" />
                <span>Explore</span>
              </button>
              {activeSessionId && (
                <button
                  type="button"
                  onClick={() => handleDeleteSession(activeSessionId)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-red-500/10 border border-transparent hover:border-red-500/25 text-xs text-muted hover:text-red-300 transition-colors"
                  title="Clear current chat"
                  aria-label="Clear current chat"
                >
                  <Trash2 className="h-3 w-3" />
                  <span className="hidden sm:inline">Clear</span>
                </button>
              )}
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-2 py-4">
            {messages.map((msg) => (
              <ChatMessage
                key={msg.id}
                message={msg}
                manifest={manifest}
                onNavigate={(url) => {
                  if (url.startsWith('#projects?id=')) {
                    const projId = url.split('=')[1];
                    onOpenProject?.(projId);
                  } else if (url === '#resume') {
                    window.open('/resume.pdf', '_blank', 'noopener,noreferrer');
                  } else if (url.startsWith('#')) {
                    onNavigateSection?.(url.slice(1));
                  }
                }}
                onSelectFollowup={(followup) => handleSendMessage(followup)}
                onRetry={handleRetry}
                onTriggerTool={handleToolCall}
              />
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Bottom Sticky Input */}
          <div
            className={`fixed bottom-0 left-0 right-0 z-20 px-4 py-4 bg-gradient-to-t from-[#090a0f] via-[#090a0f]/95 to-transparent backdrop-blur-md transition-[padding] duration-300 ease-out ${desktopShiftClass}`}
          >
            <div className="max-w-3xl mx-auto">
              <ChatInput
                onSendMessage={handleSendMessage}
                isStreaming={isStreaming}
                onStopStreaming={handleStopStreaming}
                placeholder="Ask a follow-up question..."
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
