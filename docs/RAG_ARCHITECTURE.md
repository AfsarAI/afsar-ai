# Retrieval-Augmented Generation (RAG) Architecture

## 1. RAG Strategy: Lightweight Hybrid Search

For a personal portfolio, high reliability, zero recurring infrastructure costs, and instant retrieval (< 5ms) are far more critical than scaling to millions of enterprise vectors.

We implement an **In-Memory Hybrid Search Engine** combining:
1. **BM25 Lexical Keyword Search**: Exceptional at matching exact entity names, acronyms, and technical terms (e.g. "SGBC", "Stroke2D", "ISRO", "SIH 26171", "FastAPI", "OpenAtlas", "CGPA").
2. **Deterministic 384-Dim Dense Vector Cosine Similarity (`src/lib/rag/embeddings.ts`)**: Projects unigrams, stems, word bigrams, char 4-grams, and semantic concept clusters via signed feature hashing into L2-normalized 384-dim dense vectors (`embedding`), running identically at build time and query time with zero external API keys or network calls.
3. **Reciprocal Rank Fusion (RRF)**: Merges BM25 rank and dense vector cosine rank (`1 / (60 + bm25Rank) + 1 / (60 + vectorRank)`) alongside entity title/tag/docId precision boosts.

---

## 2. Ingestion & Indexing Pipeline (`scripts/index-knowledge.ts`)

```text
Canonical Markdown Files (content/**/*.md)
             │
             ▼
  Schema Validation (scripts/validate-knowledge.ts)
             │
             ▼
   Semantic Section Chunker
   (Splits by H1/H2/H3 headers, preserves metadata & anchor tags)
             │
             ├──► Token Extractor (BM25 lexical tokens)
             ├──► 384d Dense Vector Embedder (embeddings.ts)
             └──► Typed Manifest Compiler (portfolio-data.ts)
             │
             ▼
    data/knowledge-index.json + data/portfolio-manifest.json
```

---

## 3. Query Retrieval Pipeline (`src/lib/rag/hybrid-retriever.ts`)

At query time:
1. **Freshness Check**: Loads `data/knowledge-index.json` (and automatically rebuilds in-memory if `content/` files on disk are newer during local development).
2. **BM25 Scoring**: Scores each chunk based on term frequency (`k1 = 1.2`) and inverse document frequency (`b = 0.75`).
3. **Dense Vector Similarity**: Computes cosine similarity between the 384-dim query vector and pre-computed chunk vectors.
4. **Reciprocal Rank Fusion (RRF)**: Combines BM25 rank and dense vector rank (`k = 60`) with entity title/tag/docId precision boosts, recording `matchType` (`hybrid` | `bm25` | `vector`).
5. **Top-K Selection**: Selects top 3 to 5 chunks, ensuring concise context injection without blowing up prompt latency.
6. **Citation Construction**: Compiles clean, human-readable source anchors for the client UI.
