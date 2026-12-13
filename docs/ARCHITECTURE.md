# System Architecture: Afsar AI Portfolio Assistant

## 1. Executive Summary & Core Paradigm

The **Afsar AI Portfolio** is an **AI-first developer portfolio application** designed around a dual-mode experience:

1. **Primary Experience (`ASK AI`)**: A ChatGPT/Gemini-inspired conversational assistant whose sole domain is Mohd Afsar's engineering projects, academic background at IIT Madras, work experience at SGBC, technical skills, and portfolio navigation.
2. **Secondary Experience (`EXPLORE PORTFOLIO`)**: A rich, traditional developer portfolio containing deep-dive architecture breakdowns, research experience, education details, and contact profiles.

Users can move fluidly between these modes manually via the lightweight floating header or agentically via AI tool calls (e.g. asking the AI *"Show me your projects"* immediately opens the Projects section).

```
                 ┌──────────────────────────────────────────────┐
                 │           VISITOR / USER INTERACTION         │
                 └──────────────────────┬───────────────────────┘
                                        │
                         ┌──────────────┴──────────────┐
                         ▼                             ▼
            ┌─────────────────────────┐   ┌─────────────────────────┐
            │   Primary: ASK AI       │   │  Secondary: EXPLORE     │
            │   - Minimal landing     │   │  - Featured Projects    │
            │   - Centered input      │   │  - About & Pillars      │
            │   - Collapsible sidebar │   │  - SGBC & Leadership    │
            │   - IndexedDB sessions  │   │  - IIT Madras Education │
            │   - Grounded citations  │   │  - Skills & Contacts    │
            │   - Action cards        │   │  - Markdown modals      │
            └────────────┬────────────┘   └────────────▲────────────┘
                         │                             │
                         │      ✦ Agentic Tool Calls   │
                         │    (openSection/openProject)│
                         └─────────────────────────────┘
                                        │
                                        ▼
                 ┌──────────────────────────────────────────────┐
                 │       Next.js App Router Server Layer        │
                 │              (/api/chat route)               │
                 │                                              │
                 │  - Client IP Token Bucket Rate Limiter       │
                 │  - Zod Request Sanitization & Depth Trimmer  │
                 │  - Deterministic Query Scope Guardrails      │
                 │  - Prompt Injection Defense Filters          │
                 │  - Embedded BM25 Hybrid RAG Retriever        │
                 │  - Grounded System Prompt Assembly           │
                 │  - Zod Tool Call Arguments Validator         │
                 └──────────────────────┬───────────────────────┘
                                        │
                                        ▼
                 ┌──────────────────────────────────────────────┐
                 │          AI Provider Abstraction             │
                 │                                              │
                 │  - GroqProvider (Qwen 2.5 72B / 27B)         │
                 │  - GeminiProvider (Gemini 2.5 Flash)         │
                 │  - MockProvider (Deterministic Offline/CI)   │
                 └──────────────────────────────────────────────┘
```

---

## 2. Architectural Audit: Next.js Server Layer vs FastAPI

A critical architectural question was whether to introduce a separate Python FastAPI microservice or use Next.js App Router API routes (`/api/chat`).

### Selected Approach: Next.js App Router Server Service Layer
- **Unified TypeScript Codebase**: Both frontend components, data schemas, and server routes share the exact same canonical types (`PortfolioData`, `PortfolioManifest`, `ChatMessage`, `ProjectItem`, `KnowledgeChunk`, `ValidatedToolCall`).
- **Git-as-a-Database Dynamic Sync ($0/month)**: `content/` (`profile/`, `projects/`, `links/`, `resume/`) is the single source of truth. On every build (`prebuild` -> `npm run knowledge:sync`), `validate-knowledge` verifies all Markdown/YAML schemas and `index-knowledge` generates both `data/knowledge-index.json` (chunks + BM25 tokens + 384-dim dense embeddings) and `data/portfolio-manifest.json` (typed metadata consumed by UI components, SEO metadata, system prompts, and agentic tool allowlists).
- **Owner-Only `/admin` Studio**: Built directly into Next.js App Router (`/admin` + `/api/admin/*`) backed by the GitHub Contents REST API (`AfsarAI/afsar-ai`) with zero external database dependencies. Includes structured CRUD forms + live preview, a GitHub Repo Auto-Importer, `.md`/`.txt`/raw notes import, and `public/resume.pdf` uploads.
- **Free-First Deployment ($0/month)**: Next.js deploys as a single serverless bundle to Vercel Hobby. Committing from `/admin` or GitHub Web triggers Vercel's automated `prebuild` + `next build` redeploy.
- **Zero Cold-Start Network Latency**: With Next.js server routes, hybrid RAG retrieval (`BM25 + 384d cosine + RRF`) occurs in-process with memory-mapped JSON, executing in under **3ms**.
- **API Key Security**: Private credentials (`GROQ_API_KEY`, `GEMINI_API_KEY`, `GITHUB_TOKEN`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`) reside exclusively in Node.js server environment variables and are never prefixed with `NEXT_PUBLIC_*`.

### Why Not FastAPI?
FastAPI is excellent for heavy Python machine learning pipelines (e.g. PyTorch GPU training or custom CUDA kernels). However, for an inference-orchestration and RAG-retrieval layer in a personal portfolio, running Python adds unnecessary resource overhead, latency, and hosting maintenance without providing any functional benefit.

---

## 3. Grounded RAG & Security Pipeline

```
User Query
   │
   ▼
[1] Rate Limiter (Sliding Window: 20 requests / minute / IP)
   │
   ▼
[2] Sanitization (Strip control chars, max 500 chars prompt, max 10 history turns <= 1200 chars)
   │
   ▼
[3] Scope Guard (Regex classification: refuses general knowledge/coding requests)
   │
   ▼
[4] Multi-Turn Query Builder + Hybrid Retriever (BM25 scoring + Title/Tag precision boosts)
   │
   ▼
[5] System Prompt Builder (Injects retrieved chunks + strict zero-hallucination rules)
   │
   ▼
[6] AI Provider Stream (Groq / Gemini / Mock + tool-only text fallback)
   │
   ├── Text Token Stream ─────────► Server-Sent Events (SSE) ──► Chat UI + IndexedDB
   ├── Tool Calls ────────────────► Zod Validator ─────────────► Portfolio Navigation & Action Cards
   └── Grounded Source Citations ─► Deduplicated Source Chips ─► Persisted Click-to-Explore
```

### Hallucination & Scope Policies
- **Out of Scope**: If a user asks *"Write a Python script"* or *"Who is Elon Musk?"*, the system responds immediately with a polite refusal: *"I am Afsar's portfolio assistant. I can only answer questions about Afsar, his projects, skills, education, and portfolio."*
- **Missing Information**: If a user asks about unrecorded details (e.g. *"What is Afsar's salary?"*), the assistant strictly adheres to: *"I don't have that information in Afsar's portfolio."* It never guesses or fabricates metrics.

---

## 4. Design System & Visual Direction

The visual aesthetic uses a **modern, calm, spacious deep obsidian system**:
- **Canvas**: `#090a0f` (deep obsidian)
- **Surfaces**: `#13161c` (panels), `#1a1e26` (inputs/cards), `#242934` (hover/active)
- **Borders**: `#222733` (subtle dividers), `#323846` (interactive hover)
- **Typography**: Clean sans-serif with high contrast (`#f3f4f6` text, `#949ca8` muted)
- **Accent**: Soft indigo/violet `#6366f1` / `#818cf8` used with restraint for badges, active states, and focus rings.
