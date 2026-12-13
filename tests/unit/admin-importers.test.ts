import { describe, expect, it } from 'vitest';
import {
  parseGitHubRepoUrl,
  transformRepoToProjectDraft,
} from '@/lib/admin/github-importer';
import { transformRawTextOrFileToDraft } from '@/lib/admin/text-importer';
import { validateMarkdownDocumentContent } from '@/lib/admin/github-client';
import { ProjectFrontmatterSchema } from '@/lib/content/schema';

describe('GitHub Repository Auto-Importer', () => {
  it('parses valid GitHub repo URLs and rejects SSRF / invalid hosts', () => {
    expect(parseGitHubRepoUrl('https://github.com/AfsarAI/RedactVision-Agent')).toEqual({
      owner: 'AfsarAI',
      repo: 'RedactVision-Agent',
    });
    expect(parseGitHubRepoUrl('https://github.com/AfsarAI/afsar-ai.git')).toEqual({
      owner: 'AfsarAI',
      repo: 'afsar-ai',
    });
    expect(parseGitHubRepoUrl('AfsarAI/stroke2d')).toEqual({
      owner: 'AfsarAI',
      repo: 'stroke2d',
    });

    expect(() => parseGitHubRepoUrl('https://evil.com/AfsarAI/repo')).toThrow();
    expect(() => parseGitHubRepoUrl('http://127.0.0.1:8080/foo/bar')).toThrow();
    expect(() => parseGitHubRepoUrl('https://github.com/only-owner')).toThrow();
    expect(() => parseGitHubRepoUrl('../etc/passwd')).toThrow();
  });

  it('transforms GitHub snapshot & README into schema-valid Markdown draft', async () => {
    const draft = await transformRepoToProjectDraft(
      {
        owner: 'AfsarAI',
        repo: 'VectorPulse-RAG',
        name: 'VectorPulse-RAG',
        fullName: 'AfsarAI/VectorPulse-RAG',
        description: 'Fast embedded hybrid search engine in TypeScript',
        topics: ['rag', 'bm25', 'typescript'],
        languages: ['TypeScript', 'CSS'],
        homepage: 'https://vectorpulse.vercel.app',
        htmlUrl: 'https://github.com/AfsarAI/VectorPulse-RAG',
        stars: 42,
        createdAt: '2026-09-01T10:00:00Z',
        pushedAt: '2026-10-12T12:00:00Z',
        readme: `# VectorPulse RAG

[![Build](https://img.shields.io/badge/build-passing-green)](https://example.com)

Lightweight hybrid retrieval combining BM25 and hashed dense embeddings.

## Architecture
Runs entirely in memory with zero external vector database cost.
`,
      },
      { useAi: false, featured: true, role: 'Creator' }
    );

    expect(draft.filePath).toBe('content/projects/vectorpulse-rag.md');
    expect(draft.usedAi).toBe(false);
    expect(draft.frontmatter.id).toBe('vectorpulse-rag');
    expect(draft.frontmatter.featured).toBe(true);
    expect(draft.frontmatter.tags).toContain('rag');
    expect(draft.frontmatter.tags).toContain('typescript');
    expect(draft.body).not.toContain('img.shields.io');
    expect(draft.body).toContain('## Architecture');

    // Must pass canonical Zod validation
    expect(() => ProjectFrontmatterSchema.parse(draft.frontmatter)).not.toThrow();
    const check = validateMarkdownDocumentContent(draft.filePath, draft.rawMarkdown);
    expect(check.valid).toBe(true);
  });
});

describe('File & Raw Text Importer + Zod Content Validation', () => {
  it('converts unstructured raw notes into valid project markdown draft', () => {
    const draft = transformRawTextOrFileToDraft({
      rawText: 'Built a real-time FastAPI and Python pipeline using PostgreSQL for telemetry alerts.',
      targetCategory: 'project',
      targetSlug: 'telemetry-alerts',
      title: 'Telemetry Alerts Engine',
    });

    expect(draft.filePath).toBe('content/projects/telemetry-alerts.md');
    expect(draft.validationErrors).toEqual([]);
    expect(draft.frontmatter.tags).toContain('fastapi');
    expect(draft.frontmatter.tags).toContain('python');
    expect(validateMarkdownDocumentContent(draft.filePath, draft.rawMarkdown).valid).toBe(true);
  });

  it('rejects invalid frontmatter dates, ID mismatches, and unsafe URLs', () => {
    const badDate = `---
id: "demo-proj"
title: "Demo"
category: "project"
updatedAt: "not-a-date"
---
Body`;
    expect(validateMarkdownDocumentContent('content/projects/demo-proj.md', badDate).valid).toBe(
      false
    );

    const idMismatch = `---
id: "wrong-slug"
title: "Demo"
category: "project"
updatedAt: "2026-10-01"
---
Body`;
    expect(validateMarkdownDocumentContent('content/projects/demo-proj.md', idMismatch).valid).toBe(
      false
    );

    const badUrl = `---
id: "demo-proj"
title: "Demo"
category: "project"
github: "javascript:alert(1)"
updatedAt: "2026-10-01"
---
Body`;
    expect(validateMarkdownDocumentContent('content/projects/demo-proj.md', badUrl).valid).toBe(
      false
    );
  });
});
