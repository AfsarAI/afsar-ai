/**
 * Unit tests for src/lib/chat-storage.ts
 *
 * Covers:
 * - Pure serialization/deserialization (citations, toolCalls, fallback text, followups)
 * - Session title derivation and limit pruning (50 sessions / 200 msgs / byte cap)
 * - Multi-session CRUD (saveSession, listSessions, loadSession, deleteSession, clearAllSessions)
 * - Guest ID generation & localStorage fallback when IndexedDB is unavailable
 * - Legacy v1 -> v2 migration
 * - SSR safety when window is undefined
 */

import { describe, it, expect, afterEach } from 'vitest';
import {
  buildHistoryPayload,
  toStoredMessage,
  fromStoredMessage,
  deriveSessionTitle,
  pruneSessionsForLimits,
  createEmptySession,
  getGuestId,
  listSessions,
  loadSession,
  saveSession,
  deleteSession,
  clearAllSessions,
  getActiveSessionId,
  setActiveSessionId,
  getSessionMeta,
  MAX_MESSAGES,
  MAX_SESSIONS,
  ChatSession,
} from '@/lib/chat-storage';

// ─── Browser Mock Helpers ─────────────────────────────────────────────────────

function installBrowserMocks(options?: { withIndexedDB?: boolean }) {
  const lsMap = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (k: string) => lsMap.get(k) ?? null,
    setItem: (k: string, v: string) => {
      lsMap.set(k, v);
    },
    removeItem: (k: string) => {
      lsMap.delete(k);
    },
    clear: () => lsMap.clear(),
  };

  // Minimal in-memory IndexedDB mock implementing open / objectStore / index / getAll / put / delete
  const stores = new Map<string, Map<string, unknown>>();
  stores.set('chat_sessions', new Map());

  const makeRequest = <T,>(executor: () => T) => {
    const req: {
      result?: T;
      error?: Error | null;
      onsuccess: ((e: { target: unknown }) => void) | null;
      onerror: ((e: unknown) => void) | null;
    } = {
      onsuccess: null,
      onerror: null,
    };
    queueMicrotask(() => {
      try {
        req.result = executor();
        req.onsuccess?.({ target: req });
      } catch (err) {
        req.error = err as Error;
        req.onerror?.(err);
      }
    });
    return req;
  };

  const mockIndexedDB = {
    open: (_name: string, _version?: number) => {
      const openReq: {
        result?: unknown;
        error?: Error | null;
        onupgradeneeded: ((e: { target: unknown }) => void) | null;
        onsuccess: ((e: { target: unknown }) => void) | null;
        onerror: ((e: unknown) => void) | null;
      } = {
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
      };

      const db = {
        objectStoreNames: {
          contains: (name: string) => stores.has(name),
        },
        createObjectStore: (name: string) => {
          if (!stores.has(name)) stores.set(name, new Map());
          return {
            createIndex: () => ({}),
          };
        },
        transaction: (storeName: string) => {
          const storeMap = stores.get(storeName) ?? new Map<string, unknown>();
          const tx: {
            objectStore: (n: string) => unknown;
            oncomplete: (() => void) | null;
            onerror: ((e: unknown) => void) | null;
          } = {
            oncomplete: null,
            onerror: null,
            objectStore: () => ({
              get: (key: string) => makeRequest(() => storeMap.get(key)),
              put: (val: { sessionId?: string; guestId?: string }) =>
                makeRequest(() => {
                  const key = val.sessionId ?? val.guestId ?? '';
                  storeMap.set(key, val);
                  queueMicrotask(() => tx.oncomplete?.());
                  return key;
                }),
              delete: (key: string) =>
                makeRequest(() => {
                  storeMap.delete(key);
                  queueMicrotask(() => tx.oncomplete?.());
                  return undefined;
                }),
              index: () => ({
                getAll: (guestId: string) =>
                  makeRequest(() =>
                    Array.from(storeMap.values()).filter(
                      (v) => (v as { guestId?: string }).guestId === guestId
                    )
                  ),
              }),
            }),
          };
          return tx;
        },
        close: () => {},
      };

      queueMicrotask(() => {
        openReq.result = db;
        openReq.onupgradeneeded?.({ target: openReq });
        openReq.onsuccess?.({ target: openReq });
      });

      return openReq;
    },
  };

  (globalThis as unknown as Record<string, unknown>).window = globalThis;
  (globalThis as unknown as Record<string, unknown>).localStorage = mockLocalStorage;
  if (options?.withIndexedDB) {
    (globalThis as unknown as Record<string, unknown>).indexedDB = mockIndexedDB;
  } else {
    delete (globalThis as unknown as Record<string, unknown>).indexedDB;
  }

  return { lsMap, stores };
}

function uninstallBrowserMocks() {
  delete (globalThis as unknown as Record<string, unknown>).window;
  delete (globalThis as unknown as Record<string, unknown>).localStorage;
  delete (globalThis as unknown as Record<string, unknown>).indexedDB;
}

afterEach(() => {
  uninstallBrowserMocks();
});

// ─── Pure Serialization & Citation/Tool Persistence Tests ─────────────────────

describe('toStoredMessage & fromStoredMessage round-trip', () => {
  it('preserves grounded sources (citations) across serialization and restoration', () => {
    const sources = [
      {
        title: 'RedactVision Agent',
        section: 'Overview',
        url: '#projects?id=redactvision-agent',
      },
      {
        title: 'RedactVision Agent',
        section: 'Architecture & Solution',
        url: '#projects?id=redactvision-agent',
      },
    ];

    const stored = toStoredMessage({
      id: 'asst-1',
      role: 'assistant',
      content: 'RedactVision Agent prevents raw PII leakage.',
      sources,
      suggestedFollowups: ['What technologies does he use?'],
    });

    expect(stored.sources).toEqual(sources);
    expect(stored.suggestedFollowups).toEqual(['What technologies does he use?']);
    expect(stored.createdAt).toBeTruthy();

    const restored = fromStoredMessage(stored);
    expect(restored.sources).toEqual(sources);
    expect(restored.suggestedFollowups).toEqual(['What technologies does he use?']);
    expect(restored.content).toBe('RedactVision Agent prevents raw PII leakage.');
  });

  it('preserves full toolCall arguments & labels and prevents blank assistant messages', () => {
    const stored = toStoredMessage({
      id: 'asst-tool-1',
      role: 'assistant',
      content: '', // LLM returned only a tool call with empty text!
      toolCall: { name: 'openProject', arguments: { projectId: 'redactvision-agent' } },
    });

    expect(stored.toolCalls).toEqual([
      {
        name: 'openProject',
        arguments: { projectId: 'redactvision-agent' },
        label: 'Opened project: RedactVision Agent',
      },
    ]);
    expect(stored.content).toContain('RedactVision Agent');

    const restored = fromStoredMessage(stored);
    expect(restored.toolCalls?.[0].name).toBe('openProject');
    expect(restored.toolCalls?.[0].arguments).toEqual({ projectId: 'redactvision-agent' });
    expect(restored.toolCall).toEqual(restored.toolCalls?.[0]);
    expect(restored.content).toContain('RedactVision Agent');
  });

  it('reconstructs fallback summary if stored message had toolCalls and empty content', () => {
    const restored = fromStoredMessage({
      id: 'asst-legacy',
      role: 'assistant',
      content: '',
      createdAt: '2026-11-26T00:00:00.000Z',
      toolCalls: [
        {
          name: 'openSection',
          arguments: { section: 'projects' },
          label: 'Navigated to Projects section',
        },
      ],
    });

    expect(restored.content).toContain('Projects');
    expect(restored.toolCalls?.[0].name).toBe('openSection');
  });

  it('strips sources and toolCalls for error placeholder messages', () => {
    const stored = toStoredMessage({
      id: 'asst-err',
      role: 'assistant',
      content: 'Service unavailable',
      sources: [{ title: 'X', section: 'Y', url: '#x' }],
      toolCall: { name: 'openResume', arguments: {} },
      isError: true,
    });

    expect(stored.content).toBe('');
    expect(stored.sources).toBeUndefined();
    expect(stored.toolCalls).toBeUndefined();
  });
});

// ─── Title Derivation & Limit Pruning ─────────────────────────────────────────

describe('deriveSessionTitle', () => {
  it('derives clean title from first user message', () => {
    expect(
      deriveSessionTitle([
        { role: 'user', content: '  Tell me about **RedactVision** Agent  ' },
      ])
    ).toBe('Tell me about RedactVision Agent');
  });

  it('truncates long prompts cleanly at word boundary with ellipsis', () => {
    const longPrompt =
      'Can you explain the full architecture and privacy firewall of RedactVision Agent in detail?';
    const title = deriveSessionTitle([{ role: 'user', content: longPrompt }], 40);
    expect(title.length).toBeLessThanOrEqual(40);
    expect(title.endsWith('…')).toBe(true);
  });

  it('falls back to New Conversation when no user message exists', () => {
    expect(deriveSessionTitle([])).toBe('New Conversation');
  });
});

describe('pruneSessionsForLimits', () => {
  const makeSession = (id: string, updatedAt: string, msgCount = 2): ChatSession => ({
    sessionId: id,
    guestId: 'g-1',
    title: id,
    createdAt: updatedAt,
    updatedAt,
    messageCount: msgCount,
    messages: Array.from({ length: msgCount }, (_, i) => ({
      id: `${id}-m${i}`,
      role: i % 2 === 0 ? ('user' as const) : ('assistant' as const),
      content: `Message ${i}`,
      createdAt: updatedAt,
    })),
  });

  it('enforces maxSessions while preserving activeSessionId', () => {
    const sessions = [
      makeSession('s-oldest', '2026-01-01T00:00:00Z'),
      makeSession('s-mid', '2026-01-02T00:00:00Z'),
      makeSession('s-newest', '2026-01-03T00:00:00Z'),
    ];
    const pruned = pruneSessionsForLimits(sessions, 's-oldest', 2, 200, 1024 * 1024);
    expect(pruned.length).toBe(2);
    expect(pruned.some((s) => s.sessionId === 's-oldest')).toBe(true);
    expect(pruned.some((s) => s.sessionId === 's-newest')).toBe(true);
  });

  it('enforces maxMessagesPerSession limit', () => {
    const s = makeSession('s-big', '2026-01-01T00:00:00Z', 10);
    const pruned = pruneSessionsForLimits([s], 's-big', 50, 4, 1024 * 1024);
    expect(pruned[0].messages.length).toBe(4);
    expect(pruned[0].messageCount).toBe(4);
    expect(pruned[0].messages[0].id).toBe('s-big-m6');
  });

  it('uses generous default retention limits', () => {
    expect(MAX_SESSIONS).toBe(50);
    expect(MAX_MESSAGES).toBe(200);
  });
});

// ─── Build History Payload ────────────────────────────────────────────────────

describe('buildHistoryPayload', () => {
  it('synthesizes textual context when a historical assistant turn had only toolCalls', () => {
    const payload = buildHistoryPayload([
      { role: 'user', content: 'Open RedactVision Agent' },
      {
        role: 'assistant',
        content: '',
        toolCalls: [
          {
            name: 'openProject',
            arguments: { projectId: 'redactvision-agent' },
            label: 'Opened project: RedactVision Agent',
          },
        ],
      },
    ]);

    expect(payload.length).toBe(2);
    expect(payload[1].content).toContain('RedactVision Agent');
  });

  it('limits turns and total character budget', () => {
    const msgs = Array.from({ length: 15 }, (_, i) => ({
      role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
      content: `msg ${i}`,
    }));
    const result = buildHistoryPayload(msgs, 6);
    expect(result.length).toBe(6);
    expect(result[0].content).toBe('msg 9');
  });
});

// ─── Multi-Session IndexedDB & Fallback Integration Tests ─────────────────────

describe('Multi-session IndexedDB storage', () => {
  it('creates an anonymous guestId and persists sessions with sources and toolCalls', async () => {
    installBrowserMocks({ withIndexedDB: true });

    const guestId = getGuestId();
    expect(guestId).toBeTruthy();
    expect(getGuestId()).toBe(guestId);

    const sessionA = createEmptySession('Tell me about RedactVision Agent');
    sessionA.messages = [
      toStoredMessage({
        id: 'u-1',
        role: 'user',
        content: 'Tell me about RedactVision Agent',
      }),
      toStoredMessage({
        id: 'a-1',
        role: 'assistant',
        content: 'RedactVision Agent is built for ISRO.',
        sources: [
          {
            title: 'RedactVision Agent',
            section: 'Overview',
            url: '#projects?id=redactvision-agent',
          },
        ],
        toolCall: {
          name: 'openProject',
          arguments: { projectId: 'redactvision-agent' },
        },
      }),
    ];

    await saveSession(sessionA);
    expect(getActiveSessionId()).toBe(sessionA.sessionId);

    const list = await listSessions();
    expect(list.length).toBe(1);
    expect(list[0].title).toBe('Tell me about RedactVision Agent');

    const loaded = await loadSession(sessionA.sessionId);
    expect(loaded).not.toBeNull();
    expect(loaded!.messages[1].sources?.[0].title).toBe('RedactVision Agent');
    expect(loaded!.messages[1].toolCalls?.[0].label).toBe('Opened project: RedactVision Agent');
  });

  it('supports switching, deleting individual sessions, and clearing all history', async () => {
    installBrowserMocks({ withIndexedDB: true });

    const s1 = createEmptySession('First chat');
    s1.messages = [toStoredMessage({ id: 'u1', role: 'user', content: 'First chat' })];
    await saveSession(s1);

    const s2 = createEmptySession('Second chat');
    s2.messages = [toStoredMessage({ id: 'u2', role: 'user', content: 'Second chat' })];
    await saveSession(s2);

    let list = await listSessions();
    expect(list.length).toBe(2);

    // Delete s2 (active)
    list = await deleteSession(s2.sessionId);
    expect(list.length).toBe(1);
    expect(list[0].sessionId).toBe(s1.sessionId);
    expect(getActiveSessionId()).toBeNull();

    // Re-activate s1, then clear all
    setActiveSessionId(s1.sessionId);
    expect(getActiveSessionId()).toBe(s1.sessionId);
    await clearAllSessions();
    expect(await listSessions()).toEqual([]);
    expect(getSessionMeta()).toBeNull();
  });

  it('gracefully falls back to localStorage when IndexedDB is unavailable', async () => {
    installBrowserMocks({ withIndexedDB: false });

    const s = createEmptySession('Fallback session');
    s.messages = [
      toStoredMessage({ id: 'u1', role: 'user', content: 'Fallback session' }),
      toStoredMessage({
        id: 'a1',
        role: 'assistant',
        content: 'B'.repeat(3500),
        sources: [{ title: 'Stroke2D', section: 'Overview', url: '#projects?id=stroke2d' }],
      }),
    ];

    await saveSession(s);
    const list = await listSessions();
    expect(list.length).toBe(1);

    const loaded = await loadSession(s.sessionId);
    expect(loaded).not.toBeNull();
    expect(loaded!.messages[1].truncated).toBe(true);
    expect(loaded!.messages[1].sources?.[0].title).toBe('Stroke2D');
  });

  it('migrates legacy v1 single-session localStorage data cleanly', async () => {
    const { lsMap } = installBrowserMocks({ withIndexedDB: true });
    const guestId = getGuestId();
    lsMap.set(
      `afsar_ai_msgs_${guestId}`,
      JSON.stringify([
        {
          id: 'legacy-u1',
          role: 'user',
          content: 'Who is Afsar?',
          savedAt: '2026-10-01T10:00:00.000Z',
        },
        {
          id: 'legacy-a1',
          role: 'assistant',
          content: 'Mohd Afsar studies at IIT Madras.',
          savedAt: '2026-10-01T10:00:02.000Z',
        },
      ])
    );

    const list = await listSessions();
    expect(list.length).toBe(1);
    expect(list[0].title).toBe('Who is Afsar?');
    expect(lsMap.has(`afsar_ai_msgs_${guestId}`)).toBe(false);
  });
});

// ─── SSR Safety Tests ─────────────────────────────────────────────────────────

describe('SSR safety (window undefined)', () => {
  it('handles all storage calls safely when window is undefined', async () => {
    uninstallBrowserMocks();
    expect(typeof getGuestId()).toBe('string');
    expect(await listSessions()).toEqual([]);
    expect(await loadSession('x')).toBeNull();
    expect(getActiveSessionId()).toBeNull();
    expect(getSessionMeta()).toBeNull();
    await expect(clearAllSessions()).resolves.toBeUndefined();
  });
});
