/**
 * chat-storage.ts
 *
 * Multi-session hybrid localStorage + IndexedDB persistence for anonymous guest
 * conversations with full serialization of grounded citations (`sources`),
 * executed tool actions (`toolCalls`), timestamps, and follow-up chips.
 *
 * Architecture:
 * - localStorage:
 *   - `afsar_ai_guest_id`: anonymous per-browser UUID (zero login/auth).
 *   - `afsar_ai_session_meta`: lightweight metadata (`guestId`, `activeSessionId`,
 *     `sessionCount`, `lastUpdatedAt`, `sessions` summary index).
 *   - `afsar_ai_sessions_<guestId>`: fallback storage when IndexedDB is unavailable.
 * - IndexedDB (`AfsarAIChatDB`, v2):
 *   - `chat_sessions` store (keyPath: `sessionId`, index `by_guestId`) holding
 *     full `ChatSession` records with generous capacity.
 *   - Seamless migration from v1 (`chat_messages` store & `afsar_ai_msgs_<guestId>`).
 *
 * Limits & Pruning:
 * - Up to 50 sessions per guest (`MAX_SESSIONS`).
 * - Up to 200 messages per session (`MAX_MESSAGES_PER_SESSION`).
 * - ~15 MB serialized byte budget per guest (`MAX_STORAGE_BYTES`).
 *
 * SSR-safe: every browser storage call is guarded by `typeof window !== 'undefined'`.
 */

import {
  getToolCallMetadata,
  buildToolFallbackSummary,
  ToolCallPayload,
  ToolCallMetadata,
} from './agent/tool-metadata';

// ─── Constants ────────────────────────────────────────────────────────────────

const LS_GUEST_ID_KEY = 'afsar_ai_guest_id';
const LS_SESSION_META_KEY = 'afsar_ai_session_meta';
const LS_SIDEBAR_PREF_KEY = 'afsar_ai_sidebar_open';
const LS_LEGACY_MSGS_KEY = (guestId: string) => `afsar_ai_msgs_${guestId}`;
const LS_FALLBACK_SESSIONS_KEY = (guestId: string) => `afsar_ai_sessions_${guestId}`;

const IDB_DB_NAME = 'AfsarAIChatDB';
const IDB_LEGACY_STORE_NAME = 'chat_messages';
const IDB_SESSIONS_STORE_NAME = 'chat_sessions';
const IDB_VERSION = 2;

export const MAX_SESSIONS = 50;
export const MAX_MESSAGES_PER_SESSION = 200;
/** Backward-compatible alias */
export const MAX_MESSAGES = MAX_MESSAGES_PER_SESSION;
/** ~15 MB per guest store before oldest sessions are pruned */
export const MAX_STORAGE_BYTES = 15 * 1024 * 1024;

const LS_FALLBACK_MSG_MAX_CHARS = 2000;

// ─── Types ────────────────────────────────────────────────────────────────────

export interface StoredSourceCitation {
  title: string;
  section: string;
  url: string;
}

export interface StoredToolCall {
  name: string;
  arguments: Record<string, unknown>;
  label: string;
}

export interface StoredMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  /** Kept for backward compatibility with v1 records */
  savedAt?: string;
  sources?: StoredSourceCitation[];
  toolCalls?: StoredToolCall[];
  /** Legacy v1 field */
  toolCallName?: string;
  suggestedFollowups?: string[];
  truncated?: boolean;
}

export interface ChatSession {
  sessionId: string;
  guestId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  messages: StoredMessage[];
}

export interface SessionSummary {
  sessionId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  preview?: string;
}

export interface GuestSessionMeta {
  guestId: string;
  activeSessionId: string | null;
  sessionCount: number;
  /** Message count of active session (kept for backward compatibility) */
  messageCount: number;
  lastUpdatedAt: string;
  sessions?: SessionSummary[];
}

export interface UIMessageLike {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt?: string;
  toolCall?: ToolCallPayload;
  toolCalls?: ToolCallMetadata[];
  sources?: StoredSourceCitation[];
  isError?: boolean;
  suggestedFollowups?: string[];
}

// ─── ID Generators ────────────────────────────────────────────────────────────

function generateUuid(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
}

/**
 * Returns the persistent anonymous guest ID for this browser.
 * Creates and stores one on first call. SSR-safe.
 */
export function getGuestId(): string {
  if (typeof window === 'undefined') return 'ssr-stub';

  try {
    const existing = localStorage.getItem(LS_GUEST_ID_KEY);
    if (existing) return existing;

    const newId = generateUuid('guest');
    localStorage.setItem(LS_GUEST_ID_KEY, newId);
    return newId;
  } catch {
    return generateUuid('guest');
  }
}

// ─── Title & Summary Helpers ──────────────────────────────────────────────────

/**
 * Derives a clean, concise session title from the first user message.
 */
export function deriveSessionTitle(
  messages: Array<{ role: string; content: string }>,
  maxLength = 48
): string {
  const firstUser = messages.find((m) => m.role === 'user' && m.content.trim().length > 0);
  if (!firstUser) return 'New Conversation';

  const cleaned = firstUser.content
    .replace(/[#>*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length <= maxLength) return cleaned;

  const sliced = cleaned.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > 20 ? sliced.slice(0, lastSpace) : sliced).trimEnd() + '…';
}

export function toSessionSummary(session: ChatSession): SessionSummary {
  const lastMsg = session.messages[session.messages.length - 1];
  const preview = lastMsg?.content
    ? lastMsg.content.replace(/[#>*_`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 72)
    : undefined;

  return {
    sessionId: session.sessionId,
    title: session.title,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    messageCount: session.messageCount,
    preview,
  };
}

export function createEmptySession(firstUserMessage?: string): ChatSession {
  const now = new Date().toISOString();
  const guestId = getGuestId();
  const title = firstUserMessage
    ? deriveSessionTitle([{ role: 'user', content: firstUserMessage }])
    : 'New Conversation';

  return {
    sessionId: generateUuid('sess'),
    guestId,
    title,
    createdAt: now,
    updatedAt: now,
    messageCount: 0,
    messages: [],
  };
}

// ─── Serialization / Deserialization Helpers ──────────────────────────────────

function normalizeSources(sources?: StoredSourceCitation[]): StoredSourceCitation[] | undefined {
  if (!Array.isArray(sources) || sources.length === 0) return undefined;
  const cleaned = sources
    .filter(
      (s): s is StoredSourceCitation =>
        Boolean(s) &&
        typeof s.title === 'string' &&
        typeof s.section === 'string' &&
        typeof s.url === 'string'
    )
    .map((s) => ({
      title: s.title,
      section: s.section,
      url: s.url,
    }));
  return cleaned.length > 0 ? cleaned : undefined;
}

function normalizeToolCalls(
  toolCalls?: ToolCallPayload[],
  singleToolCall?: ToolCallPayload,
  legacyToolCallName?: string
): StoredToolCall[] | undefined {
  const rawList: ToolCallPayload[] = [];

  if (Array.isArray(toolCalls) && toolCalls.length > 0) {
    rawList.push(...toolCalls);
  } else if (singleToolCall && singleToolCall.name) {
    rawList.push(singleToolCall);
  } else if (legacyToolCallName) {
    rawList.push({ name: legacyToolCallName, arguments: {} });
  }

  if (rawList.length === 0) return undefined;

  const deduped: StoredToolCall[] = [];
  for (const tc of rawList) {
    if (!tc || typeof tc.name !== 'string' || !tc.name) continue;
    const args =
      tc.arguments && typeof tc.arguments === 'object' ? tc.arguments : {};
    const meta = getToolCallMetadata({ name: tc.name, arguments: args });
    const sig = `${tc.name}:${JSON.stringify(args)}`;
    if (!deduped.some((d) => `${d.name}:${JSON.stringify(d.arguments)}` === sig)) {
      deduped.push({
        name: tc.name,
        arguments: args,
        label: meta.label,
      });
    }
  }

  return deduped.length > 0 ? deduped : undefined;
}

/**
 * Convert a UI message into a fully serialized StoredMessage
 * (preserving sources, toolCalls with arguments & labels, timestamps, followups).
 */
export function toStoredMessage(msg: UIMessageLike): StoredMessage {
  const timestamp = msg.createdAt || new Date().toISOString();
  const sources = msg.isError ? undefined : normalizeSources(msg.sources);
  const toolCalls = msg.isError
    ? undefined
    : normalizeToolCalls(msg.toolCalls, msg.toolCall);

  const rawContent = msg.isError ? '' : msg.content;
  const content =
    !rawContent.trim() && toolCalls && toolCalls.length > 0
      ? buildToolFallbackSummary(toolCalls)
      : rawContent;

  const followups =
    !msg.isError && Array.isArray(msg.suggestedFollowups) && msg.suggestedFollowups.length > 0
      ? msg.suggestedFollowups.filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
      : undefined;

  return {
    id: msg.id,
    role: msg.role,
    content,
    createdAt: timestamp,
    savedAt: timestamp,
    sources,
    toolCalls,
    toolCallName: toolCalls?.[0]?.name,
    suggestedFollowups: followups,
  };
}

/**
 * Restore a StoredMessage back into a UI MessageItem, reconstructing
 * citations, rich toolCall metadata, and fallback text if needed.
 */
export function fromStoredMessage(stored: StoredMessage): UIMessageLike {
  const sources = normalizeSources(stored.sources);
  const storedCalls = normalizeToolCalls(
    stored.toolCalls,
    undefined,
    stored.toolCallName
  );
  const toolCalls: ToolCallMetadata[] | undefined = storedCalls?.map((tc) =>
    getToolCallMetadata({ name: tc.name, arguments: tc.arguments })
  );

  const content =
    !stored.content?.trim() && toolCalls && toolCalls.length > 0
      ? buildToolFallbackSummary(toolCalls)
      : stored.content || '';

  return {
    id: stored.id,
    role: stored.role,
    content,
    createdAt: stored.createdAt || stored.savedAt,
    sources,
    toolCalls,
    toolCall: toolCalls?.[0],
    suggestedFollowups: stored.suggestedFollowups,
  };
}

// ─── Session Metadata (localStorage) ──────────────────────────────────────────

function readMeta(): GuestSessionMeta | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LS_SESSION_META_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as GuestSessionMeta;
  } catch {
    return null;
  }
}

function writeMeta(meta: GuestSessionMeta): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LS_SESSION_META_KEY, JSON.stringify(meta));
  } catch {
    /* non-critical */
  }
}

function clearMeta(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(LS_SESSION_META_KEY);
  } catch {
    /* ignore */
  }
}

export function getActiveSessionId(): string | null {
  return readMeta()?.activeSessionId ?? null;
}

export function setActiveSessionId(sessionId: string | null): void {
  if (typeof window === 'undefined') return;
  const guestId = getGuestId();
  const existing = readMeta();
  writeMeta({
    guestId,
    activeSessionId: sessionId,
    sessionCount: existing?.sessionCount ?? 0,
    messageCount: existing?.messageCount ?? 0,
    lastUpdatedAt: new Date().toISOString(),
    sessions: existing?.sessions,
  });
}

export function getSidebarPreference(): boolean | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = localStorage.getItem(LS_SIDEBAR_PREF_KEY);
    if (val === 'true') return true;
    if (val === 'false') return false;
    return null;
  } catch {
    return null;
  }
}

export function setSidebarPreference(open: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LS_SIDEBAR_PREF_KEY, open ? 'true' : 'false');
  } catch {
    /* ignore */
  }
}

/**
 * Returns lightweight session metadata without opening IndexedDB.
 */
export function getSessionMeta(): GuestSessionMeta | null {
  return readMeta();
}

// ─── Retention & Capacity Pruning ─────────────────────────────────────────────

/**
 * Enforces per-session message cap (200), per-guest session cap (50), and
 * overall byte cap (~15 MB), pruning oldest non-active sessions first.
 */
export function pruneSessionsForLimits(
  sessions: ChatSession[],
  activeSessionId?: string | null,
  maxSessions = MAX_SESSIONS,
  maxMessagesPerSession = MAX_MESSAGES_PER_SESSION,
  maxBytes = MAX_STORAGE_BYTES
): ChatSession[] {
  // 1. Trim per-session message counts and normalize metadata
  let normalized = sessions.map((s) => {
    const trimmedMsgs =
      s.messages.length > maxMessagesPerSession
        ? s.messages.slice(-maxMessagesPerSession)
        : s.messages;
    return {
      ...s,
      messages: trimmedMsgs,
      messageCount: trimmedMsgs.length,
    };
  });

  // 2. Sort descending by updatedAt (newest first)
  normalized.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  // 3. Enforce maxSessions (keep activeSessionId if present)
  if (normalized.length > maxSessions) {
    const active = activeSessionId
      ? normalized.find((s) => s.sessionId === activeSessionId)
      : undefined;
    const kept = normalized.slice(0, maxSessions);
    if (active && !kept.some((s) => s.sessionId === active.sessionId)) {
      kept[kept.length - 1] = active;
      kept.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    normalized = kept;
  }

  // 4. Enforce approximate total byte budget (~15 MB)
  const estimateSize = (list: ChatSession[]) => {
    try {
      return JSON.stringify(list).length * 2;
    } catch {
      return 0;
    }
  };

  while (normalized.length > 1 && estimateSize(normalized) > maxBytes) {
    // Drop oldest session that is NOT activeSessionId
    let dropIndex = normalized.length - 1;
    if (
      activeSessionId &&
      normalized[dropIndex].sessionId === activeSessionId
    ) {
      dropIndex = normalized.length - 2;
    }
    normalized.splice(dropIndex, 1);
  }

  // If a single session alone exceeds maxBytes, prune oldest messages inside it
  if (normalized.length === 1 && estimateSize(normalized) > maxBytes) {
    const only = { ...normalized[0], messages: [...normalized[0].messages] };
    while (only.messages.length > 2 && estimateSize([only]) > maxBytes) {
      only.messages.shift();
    }
    only.messageCount = only.messages.length;
    normalized = [only];
  }

  return normalized;
}

// ─── IndexedDB Helpers ────────────────────────────────────────────────────────

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_DB_NAME, IDB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(IDB_SESSIONS_STORE_NAME)) {
        const store = db.createObjectStore(IDB_SESSIONS_STORE_NAME, {
          keyPath: 'sessionId',
        });
        store.createIndex('by_guestId', 'guestId', { unique: false });
      }
      // Keep legacy store if present so post-open migration can read and clean it up
    };

    request.onsuccess = (event) => resolve((event.target as IDBOpenDBRequest).result);
    request.onerror = () => reject(request.error);
  });
}

async function idbGetGuestSessions(guestId: string): Promise<ChatSession[]> {
  const db = await openDB();
  try {
    return await new Promise<ChatSession[]>((resolve, reject) => {
      const tx = db.transaction(IDB_SESSIONS_STORE_NAME, 'readonly');
      const store = tx.objectStore(IDB_SESSIONS_STORE_NAME);
      const index = store.index('by_guestId');
      const req = index.getAll(guestId);
      req.onsuccess = () => {
        const rows = (req.result as ChatSession[] | undefined) ?? [];
        rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

async function idbGetSession(sessionId: string): Promise<ChatSession | null> {
  const db = await openDB();
  try {
    return await new Promise<ChatSession | null>((resolve, reject) => {
      const tx = db.transaction(IDB_SESSIONS_STORE_NAME, 'readonly');
      const store = tx.objectStore(IDB_SESSIONS_STORE_NAME);
      const req = store.get(sessionId);
      req.onsuccess = () => resolve((req.result as ChatSession | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

async function idbReplaceGuestSessions(
  guestId: string,
  sessions: ChatSession[]
): Promise<void> {
  const existing = await idbGetGuestSessions(guestId);
  const keepIds = new Set(sessions.map((s) => s.sessionId));
  const toDelete = existing.filter((s) => !keepIds.has(s.sessionId));

  const db = await openDB();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_SESSIONS_STORE_NAME, 'readwrite');
      const store = tx.objectStore(IDB_SESSIONS_STORE_NAME);
      for (const stale of toDelete) {
        store.delete(stale.sessionId);
      }
      for (const s of sessions) {
        store.put(s);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

async function idbDeleteSession(sessionId: string): Promise<void> {
  const db = await openDB();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_SESSIONS_STORE_NAME, 'readwrite');
      const store = tx.objectStore(IDB_SESSIONS_STORE_NAME);
      const req = store.delete(sessionId);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

async function idbClearGuestSessions(guestId: string): Promise<void> {
  const existing = await idbGetGuestSessions(guestId);
  const db = await openDB();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_SESSIONS_STORE_NAME, 'readwrite');
      const store = tx.objectStore(IDB_SESSIONS_STORE_NAME);
      for (const s of existing) {
        store.delete(s.sessionId);
      }
      if (db.objectStoreNames.contains(IDB_LEGACY_STORE_NAME)) {
        // Not in this tx unless opened with both; handled in migration cleanup
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/**
 * Migrates any v1 single-session data (`chat_messages` IDB store or
 * `afsar_ai_msgs_<guestId>` localStorage) into a v2 `ChatSession`.
 */
async function migrateLegacyV1Data(guestId: string): Promise<ChatSession[]> {
  let legacyMessages: StoredMessage[] = [];

  if (typeof indexedDB !== 'undefined') {
    try {
      const db = await openDB();
      try {
        if (db.objectStoreNames.contains(IDB_LEGACY_STORE_NAME)) {
          legacyMessages = await new Promise<StoredMessage[]>((resolve) => {
            const tx = db.transaction(IDB_LEGACY_STORE_NAME, 'readwrite');
            const store = tx.objectStore(IDB_LEGACY_STORE_NAME);
            const req = store.get(guestId);
            req.onsuccess = () => {
              const rec = req.result as { guestId: string; messages: StoredMessage[] } | undefined;
              const msgs = rec?.messages ?? [];
              if (msgs.length > 0) {
                store.delete(guestId);
              }
              resolve(msgs);
            };
            req.onerror = () => resolve([]);
          });
        }
      } finally {
        db.close();
      }
    } catch {
      /* ignore migration failure */
    }
  }

  if (legacyMessages.length === 0) {
    try {
      const raw = localStorage.getItem(LS_LEGACY_MSGS_KEY(guestId));
      if (raw) {
        legacyMessages = JSON.parse(raw) as StoredMessage[];
        localStorage.removeItem(LS_LEGACY_MSGS_KEY(guestId));
      }
    } catch {
      /* ignore */
    }
  }

  if (legacyMessages.length === 0) return [];

  const normalizedMsgs: StoredMessage[] = legacyMessages.map((m) => ({
    ...m,
    createdAt: m.createdAt || m.savedAt || new Date().toISOString(),
  }));

  const now = new Date().toISOString();
  const migratedSession: ChatSession = {
    sessionId: generateUuid('sess'),
    guestId,
    title: deriveSessionTitle(normalizedMsgs),
    createdAt: normalizedMsgs[0]?.createdAt || now,
    updatedAt: normalizedMsgs[normalizedMsgs.length - 1]?.createdAt || now,
    messageCount: normalizedMsgs.length,
    messages: normalizedMsgs,
  };

  return [migratedSession];
}

// ─── localStorage Fallback Helpers ────────────────────────────────────────────

function lsFallbackGetSessions(guestId: string): ChatSession[] {
  try {
    const raw = localStorage.getItem(LS_FALLBACK_SESSIONS_KEY(guestId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatSession[];
    return Array.isArray(parsed)
      ? parsed.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      : [];
  } catch {
    return [];
  }
}

function truncateSessionForLocalStorage(session: ChatSession): ChatSession {
  return {
    ...session,
    messages: session.messages.map((m) => ({
      ...m,
      content:
        m.content.length > LS_FALLBACK_MSG_MAX_CHARS
          ? m.content.slice(0, LS_FALLBACK_MSG_MAX_CHARS) + '…'
          : m.content,
      truncated: m.content.length > LS_FALLBACK_MSG_MAX_CHARS || m.truncated || undefined,
    })),
  };
}

function lsFallbackPutSessions(guestId: string, sessions: ChatSession[]): void {
  const safe = sessions.map(truncateSessionForLocalStorage);
  try {
    localStorage.setItem(LS_FALLBACK_SESSIONS_KEY(guestId), JSON.stringify(safe));
  } catch {
    // QuotaExceededError — progressively drop oldest sessions and retry
    const reduced = [...safe];
    while (reduced.length > 1) {
      reduced.pop();
      try {
        localStorage.setItem(LS_FALLBACK_SESSIONS_KEY(guestId), JSON.stringify(reduced));
        return;
      } catch {
        /* keep trimming */
      }
    }
    if (reduced.length === 1) {
      const only = reduced[0];
      const half = {
        ...only,
        messages: only.messages.slice(Math.floor(only.messages.length / 2)),
      };
      half.messageCount = half.messages.length;
      try {
        localStorage.setItem(LS_FALLBACK_SESSIONS_KEY(guestId), JSON.stringify([half]));
      } catch {
        /* give up gracefully */
      }
    }
  }
}

function lsFallbackClearSessions(guestId: string): void {
  try {
    localStorage.removeItem(LS_FALLBACK_SESSIONS_KEY(guestId));
    localStorage.removeItem(LS_LEGACY_MSGS_KEY(guestId));
  } catch {
    /* ignore */
  }
}

function syncMetaWithSessions(
  guestId: string,
  sessions: ChatSession[],
  activeSessionId: string | null
): void {
  const active = activeSessionId
    ? sessions.find((s) => s.sessionId === activeSessionId)
    : undefined;
  writeMeta({
    guestId,
    activeSessionId,
    sessionCount: sessions.length,
    messageCount: active?.messageCount ?? 0,
    lastUpdatedAt: new Date().toISOString(),
    sessions: sessions.map(toSessionSummary),
  });
}

// ─── Public Multi-Session API ─────────────────────────────────────────────────

/**
 * Lists all saved sessions for the current browser guest, sorted by `updatedAt` desc.
 * Automatically migrates any legacy v1 single-session store on first call.
 */
export async function listSessions(): Promise<SessionSummary[]> {
  if (typeof window === 'undefined') return [];
  const guestId = getGuestId();

  if (typeof indexedDB !== 'undefined') {
    try {
      let sessions = await idbGetGuestSessions(guestId);
      if (sessions.length === 0) {
        const migrated = await migrateLegacyV1Data(guestId);
        if (migrated.length > 0) {
          await idbReplaceGuestSessions(guestId, migrated);
          syncMetaWithSessions(guestId, migrated, migrated[0].sessionId);
          sessions = migrated;
        }
      }
      if (sessions.length > 0) {
        return sessions.map(toSessionSummary);
      }
    } catch {
      /* fall through to localStorage fallback */
    }
  }

  let fallbackSessions = lsFallbackGetSessions(guestId);
  if (fallbackSessions.length === 0) {
    const migrated = await migrateLegacyV1Data(guestId);
    if (migrated.length > 0) {
      lsFallbackPutSessions(guestId, migrated);
      syncMetaWithSessions(guestId, migrated, migrated[0].sessionId);
      fallbackSessions = migrated;
    }
  }
  return fallbackSessions.map(toSessionSummary);
}

/**
 * Loads a single session (including all messages, sources, and toolCalls).
 */
export async function loadSession(sessionId: string): Promise<ChatSession | null> {
  if (typeof window === 'undefined' || !sessionId) return null;
  const guestId = getGuestId();

  if (typeof indexedDB !== 'undefined') {
    try {
      const found = await idbGetSession(sessionId);
      if (found && found.guestId === guestId) {
        return found;
      }
    } catch {
      /* fall through */
    }
  }

  const fallback = lsFallbackGetSessions(guestId);
  return fallback.find((s) => s.sessionId === sessionId) ?? null;
}

/**
 * Persists (inserts or updates) a ChatSession, enforces retention & byte limits,
 * and updates `localStorage` session metadata.
 */
export async function saveSession(session: ChatSession): Promise<ChatSession> {
  if (typeof window === 'undefined') return session;
  const guestId = getGuestId();

  const updatedSession: ChatSession = {
    ...session,
    guestId,
    title:
      session.title && session.title !== 'New Conversation'
        ? session.title
        : deriveSessionTitle(session.messages),
    updatedAt: new Date().toISOString(),
    messageCount: session.messages.length,
  };

  if (typeof indexedDB !== 'undefined') {
    try {
      const existing = await idbGetGuestSessions(guestId);
      const merged = [
        updatedSession,
        ...existing.filter((s) => s.sessionId !== updatedSession.sessionId),
      ];
      const pruned = pruneSessionsForLimits(merged, updatedSession.sessionId);
      await idbReplaceGuestSessions(guestId, pruned);
      syncMetaWithSessions(guestId, pruned, updatedSession.sessionId);
      return pruned.find((s) => s.sessionId === updatedSession.sessionId) ?? updatedSession;
    } catch {
      /* fall through to localStorage fallback */
    }
  }

  const existingFallback = lsFallbackGetSessions(guestId);
  const mergedFallback = [
    updatedSession,
    ...existingFallback.filter((s) => s.sessionId !== updatedSession.sessionId),
  ];
  const prunedFallback = pruneSessionsForLimits(mergedFallback, updatedSession.sessionId);
  lsFallbackPutSessions(guestId, prunedFallback);
  syncMetaWithSessions(guestId, prunedFallback, updatedSession.sessionId);
  return prunedFallback.find((s) => s.sessionId === updatedSession.sessionId) ?? updatedSession;
}

/**
 * Deletes a single session by ID. If it was the active session, clears activeSessionId.
 */
export async function deleteSession(sessionId: string): Promise<SessionSummary[]> {
  if (typeof window === 'undefined') return [];
  const guestId = getGuestId();
  const currentActive = getActiveSessionId();
  const nextActive = currentActive === sessionId ? null : currentActive;

  if (typeof indexedDB !== 'undefined') {
    try {
      await idbDeleteSession(sessionId);
      const remaining = await idbGetGuestSessions(guestId);
      syncMetaWithSessions(guestId, remaining, nextActive);
      return remaining.map(toSessionSummary);
    } catch {
      /* fall through */
    }
  }

  const remainingFallback = lsFallbackGetSessions(guestId).filter(
    (s) => s.sessionId !== sessionId
  );
  lsFallbackPutSessions(guestId, remainingFallback);
  syncMetaWithSessions(guestId, remainingFallback, nextActive);
  return remainingFallback.map(toSessionSummary);
}

/**
 * Wipes all stored sessions and metadata for the current guest.
 */
export async function clearAllSessions(): Promise<void> {
  if (typeof window === 'undefined') return;
  const guestId = getGuestId();

  if (typeof indexedDB !== 'undefined') {
    try {
      await idbClearGuestSessions(guestId);
    } catch {
      /* ignore */
    }
  }
  lsFallbackClearSessions(guestId);
  clearMeta();
}

// ─── Backward-Compatible Single-Session Wrappers ──────────────────────────────

export async function loadMessages(): Promise<StoredMessage[]> {
  if (typeof window === 'undefined') return [];
  const summaries = await listSessions();
  const activeId = getActiveSessionId() ?? summaries[0]?.sessionId;
  if (!activeId) return [];
  const session = await loadSession(activeId);
  return session?.messages ?? [];
}

export async function saveMessages(messages: StoredMessage[]): Promise<void> {
  if (typeof window === 'undefined') return;
  const guestId = getGuestId();
  const activeId = getActiveSessionId();
  const existing = activeId ? await loadSession(activeId) : null;
  const now = new Date().toISOString();

  const session: ChatSession = existing
    ? {
        ...existing,
        messages,
        messageCount: messages.length,
        updatedAt: now,
        title:
          existing.title && existing.title !== 'New Conversation'
            ? existing.title
            : deriveSessionTitle(messages),
      }
    : {
        sessionId: activeId || generateUuid('sess'),
        guestId,
        title: deriveSessionTitle(messages),
        createdAt: now,
        updatedAt: now,
        messageCount: messages.length,
        messages,
      };

  await saveSession(session);
}

export async function clearAllMessages(): Promise<void> {
  await clearAllSessions();
}

// ─── LLM History Window Helper ────────────────────────────────────────────────

/**
 * Build the bounded history payload to send to /api/chat.
 *
 * Rules:
 * - Take up to the last `maxTurns` messages (default 10).
 * - Each message content is capped at `maxCharsPerMsg` characters.
 * - Total payload capped at `maxTotalChars` to stay well within LLM context.
 * - Only 'user' and 'assistant' roles included (no system messages).
 * - If an assistant message had tool calls and empty content, synthesize a concise
 *   textual summary so multi-turn memory remains coherent.
 */
export function buildHistoryPayload(
  messages: Array<{
    role: 'user' | 'assistant';
    content: string;
    toolCalls?: Array<ToolCallPayload & { label?: string }>;
    toolCall?: ToolCallPayload & { label?: string };
  }>,
  maxTurns = 10,
  maxCharsPerMsg = 800,
  maxTotalChars = 6000
): Array<{ role: 'user' | 'assistant'; content: string }> {
  const recent = messages.slice(-maxTurns);
  const result: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  let total = 0;

  for (const msg of recent) {
    let text = msg.content.trim();
    if (!text) {
      const calls = msg.toolCalls ?? (msg.toolCall ? [msg.toolCall] : []);
      if (calls.length > 0) {
        text = buildToolFallbackSummary(calls);
      }
    }
    if (!text) continue;

    const truncated = text.slice(0, maxCharsPerMsg);
    if (total + truncated.length > maxTotalChars) break;
    result.push({ role: msg.role, content: truncated });
    total += truncated.length;
  }

  return result;
}
