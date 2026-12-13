import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadPortfolioData } from '@/lib/content/portfolio-data';
import { getPortfolioTools } from '@/lib/agent/tools';
import { validateToolCall } from '@/lib/agent/tool-validator';
import { getToolCallMetadata } from '@/lib/agent/tool-metadata';
import { buildSystemPrompt } from '@/lib/ai/system-prompt';
import { buildRetrievalQuery } from '@/lib/rag/query-builder';
import { computeDenseEmbedding, cosineSimilarity } from '@/lib/rag/embeddings';
import { HybridRetriever } from '@/lib/rag/hybrid-retriever';
import { parseEducationContent } from '@/lib/content/parser';
import { serializeEducationBody } from '@/lib/content/serializer';

const tempDirs: string[] = [];

function createTempPortfolioDir(): string {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'afsar-portfolio-test-'));
  tempDirs.push(tmp);
  fs.mkdirSync(path.join(tmp, 'profile'), { recursive: true });
  fs.mkdirSync(path.join(tmp, 'projects'), { recursive: true });
  fs.mkdirSync(path.join(tmp, 'links'), { recursive: true });
  fs.mkdirSync(path.join(tmp, 'resume'), { recursive: true });

  fs.writeFileSync(
    path.join(tmp, 'profile', 'about.md'),
    `---
id: "about"
title: "About Mohd Afsar"
section: "about"
category: "profile"
tags: ["bio"]
updatedAt: "2026-10-01"
---

# About Mohd Afsar

Mohd Afsar (commonly known as **Afsar**) builds AI and full-stack software.

## Core Technical Focus
- **Agentic AI**: Building tool-using assistants.
`
  );

  fs.writeFileSync(
    path.join(tmp, 'profile', 'education.md'),
    `---
id: "education"
title: "Education"
section: "education"
category: "profile"
tags: ["education", "cgpa"]
updatedAt: "2026-10-01"
---

# Education

## Indian Institute of Technology Madras (IIT Madras)
- **Degree**: Bachelor of Science (B.S.) in Data Science and Applications
- **Duration**: May 2023 – January 2027 (Expected)
- **Location**: Chennai, India
- **Cumulative GPA**: 8.95 / 10.0
- **Relevant Coursework**:
  - Machine Learning
  - Distributed Systems
`
  );

  fs.writeFileSync(
    path.join(tmp, 'links', 'links.md'),
    `---
id: "links"
title: "Verified Links"
category: "links"
updatedAt: "2026-10-01"
---

# Verified Links

- **GitHub**: [https://github.com/AfsarAI](https://github.com/AfsarAI)
- **Primary Academic Email**: [mailto:23f2002023@ds.study.iitm.ac.in](mailto:23f2002023@ds.study.iitm.ac.in)
- **HuggingFace**: [https://huggingface.co/AfsarAI](https://huggingface.co/AfsarAI)
`
  );

  fs.writeFileSync(
    path.join(tmp, 'projects', 'quantum-notes.md'),
    `---
id: "quantum-notes"
title: "Quantum Notes"
subtitle: "Semantic Markdown Knowledge Base"
category: "project"
tags: ["rag", "typescript", "embeddings"]
featured: true
github: "https://github.com/AfsarAI/quantum-notes"
updatedAt: "2026-10-01"
---

# Quantum Notes

## Overview
Quantum Notes indexes technical notes with hybrid BM25 and dense vector embeddings for instant recall.
`
  );

  return tmp;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('100% Dynamic Portfolio Sync', () => {
  it('dynamically parses CGPA, new projects, and custom links from content/', () => {
    const contentDir = createTempPortfolioDir();
    const portfolio = loadPortfolioData(contentDir);

    expect(portfolio.manifest.owner.cgpa).toBe('8.95 / 10.0');
    expect(portfolio.manifest.projects.map((p) => p.id)).toContain('quantum-notes');
    expect(portfolio.manifest.externalLinks.map((l) => l.platform)).toContain('huggingface');
  });

  it('dynamically builds tool schemas, allowlists, metadata, and system prompts', () => {
    const contentDir = createTempPortfolioDir();
    const { manifest } = loadPortfolioData(contentDir);

    const tools = getPortfolioTools(manifest);
    const openProjectTool = tools.find((t) => t.name === 'openProject');
    const openLinkTool = tools.find((t) => t.name === 'openExternalLink');

    expect(openProjectTool?.parameters.properties.projectId.enum).toContain('quantum-notes');
    expect(openLinkTool?.parameters.properties.platform.enum).toContain('huggingface');

    // Dynamic allowlist accepts new project & new platform
    expect(validateToolCall('openProject', { projectId: 'quantum-notes' }, manifest).valid).toBe(true);
    expect(validateToolCall('openExternalLink', { platform: 'huggingface' }, manifest).valid).toBe(true);

    // Still strictly blocks arbitrary values
    expect(validateToolCall('openProject', { projectId: 'unlisted-evil-project' }, manifest).valid).toBe(false);
    expect(validateToolCall('openExternalLink', { platform: 'https://evil.com' }, manifest).valid).toBe(false);

    const meta = getToolCallMetadata(
      { name: 'openProject', arguments: { projectId: 'quantum-notes' } },
      manifest
    );
    expect(meta.label).toBe('Opened project: Quantum Notes');

    const prompt = buildSystemPrompt([], manifest);
    expect(prompt).toContain('quantum-notes');
    expect(prompt).toContain('Quantum Notes');
    expect(prompt).toContain('huggingface');
  });

  it('round-trips education structured data <-> Markdown cleanly', () => {
    const contentDir = createTempPortfolioDir();
    const { education } = loadPortfolioData(contentDir);
    expect(education.entries[0].gpa).toBe('8.95');

    const updatedMd = serializeEducationBody([
      {
        ...education.entries[0],
        gpa: '9.12',
      },
    ]);

    const reparsed = parseEducationContent({
      metadata: {
        id: 'education',
        title: 'Education',
        category: 'profile',
        tags: [],
        updatedAt: '2026-10-02',
      },
      content: updatedMd,
      slug: 'education',
      filePath: 'profile/education.md',
    });

    expect(reparsed.entries[0].gpa).toBe('9.12');
    expect(reparsed.entries[0].coursework).toContain('Distributed Systems');
  });

  it('supports dense vector similarity and RRF hybrid retrieval on freshly added content', () => {
    const contentDir = createTempPortfolioDir();
    const retriever = new HybridRetriever({
      contentDir,
      indexPath: path.join(contentDir, 'nonexistent-index.json'),
    });

    const v1 = computeDenseEmbedding('semantic markdown knowledge retrieval embeddings');
    const v2 = computeDenseEmbedding('quantum notes hybrid vector search');
    const v3 = computeDenseEmbedding('tomato soup recipe with garlic bread');

    expect(v1.length).toBe(384);
    expect(cosineSimilarity(v1, v2)).toBeGreaterThan(cosineSimilarity(v1, v3));

    const results = retriever.search('hybrid vector embeddings', 3);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].chunk.docId).toBe('quantum-notes');
    expect(['hybrid', 'bm25', 'vector']).toContain(results[0].matchType);

    const followup = buildRetrievalQuery(
      'What stack did it use?',
      [{ role: 'user', content: 'Tell me about Quantum Notes' }],
      loadPortfolioData(contentDir).manifest
    );
    expect(followup.toLowerCase()).toContain('quantum notes');
  });
});
