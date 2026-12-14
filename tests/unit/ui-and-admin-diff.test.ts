import { describe, expect, it } from 'vitest';
import { computeLineDiff, summarizeFrontmatterChanges } from '@/lib/admin/diff';
import { validateRawMarkdownForPreview } from '@/lib/content/serializer';
import { loadPortfolioData } from '@/lib/content/portfolio-data';

describe('Admin Studio Diff & Preview Helpers', () => {
  it('computes accurate line-by-line diff counts and collapsed hunks', () => {
    const before = [
      'line 1',
      'line 2',
      'line 3',
      'line 4',
      'line 5',
      'line 6',
      'line 7',
      'line 8',
      'line 9',
    ].join('\n');

    const after = [
      'line 1',
      'line 2',
      'line 3',
      'line 4 edited',
      'line 5',
      'line 6',
      'line 7',
      'line 8',
      'line 9',
      'line 10 added',
    ].join('\n');

    const diff = computeLineDiff(before, after, 1);
    expect(diff.hasChanges).toBe(true);
    expect(diff.addedCount).toBe(2); // "line 4 edited" + "line 10 added"
    expect(diff.removedCount).toBe(1); // "line 4"
    expect(diff.collapsedLines.some((entry) => entry.type === 'hunk_gap')).toBe(true);
  });

  it('reports zero changes when normalized text matches', () => {
    const diff = computeLineDiff('alpha\r\nbeta', 'alpha\nbeta');
    expect(diff.hasChanges).toBe(false);
    expect(diff.addedCount).toBe(0);
    expect(diff.removedCount).toBe(0);
    expect(diff.collapsedLines).toEqual([]);
  });

  it('summarizes modified frontmatter keys while ignoring updatedAt', () => {
    const changed = summarizeFrontmatterChanges(
      { id: 'proj', title: 'Old Title', featured: false, updatedAt: '2026-09-19' },
      { id: 'proj', title: 'New Title', featured: true, updatedAt: '2026-12-14' }
    );
    expect(changed).toEqual(['title', 'featured']);
  });

  it('validates raw project markdown client-safely and rejects slug mismatches', () => {
    const validMd = `---
id: "demo-system"
title: "Demo System"
category: "project"
tags: ["typescript"]
featured: true
updatedAt: "2026-12-14"
---

# Demo System

## Overview
A valid project body.`;

    const ok = validateRawMarkdownForPreview('content/projects/demo-system.md', validMd);
    expect(ok.valid).toBe(true);

    const mismatch = validateRawMarkdownForPreview('content/projects/other-slug.md', validMd);
    expect(mismatch.valid).toBe(false);
    if (!mismatch.valid) {
      expect(mismatch.errors[0]).toContain('must match filename');
    }
  });
});

describe('Portfolio Explore Section Ordering & About Hero Metadata', () => {
  it('places About first, Codolio second, and Projects third with Codolio link synced', () => {
    const data = loadPortfolioData();
    const availableIds = data.manifest.sections.filter((s) => s.available).map((s) => s.id);

    expect(availableIds[0]).toBe('about');
    expect(availableIds[1]).toBe('codolio');
    expect(availableIds[2]).toBe('projects');
    expect(availableIds).toEqual([
      'about',
      'codolio',
      'projects',
      'experience',
      'education',
      'skills',
      'achievements',
      'contact',
    ]);

    const codolioLink = data.manifest.externalLinks.find((l) => l.platform === 'codolio');
    expect(codolioLink?.url).toBe('https://codolio.com/profile/afsarai');
    expect(codolioLink?.handle).toBe('@afsarai');

    expect(data.about.ownerName).toBe('Mohd Afsar');
    expect(data.about.headline).toBe('AI Systems & Full-Stack Software Engineer');
  });
});
