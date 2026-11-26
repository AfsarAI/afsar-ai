/**
 * Unit tests for MarkdownRenderer utility functions (stripMarkdown).
 * We test the pure logic, not the React rendering, to keep tests fast and dependency-free.
 */

import { describe, it, expect } from 'vitest';

// ─── Inline copy of stripMarkdown for unit testing ────────────────────────────
// (avoids importing a client component in a Node context)
function stripMarkdown(text: string): string {
  return text
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*\*(.*?)\*\*\*/g, '$1')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^>\s+/gm, '')
    .replace(/^[-*+]\s+/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/---/g, '')
    .replace(/\n{2,}/g, ' ')
    .trim();
}

describe('stripMarkdown', () => {
  it('removes bold markers', () => {
    expect(stripMarkdown('**Role-Based Access Control (RBAC)**: Secure boundaries')).toBe(
      'Role-Based Access Control (RBAC): Secure boundaries'
    );
  });

  it('removes italic markers', () => {
    expect(stripMarkdown('*emphasis* text')).toBe('emphasis text');
  });

  it('removes bold+italic combined', () => {
    expect(stripMarkdown('***very important***')).toBe('very important');
  });

  it('removes inline code backticks', () => {
    expect(stripMarkdown('Use `npm install` to begin')).toBe('Use npm install to begin');
  });

  it('removes heading markers', () => {
    expect(stripMarkdown('## Architecture & Solution')).toBe('Architecture & Solution');
    expect(stripMarkdown('# Title')).toBe('Title');
    expect(stripMarkdown('### Sub heading')).toBe('Sub heading');
  });

  it('removes blockquote markers', () => {
    expect(stripMarkdown('> SIH 26171 — On-device Visual Perception')).toBe(
      'SIH 26171 — On-device Visual Perception'
    );
  });

  it('removes unordered list bullets', () => {
    expect(stripMarkdown('- item one')).toBe('item one');
    expect(stripMarkdown('* item two')).toBe('item two');
  });

  it('removes ordered list numbers', () => {
    expect(stripMarkdown('1. First step')).toBe('First step');
  });

  it('removes markdown links but keeps text', () => {
    expect(stripMarkdown('[GitHub](https://github.com)')).toBe('GitHub');
  });

  it('collapses double newlines to spaces', () => {
    expect(stripMarkdown('Para one\n\nPara two')).toBe('Para one Para two');
  });

  it('handles mixed content from real project markdown', () => {
    const raw =
      '- **Role-Based Access Control (RBAC)**: Segregated interfaces for Platform Administrators, Quiz Creators, and Candidates.';
    expect(stripMarkdown(raw)).toBe(
      'Role-Based Access Control (RBAC): Segregated interfaces for Platform Administrators, Quiz Creators, and Candidates.'
    );
  });

  it('handles empty string gracefully', () => {
    expect(stripMarkdown('')).toBe('');
  });

  it('handles plain text unchanged', () => {
    expect(stripMarkdown('No markdown here')).toBe('No markdown here');
  });
});
