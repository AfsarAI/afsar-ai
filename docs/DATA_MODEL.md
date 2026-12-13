# Data Model Specification

## 1. Canonical Entities

All portfolio content is structured using Markdown with YAML Frontmatter, validated against Zod schemas.

### 1.1 Profile Model (`content/profile/*.md`)
```typescript
interface ProfileEntity {
  id: "about" | "education" | "experience" | "skills" | "achievements" | "contact";
  title: string;
  section: string;
  category: "profile";
  tags: string[];
  updatedAt: string; // ISO 8601 YYYY-MM-DD
  content: string;   // Full markdown body
}
```

### 1.2 Project Model (`content/projects/*.md`)
```typescript
interface ProjectEntity {
  id: string;        // e.g. "redactvision-agent", "stroke2d"
  title: string;
  subtitle?: string;
  category: "project";
  tags: string[];
  featured: boolean;
  github?: string;
  demo?: string;
  video?: string;
  startDate?: string;
  endDate?: string;
  role?: string;
  updatedAt: string;
  content: string;   // Problem, solution, architecture markdown
}
```

### 1.3 Knowledge Chunk & Typed Portfolio Manifest (`data/knowledge-index.json`, `data/portfolio-manifest.json`)
```typescript
interface KnowledgeChunk {
  id: string;          // e.g. "redactvision-agent#architecture"
  docId: string;       // Document slug
  title: string;       // Display title
  section: string;     // Heading name
  category: string;    // "profile" | "project" | "links" | "resume"
  content: string;     // Text chunk
  tags: string[];
  sourceUrl: string;   // Navigation anchor
  tokens: string[];    // Normalized tokens for BM25
  embedding?: number[];// Deterministic 384-dim dense vector
}

interface PortfolioManifest {
  generatedAt: string;
  owner: { name: string; shortName: string; headline: string; tagline: string; cgpa?: string; emails: Array<{ label: string; address: string }>; phone?: string; whatsappUrl?: string; location?: string };
  projects: Array<{ id: string; title: string; subtitle?: string; featured: boolean; tags: string[]; github?: string; demo?: string; video?: string; updatedAt: string }>;
  sections: Array<{ id: string; label: string; title: string; available: boolean }>;
  externalLinks: Array<{ platform: string; label: string; url: string; handle?: string }>;
  suggestedPrompts: string[];
}
```

---

## 2. Client-Side Session Storage Model (`localStorage` + `IndexedDB`)

Stored strictly in the visitor's browser (`src/lib/chat-storage.ts`) with zero external database dependency:

### 2.1 Anonymous Metadata (`localStorage`)
- `afsar_ai_guest_id`: Random per-browser UUID (`crypto.randomUUID()`).
- `afsar_ai_session_meta` (`GuestSessionMeta`): Lightweight session summaries, `activeSessionId`, `sessionCount`, `messageCount`, and `lastUpdatedAt`.

### 2.2 Multi-Session Transcripts (`IndexedDB` `AfsarAIChatDB` v2, store `chat_sessions`)
```typescript
interface StoredSourceCitation {
  title: string;
  section: string;
  url: string;
}

interface StoredToolCall {
  name: string;
  arguments: Record<string, unknown>;
  label: string;
}

interface StoredMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  sources?: StoredSourceCitation[];
  toolCalls?: StoredToolCall[];
  suggestedFollowups?: string[];
  truncated?: boolean; // Set only in localStorage fallback mode
}

interface ChatSession {
  sessionId: string;
  guestId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  messages: StoredMessage[];
}
```
- Retention limits: up to `50` sessions per guest (`MAX_SESSIONS`), `200` messages per session (`MAX_MESSAGES_PER_SESSION`), and `~15 MB` total store cap (`MAX_STORAGE_BYTES`), with graceful `localStorage` fallback when `IndexedDB` is blocked.
