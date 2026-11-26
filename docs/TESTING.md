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
- **Unit Suites (`tests/unit/`)**: 8 Vitest suites (`57` tests) covering `chunker`, `retriever`, `guardrails`, `rate-limiter`, `tools`, `markdown-renderer`, `chat-storage` (`IndexedDB` + `localStorage` multi-session persistence), and `tool-metadata-and-rag`.
- **AI Evaluation (`tests/ai/`)**: 100% pass rate (`21/21`) across in-scope queries, out-of-scope refusals, hallucination defense, prompt injection defense, and agentic tool invocations.
