# Testing Guide

## 1. Test Strategy Overview

The testing pyramid consists of:
1. **Content Schema Tests**: Ensures all canonical markdown files meet strict Zod schemas with valid dates and unique IDs.
2. **Unit Tests (Vitest)**: Tests individual units: markdown chunking, BM25 tokenizer, cosine similarity calculation, tool argument validation, and injection sanitization.
3. **Integration Tests**: Tests the `/api/chat` and `/api/search` route handlers, streaming responses, and rate limiters.
4. **AI Evaluation Benchmark (`npm run test:ai`)**: Tests the LLM assistant against 5 strict evaluation datasets.

---

## 2. Test Commands

```bash
# Run all unit and integration tests
npm run test

# Run tests in watch mode
npm run test:watch

# Run knowledge base validation
npm run knowledge:validate

# Build knowledge index
npm run knowledge:index

# Run AI evaluation suite
npm run test:ai
```

---

## 3. Coverage & Suites
- **Unit & Integration Suites (`tests/unit/`)**: 12 Vitest suites (`82` tests) covering `chunker`, `retriever`, `guardrails`, `rate-limiter`, `tools`, `markdown-renderer`, `chat-storage` (`IndexedDB` + `localStorage` multi-session persistence), `tool-metadata-and-rag`, `dynamic-sync`, `admin-security`, `admin-importers`, and `provider-fallback` (priority chain `groq -> gemini -> openrouter`, OpenRouter headers & tool calling, `429`/`500`/SSE-error/timeout failover, cooldown circuit breaker, `AI_PROVIDER=mock` isolation).
- **AI Evaluation (`tests/ai/`)**: 100% pass rate (`21/21`) across in-scope queries, out-of-scope refusals, hallucination defense, prompt injection defense, and agentic tool invocations.
- **CI Workflow (`.github/workflows/ci.yml`)**: Automatically runs `knowledge:validate`, `knowledge:index`, `tsc --noEmit`, `npm run test`, `npm run test:ai`, and `npm run build` on every push or PR to `main`.
