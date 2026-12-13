/**
 * Deterministic, zero-dependency, zero-cost dense vector embedding engine.
 *
 * Projects text into a fixed 256-dimensional L2-normalized dense vector using:
 * 1. Word unigrams & bigrams
 * 2. Character 3-grams & 4-grams (for morphological & typo resilience)
 * 3. Domain-concept synonym cluster projection (captures semantic similarity
 *    between related technical terms such as "brain tissue" <-> "histology",
 *    "grades" <-> "cgpa", "anonymize" <-> "pii redaction")
 *
 * Uses signed feature hashing (CountSketch) so build-time indexing and runtime
 * query embedding are 100% deterministic, offline-safe, and sub-millisecond.
 */

export const EMBEDDING_DIM = 384;

const SEMANTIC_CONCEPT_CLUSTERS: ReadonlyArray<{ id: string; terms: string[] }> = [
  {
    id: 'concept_ai_agent',
    terms: [
      'ai', 'artificial', 'intelligence', 'agent', 'agentic', 'llm', 'groq',
      'gemini', 'llama', 'reasoning', 'planner', 'function', 'tool', 'calling',
      'prompt', 'rag', 'retrieval', 'embedding', 'embeddings', 'semantic',
      'bm25', 'hybrid', 'vector', 'vectors', 'search', 'index', 'chunk',
    ],
  },
  {
    id: 'concept_privacy_security',
    terms: [
      'privacy', 'pii', 'redact', 'redaction', 'redacted', 'tokenize', 'tokenization',
      'anonymize', 'sanitized', 'sanitize', 'firewall', 'security', 'leakage',
      'credentials', 'extension', 'dom', 'browser', 'guardrail', 'injection',
    ],
  },
  {
    id: 'concept_neuroimaging',
    terms: [
      'brain', 'neuroimaging', 'neuroscience', 'neuroscientist', 'histology',
      'histological', 'mri', 'stroke', 'lesion', 'tissue', 'sgbc', 'openatlas',
      'alignment', 'registration', 'canvas', 'imaging', 'slice', 'slices',
    ],
  },
  {
    id: 'concept_education',
    terms: [
      'education', 'college', 'university', 'degree', 'bachelor', 'bs', 'iitm',
      'madras', 'cgpa', 'gpa', 'grade', 'grades', 'academic', 'coursework',
      'school', 'jnv', 'navodaya', 'data', 'science',
    ],
  },
  {
    id: 'concept_experience',
    terms: [
      'experience', 'work', 'intern', 'internship', 'job', 'role', 'career',
      'organization', 'company', 'mentor', 'mentorship', 'leadership', 'leader',
      'house', 'kaziranga', 'agile', 'team',
    ],
  },
  {
    id: 'concept_fullstack',
    terms: [
      'fullstack', 'full-stack', 'frontend', 'backend', 'api', 'rest', 'web',
      'react', 'nextjs', 'next', 'angular', 'vue', 'django', 'fastapi', 'flask',
      'typescript', 'javascript', 'python', 'java', 'sql', 'postgresql', 'sqlite',
      'database', 'tailwind',
    ],
  },
  {
    id: 'concept_achievements',
    terms: [
      'achievement', 'achievements', 'milestone', 'award', 'hackathon', 'sih',
      'isro', 'leetcode', 'dsa', 'algorithm', 'algorithms', 'competitive',
      'programming', 'problems', 'solved',
    ],
  },
  {
    id: 'concept_contact_links',
    terms: [
      'contact', 'email', 'mail', 'phone', 'whatsapp', 'github', 'linkedin',
      'leetcode', 'resume', 'cv', 'pdf', 'hire', 'reach', 'location', 'profile',
      'links', 'repository', 'repo', 'demo',
    ],
  },
];

const TERM_TO_CLUSTERS = new Map<string, string[]>();
for (const cluster of SEMANTIC_CONCEPT_CLUSTERS) {
  for (const term of cluster.terms) {
    const existing = TERM_TO_CLUSTERS.get(term) || [];
    existing.push(cluster.id);
    TERM_TO_CLUSTERS.set(term, existing);
  }
}

function fnv1a32(str: string, seed = 0x811c9dc5): number {
  let hash = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function addHashedFeature(vec: Float64Array, feature: string, weight: number): void {
  const h1 = fnv1a32(feature, 0x811c9dc5);
  const h2 = fnv1a32(feature, 0x9e3779b9);
  const idx = h1 % EMBEDDING_DIM;
  const sign = (h2 & 1) === 0 ? 1 : -1;
  vec[idx] += sign * weight;
}

function normalizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, ' ')
    .split(/[\s_-]+/)
    .filter((w) => w.length > 1);
}

function stemWord(word: string): string {
  if (word.length <= 4) return word;
  if (word.endsWith('ies') && word.length > 5) return word.slice(0, -3) + 'y';
  if (word.endsWith('ing') && word.length > 6) return word.slice(0, -3);
  if (word.endsWith('ed') && word.length > 5) return word.slice(0, -2);
  if (word.endsWith('es') && word.length > 5) return word.slice(0, -2);
  if (word.endsWith('s') && !word.endsWith('ss') && word.length > 4) return word.slice(0, -1);
  return word;
}

/**
 * Generates a deterministic, L2-normalized 384-dim dense embedding for text.
 */
export function computeDenseEmbedding(text: string): number[] {
  const vec = new Float64Array(EMBEDDING_DIM);
  const words = normalizeWords(text);
  if (words.length === 0) {
    return Array.from(vec);
  }

  const termCounts = new Map<string, number>();
  for (const w of words) {
    termCounts.set(w, (termCounts.get(w) || 0) + 1);
  }

  // 1. Sublinear TF-weighted unigrams, stems & semantic concept clusters
  for (const [word, count] of termCounts.entries()) {
    const tfWeight = 1 + Math.log(count);
    const stem = stemWord(word);
    addHashedFeature(vec, `w:${word}`, tfWeight * 1.3);
    if (stem !== word) {
      addHashedFeature(vec, `s:${stem}`, tfWeight * 1.0);
    }

    // Character 4-grams for morphological / compound matching (low noise)
    if (word.length >= 5) {
      for (let i = 0; i <= word.length - 4; i++) {
        addHashedFeature(vec, `c4:${word.slice(i, i + 4)}`, tfWeight * 0.18);
      }
    }

    // Concept cluster projections (check both exact word and stem)
    const clusters = TERM_TO_CLUSTERS.get(word) || TERM_TO_CLUSTERS.get(stem);
    if (clusters) {
      for (const cid of clusters) {
        addHashedFeature(vec, cid, tfWeight * 1.25);
      }
    }
  }

  // 2. Word bigrams for phrase structure
  for (let i = 0; i < words.length - 1; i++) {
    addHashedFeature(vec, `b:${words[i]}_${words[i + 1]}`, 1.1);
  }

  // 3. L2 normalization
  let normSq = 0;
  for (let i = 0; i < EMBEDDING_DIM; i++) {
    normSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(normSq);
  if (norm === 0) {
    return new Array<number>(EMBEDDING_DIM).fill(0);
  }

  const normalized = new Array<number>(EMBEDDING_DIM);
  for (let i = 0; i < EMBEDDING_DIM; i++) {
    normalized[i] = Math.round((vec[i] / norm) * 100000) / 100000;
  }
  return normalized;
}

/**
 * Computes cosine similarity between two dense embedding vectors.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a || !b || a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;
  return dot / denom;
}
