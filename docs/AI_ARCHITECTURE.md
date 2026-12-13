# AI Architecture & Multi-Provider Fallback

## 1. Core Principles
1. **Domain-Specific Persona**: The assistant represents **Afsar AI**, an assistant dedicated strictly to navigating and explaining Mohd Afsar's portfolio.
2. **Deterministic Fallbacks & Refusals**: General world knowledge is intentionally suppressed for queries about Afsar. If context is missing, the response defaults strictly to: *"I don't have that information in Afsar's portfolio."*
3. **Zero-Downtime Multi-Provider Resilience**: `FallbackLLMProvider` chains **Groq → Google Gemini → OpenRouter** (`AI_PROVIDER_PRIORITY`) so rate limits (`429`), quota/balance issues (`402`), auth errors (`401`/`403`), `5xx` outages, or network timeouts automatically fail over before committing a response stream.

---

## 2. Multi-Provider Fallback Architecture

```text
                       ┌──────────────────────────────────────┐
                       │      getAIProvider() Factory         │
                       │  Resolves AI_PROVIDER / PRIORITY     │
                       │  & skips unconfigured providers      │
                       └──────────────────┬───────────────────┘
                                          │
                                          ▼
                       ┌──────────────────────────────────────┐
                       │        FallbackLLMProvider           │
                       │  - Priority Chain + 60s Cooldown     │
                       │  - Pre-Read First-Chunk Verification │
                       │  - Last-Resort Recovery Pass         │
                       └─┬────────────────┬─────────────────┬─┘
                         ▼                ▼                 ▼
                    ┌────────┐       ┌────────┐       ┌──────────┐
                    │  Groq  │       │ Gemini │       │OpenRouter│
                    └────────┘       └────────┘       └──────────┘
                                                              (Offline CI: MockProvider)
```

### 2.1 Provider Implementations
- **Reusable OpenAI-Compatible Base (`src/lib/ai/openai-compatible-provider.ts`)**:
  - Powers **Groq** and **OpenRouter** through a unified streaming Chat Completions implementation supporting `AbortController` timeouts, SSE `json.error` detection, streaming-safe first-chunk validation, and dynamic Zod tool-call validation.
- **Groq (`src/lib/ai/groq-provider.ts`)**:
  - Default model: `qwen/qwen3.8-27b` (`GROQ_MODEL`).
  - Endpoint: `https://api.groq.com/openai/v1/chat/completions`.
- **Google Gemini (`src/lib/ai/gemini-provider.ts`)**:
  - Default model: `gemini-2.5-flash` (`GEMINI_MODEL`).
  - Native Gemini `:streamGenerateContent?alt=sse` protocol with function calling and streaming-safe first-chunk pre-read.
- **OpenRouter (`src/lib/ai/openrouter-provider.ts`)**:
  - Default model: `openrouter/free` (`OPENROUTER_MODEL`), base URL `https://openrouter.ai/api/v1` (`OPENROUTER_BASE_URL`).
  - Sends `HTTP-Referer` and `X-Title` identification headers.
- **Mock Provider (`src/lib/ai/mock-provider.ts`)**:
  - Deterministic, content-grounded stream generator activated when `AI_PROVIDER=mock` or when no live provider keys are configured.

### 2.2 Streaming-Safe Failover & Circuit-Breaker Cooldown
1. **Priority Resolution**: Reads `AI_PROVIDER_PRIORITY` (default: `groq,gemini,openrouter`) and skips any provider missing its required API key. Explicit `AI_PROVIDER=mock` bypasses live calls for CI and `npm run test:ai`.
2. **Pre-Commit Stream Check**: Each provider awaits the initial response **and** the first valid text or tool-call delta before returning its `ReadableStream`. Upstream `429`, `402`, `401`/`403`, `5xx`, timeouts (`AI_PROVIDER_TIMEOUT_MS`, default 15s), empty streams, or SSE error frames trigger immediate failover without corrupting the HTTP stream.
3. **In-Memory Cooldown**: Failing providers enter a 60-second cooldown (`AI_PROVIDER_COOLDOWN_MS`, default 60s) so subsequent requests skip straight to the next healthy provider. If all providers are in cooldown, `FallbackLLMProvider` performs a last-resort pass in priority order before returning an error.

---

## 3. Grounded Prompt Engineering
The system prompt (`src/lib/ai/system-prompt.ts`) dynamically pulls project IDs, sections, external links, and owner identity from `content/` / `PortfolioManifest`, and strictly commands:
- Answer exclusively from `<portfolio_context>` chunks.
- If a question about the owner is unsupported by context, state: *"I don't have that information in Afsar's portfolio."*
- Never fabricate dates, metrics, degrees, projects, or achievements.
- Decline out-of-domain prompts politely and invoke only allowlisted tools (`openSection`, `openProject`, `openResume`, `openExternalLink`).
