import fs from 'fs';
import path from 'path';
import { loadAllContent } from '../src/lib/content/loader';
import { loadPortfolioData } from '../src/lib/content/portfolio-data';
import { chunkMarkdownDocument } from '../src/lib/rag/chunker';
import { EMBEDDING_DIM } from '../src/lib/rag/embeddings';
import { KnowledgeIndex } from '../src/lib/rag/types';

function buildKnowledgeIndex() {
  console.log('📦 Building knowledge index and portfolio manifest from canonical content...');
  const dataDir = path.join(process.cwd(), 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const allContent = loadAllContent();
  console.log(`  Loaded ${allContent.length} canonical documents.`);

  const allChunks = allContent.flatMap((item) => {
    const chunks = chunkMarkdownDocument(item);
    console.log(`  - ${item.metadata.title}: ${chunks.length} chunks + ${EMBEDDING_DIM}d embeddings.`);
    return chunks;
  });

  const avgDocLength =
    allChunks.length > 0
      ? Math.round((allChunks.reduce((acc, c) => acc + c.tokens.length, 0) / allChunks.length) * 100) / 100
      : 0;

  const index: KnowledgeIndex = {
    version: '2.0.0',
    builtAt: new Date().toISOString(),
    embeddingDim: EMBEDDING_DIM,
    bm25Stats: {
      docCount: allChunks.length,
      avgDocLength,
    },
    chunks: allChunks,
  };

  const outputPath = path.join(dataDir, 'knowledge-index.json');
  fs.writeFileSync(outputPath, JSON.stringify(index, null, 2), 'utf8');

  const portfolio = loadPortfolioData();
  const manifestPath = path.join(dataDir, 'portfolio-manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(portfolio.manifest, null, 2), 'utf8');

  console.log(`\n✅ Successfully indexed ${allChunks.length} chunks into ${outputPath}`);
  console.log(`✅ Generated typed portfolio manifest at ${manifestPath}`);
}

buildKnowledgeIndex();
