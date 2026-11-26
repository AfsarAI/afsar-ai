'use client';

import * as React from 'react';
import { Plus, MessageSquare, Trash2, ShieldCheck } from 'lucide-react';
import { SessionSummary } from '@/lib/chat-storage';

interface ChatSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  sessions: SessionSummary[];
  activeSessionId: string | null;
  onNewChat: () => void;
  onSelectSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onClearAll: () => void;
}

function formatRelativeTime(isoString: string): string {
  const ts = new Date(isoString).getTime();
  if (Number.isNaN(ts)) return '';
  const diffMs = Date.now() - ts;
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function ChatSidebar({
  isOpen,
  onClose,
  sessions,
  activeSessionId,
  onNewChat,
  onSelectSession,
  onDeleteSession,
  onClearAll,
}: ChatSidebarProps) {
  const [confirmClearAll, setConfirmClearAll] = React.useState(false);

  // Close drawer on Escape for mobile/keyboard accessibility
  React.useEffect(() => {
    if (!isOpen) {
      setConfirmClearAll(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && window.innerWidth < 1024) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  return (
    <>
      {/* Mobile Backdrop */}
      <div
        className={`fixed inset-0 z-40 bg-black/65 backdrop-blur-sm lg:hidden transition-opacity duration-300 ease-out ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sidebar Panel: Full-height dark/glassmorphic obsidian surface (#090a0f) */}
      <aside
        aria-label="Chat history sidebar"
        aria-hidden={!isOpen}
        className={`fixed inset-y-0 left-0 z-50 w-72 lg:z-40 flex flex-col bg-[#090a0f]/95 backdrop-blur-xl border-r border-white/[0.08] shadow-2xl shadow-black/70 transition-[transform,opacity,visibility] duration-300 ease-out ${
          isOpen
            ? 'translate-x-0 opacity-100 visible pointer-events-auto'
            : '-translate-x-full opacity-0 invisible pointer-events-none'
        }`}
      >
        {/* Top Row: Leaves exact fixed slot (top-[23px] left-4) for the sidebar toggle */}
        <div className="h-[78px] pt-3.5 pb-2.5 pl-[4rem] pr-3.5 border-b border-white/[0.06] flex items-center">
          <button
            type="button"
            tabIndex={isOpen ? 0 : -1}
            onClick={onNewChat}
            className="w-full h-9 flex items-center justify-center gap-2 px-3.5 rounded-xl bg-foreground text-background hover:bg-white text-xs font-semibold transition-all active:scale-[0.98] shadow-sm"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            <span>New Chat</span>
          </button>
        </div>

        {/* Middle Section: Recent Chats List */}
        <div className="flex-1 overflow-y-auto px-2.5 py-3.5 space-y-1">
          <div className="px-2.5 pb-2">
            <span className="text-[11px] font-mono font-medium uppercase tracking-wider text-muted/75">
              Recent Chats
            </span>
          </div>

          {sessions.length === 0 ? (
            <div className="px-3 py-10 text-center space-y-2">
              <MessageSquare className="h-5 w-5 mx-auto text-muted/35" />
              <p className="text-xs text-muted/80 leading-relaxed">
                No saved conversations yet. Ask a question to begin.
              </p>
            </div>
          ) : (
            sessions.map((session) => {
              const isActive = session.sessionId === activeSessionId;
              return (
                <div
                  key={session.sessionId}
                  className={`group relative flex items-center gap-1.5 rounded-xl px-2.5 py-2 transition-colors border ${
                    isActive
                      ? 'bg-surface-2/95 border-white/[0.1] text-foreground shadow-sm'
                      : 'border-transparent hover:bg-surface-2/55 text-muted hover:text-foreground'
                  }`}
                >
                  <button
                    type="button"
                    tabIndex={isOpen ? 0 : -1}
                    onClick={() => onSelectSession(session.sessionId)}
                    className="flex-1 min-w-0 text-left flex items-start gap-2.5 focus:outline-none"
                  >
                    <MessageSquare
                      className={`h-3.5 w-3.5 mt-0.5 flex-shrink-0 transition-colors ${
                        isActive ? 'text-accent-light' : 'text-muted/60 group-hover:text-muted'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium truncate leading-snug">
                        {session.title || 'New Conversation'}
                      </p>
                      <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-muted/65 font-mono">
                        <span>{formatRelativeTime(session.updatedAt)}</span>
                        <span>·</span>
                        <span>
                          {session.messageCount} {session.messageCount === 1 ? 'msg' : 'msgs'}
                        </span>
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    tabIndex={isOpen ? 0 : -1}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSession(session.sessionId);
                    }}
                    className="opacity-70 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100 p-1.5 rounded-lg text-muted/75 hover:text-red-400 hover:bg-surface-3/80 transition-all flex-shrink-0"
                    title="Delete chat"
                    aria-label={`Delete chat: ${session.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Bottom Section: Local Privacy Note & Restrained Clear History */}
        <div className="p-3 border-t border-white/[0.06] space-y-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-muted/75 px-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-light/85 flex-shrink-0" />
            <span className="truncate">Saved locally in this browser</span>
          </div>

          {sessions.length > 0 && (
            <div>
              {!confirmClearAll ? (
                <button
                  type="button"
                  tabIndex={isOpen ? 0 : -1}
                  onClick={() => setConfirmClearAll(true)}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-transparent hover:bg-red-500/10 border border-white/[0.08] hover:border-red-500/30 text-xs text-muted hover:text-red-300 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear History</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    tabIndex={isOpen ? 0 : -1}
                    onClick={() => {
                      setConfirmClearAll(false);
                      onClearAll();
                    }}
                    className="flex-1 px-2.5 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-xs font-medium text-red-200 transition-colors"
                  >
                    Confirm Clear
                  </button>
                  <button
                    type="button"
                    tabIndex={isOpen ? 0 : -1}
                    onClick={() => setConfirmClearAll(false)}
                    className="px-2.5 py-2 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-xs text-muted hover:text-foreground transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
