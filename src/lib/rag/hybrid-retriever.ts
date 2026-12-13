import fs from 'fs';
import path from 'path';
import { KnowledgeChunk, KnowledgeIndex, SearchResult } from './types';
import { tokenizeText, chunkMarkdownDocument } from './chunker';
import { computeDenseEmbedding, cosineSimilarity } from './embeddings';
import { getAllFiles, getDefaultContentDir, loadAllContent } from '../content/loader';

export interface HybridRetrieverOptions {
  contentDir?: string;
  indexPath?: string;
}

const RRF_K = 60;

export class HybridRetriever {
  private chunks: KnowledgeChunk[] = [];
  private avgDocLength = 0;
  private idfMap = new Map<string, number>();
  private contentDir: string;
  private indexPath: string;

  constructor(options?: HybridRetrieverOptions) {
    this.contentDir = options?.contentDir || getDefaultContentDir();
    this.indexPath =
      options?.indexPath || path.join(process.cwd(), 'data', 'knowledge-index.json');
    this.init();
  }

  private getLatestContentMtimeMs(): number {
    if (!fs.existsSync(this.contentDir)) return 0;
    const files = getAllFiles(this.contentDir);
    let maxMtime = 0;
    for (const f of files) {
      const stat = fs.statSync(f);
      if (stat.mtimeMs > maxMtime) maxMtime = stat.mtimeMs;
    }
    return maxMtime;
  }

  private init() {
    let loadedFromIndex = false;

    if (fs.existsSync(this.indexPath)) {
      try {
        const raw = fs.readFileSync(this.indexPath, 'utf8');
        const parsed: KnowledgeIndex = JSON.parse(raw);
        const builtTimeMs = parsed.builtAt ? Date.parse(parsed.builtAt) : 0;
        const latestContentMtime = this.getLatestContentMtimeMs();

        const hasEmbeddings =
          Array.isArray(parsed.chunks) &&
          parsed.chunks.length > 0 &&
          Array.isArray(parsed.chunks[0].embedding) &&
          parsed.chunks[0].embedding.length > 0;

        // Use pre-computed index when present, complete with embeddings, and at least as fresh as content/
        if (hasEmbeddings && (latestContentMtime === 0 || builtTimeMs >= latestContentMtime)) {
          this.chunks = parsed.chunks;
          loadedFromIndex = true;
        }
      } catch (err) {
        console.warn('Failed to load pre-computed index, building in-memory:', err);
      }
    }

    if (!loadedFromIndex) {
      this.buildInMemoryIndex();
    }

    // Ensure every chunk has a dense embedding even if loaded from an older artifact
    this.chunks = this.chunks.map((chunk) =>
      chunk.embedding && chunk.embedding.length > 0
        ? chunk
        : {
            ...chunk,
            embedding: computeDenseEmbedding(
              `${chunk.title} ${chunk.section} ${chunk.tags.join(' ')} ${chunk.content}`
            ),
          }
    );

    this.calculateBM25Stats();
  }

  private buildInMemoryIndex() {
    try {
      const allContent = loadAllContent(this.contentDir);
      this.chunks = allContent.flatMap((item) => chunkMarkdownDocument(item));
    } catch {
      this.chunks = [];
    }
  }

  private calculateBM25Stats() {
    this.idfMap.clear();
    if (this.chunks.length === 0) {
      this.avgDocLength = 0;
      return;
    }

    const totalTokens = this.chunks.reduce((acc, c) => acc + c.tokens.length, 0);
    this.avgDocLength = totalTokens / this.chunks.length;

    const docCount = this.chunks.length;
    const docFreq = new Map<string, number>();

    for (const chunk of this.chunks) {
      const uniqueTokens = new Set(chunk.tokens);
      for (const t of uniqueTokens) {
        docFreq.set(t, (docFreq.get(t) || 0) + 1);
      }
    }

    for (const [token, df] of docFreq.entries()) {
      const idf = Math.log(1 + (docCount - df + 0.5) / (df + 0.5));
      this.idfMap.set(token, Math.max(0.1, idf));
    }
  }

  public search(query: string, topK: number = 4): SearchResult[] {
    if (!query || this.chunks.length === 0) return [];

    const queryTokens = tokenizeText(query);
    const queryEmbedding = computeDenseEmbedding(query);
    const queryLower = query.toLowerCase();

    const k1 = 1.2;
    const b = 0.75;

    interface ScoredCandidate {
      chunk: KnowledgeChunk;
      bm25Score: number;
      vectorScore: number;
      precisionBoost: number;
    }

    const candidates: ScoredCandidate[] = this.chunks.map((chunk) => {
      let bm25Score = 0;
      if (queryTokens.length > 0) {
        const docLen = chunk.tokens.length;
        const tfMap = new Map<string, number>();
        for (const t of chunk.tokens) {
          tfMap.set(t, (tfMap.get(t) || 0) + 1);
        }
        for (const q of queryTokens) {
          const tf = tfMap.get(q) || 0;
          if (tf > 0) {
            const idf = this.idfMap.get(q) || 0.5;
            const numerator = tf * (k1 + 1);
            const denominator = tf + k1 * (1 - b + b * (docLen / (this.avgDocLength || 1)));
            bm25Score += idf * (numerator / denominator);
          }
        }
      }

      const vectorScore = chunk.embedding
        ? cosineSimilarity(queryEmbedding, chunk.embedding)
        : 0;

      // Exact title / tag / docId boosts for high entity precision
      let precisionBoost = 0;
      const titleLower = chunk.title.toLowerCase();
      if (titleLower.includes(queryLower) || queryLower.includes(titleLower)) {
        precisionBoost += 2.0;
      }
      if (chunk.tags.some((tag) => queryLower.includes(tag.toLowerCase()))) {
        precisionBoost += 1.25;
      }
      if (queryLower.includes(chunk.docId.toLowerCase())) {
        precisionBoost += 2.5;
      }

      return { chunk, bm25Score, vectorScore, precisionBoost };
    });

    // Rank lists for Reciprocal Rank Fusion (RRF)
    const bm25Ranked = candidates
      .filter((c) => c.bm25Score > 0.1)
      .sort((a, b) => b.bm25Score - a.bm25Score);

    const vectorRanked = candidates
      .filter((c) => c.vectorScore > 0.14)
      .sort((a, b) => b.vectorScore - a.vectorScore);

    const bm25RankMap = new Map<string, number>();
    bm25Ranked.forEach((c, idx) => bm25RankMap.set(c.chunk.id, idx + 1));

    const vectorRankMap = new Map<string, number>();
    vectorRanked.forEach((c, idx) => vectorRankMap.set(c.chunk.id, idx + 1));

    const results: SearchResult[] = [];

    for (const c of candidates) {
      const bm25Rank = bm25RankMap.get(c.chunk.id);
      const vectorRank = vectorRankMap.get(c.chunk.id);

      if (!bm25Rank && !vectorRank && c.precisionBoost === 0) {
        continue;
      }

      const bm25Rrf = bm25Rank ? 1 / (RRF_K + bm25Rank) : 0;
      const vectorRrf = vectorRank ? 1 / (RRF_K + vectorRank) : 0;

      // Scale RRF into intuitive range (~1.5 - 6.0+) plus subtle lexical/vector magnitude tie-breaker
      const fusedScore =
        (bm25Rrf + vectorRrf) * 100 +
        c.precisionBoost +
        Math.min(0.5, c.bm25Score * 0.05) +
        Math.max(0, c.vectorScore * 0.4);

      const matchType: SearchResult['matchType'] =
        bm25Rank && vectorRank ? 'hybrid' : bm25Rank ? 'bm25' : 'vector';

      results.push({
        chunk: c.chunk,
        score: fusedScore,
        matchType,
        bm25Score: Math.round(c.bm25Score * 1000) / 1000,
        vectorScore: Math.round(c.vectorScore * 1000) / 1000,
      });
    }

    results.sort((a, b) => b.score - a.score);
    return results.slice(0, topK);
  }

  public getChunks(): KnowledgeChunk[] {
    return this.chunks;
  }
}

let cachedRetriever: HybridRetriever | null = null;
let cachedSignature = '';

function getContentSig(contentDir: string): string {
  if (!fs.existsSync(contentDir)) return '';
  return getAllFiles(contentDir)
    .map((f) => `${f}:${fs.statSync(f).mtimeMs}`)
    .join('|');
}

export function getRetriever(): HybridRetriever {
  const contentDir = getDefaultContentDir();
  const sig = getContentSig(contentDir);
  if (!cachedRetriever || cachedSignature !== sig) {
    cachedRetriever = new HybridRetriever({ contentDir });
    cachedSignature = sig;
  }
  return cachedRetriever;
}

export function resetRetrieverCache(): void {
  cachedRetriever = null;
  cachedSignature = '';
}
