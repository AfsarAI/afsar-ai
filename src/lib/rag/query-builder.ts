/**
 * Builds an enriched RAG retrieval query for multi-turn conversations.
 *
 * When a visitor asks an anaphoric/follow-up question (e.g. "What tech stack
 * did he use in that project?" or "Open its GitHub repo"), standalone search
 * lacks the referenced project/topic keyword from earlier turns.
 * This helper dynamically derives known project/section keywords from the
 * canonical portfolio manifest and selectively prepends recent user context
 * ONLY for follow-ups, without polluting explicit new-topic queries.
 */

import { loadPortfolioManifest } from '../content/portfolio-data';
import { PortfolioManifest } from '../content/schema';

const DEICTIC_FOLLOWUP_PATTERN =
  /\b(it|its|that|this|those|they|them|there|same|above|more details|tell me more|what about|elaborate|explain more|tech stack|github|repo|repository|demo|architecture)\b/i;

const CORE_TOPIC_TERMS = [
  'sgbc',
  'brain centre',
  'iit madras',
  'iitm',
  'jnv',
  'education',
  'cgpa',
  'gpa',
  'experience',
  'internship',
  'skills',
  'achievements',
  'leetcode',
  'contact',
  'email',
  'resume',
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const GENERIC_TITLE_WORDS = new Set([
  'full', 'stack', 'platform', 'system', 'systems', 'agent', 'app', 'web',
  'tool', 'tools', 'service', 'services', 'evaluation', 'based', 'role',
]);

function isExplicitTopicSwitch(query: string, manifest?: PortfolioManifest): boolean {
  const m = manifest || loadPortfolioManifest();
  const dynamicTerms = new Set<string>(CORE_TOPIC_TERMS);

  if (m.owner.shortName) dynamicTerms.add(m.owner.shortName.toLowerCase());
  if (m.owner.name) dynamicTerms.add(m.owner.name.toLowerCase());

  for (const proj of m.projects) {
    const idLower = proj.id.toLowerCase();
    dynamicTerms.add(idLower);

    const primaryTitle = proj.title.split(/\s+[—–]\s+/)[0].trim().toLowerCase();
    if (primaryTitle.length >= 3) {
      dynamicTerms.add(primaryTitle);
    }

    const firstIdSegment = idLower.split('-')[0];
    if (firstIdSegment && firstIdSegment.length >= 4 && !GENERIC_TITLE_WORDS.has(firstIdSegment)) {
      dynamicTerms.add(firstIdSegment);
    }
  }
  for (const sec of m.sections) {
    dynamicTerms.add(sec.id.toLowerCase());
  }

  const lower = query.toLowerCase();
  for (const term of dynamicTerms) {
    if (!term) continue;
    const regex = new RegExp(`\\b${escapeRegex(term)}\\b`, 'i');
    if (regex.test(lower)) {
      return true;
    }
  }
  return false;
}

export function buildRetrievalQuery(
  currentQuery: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
  manifest?: PortfolioManifest
): string {
  const trimmed = currentQuery.trim();
  if (!history || history.length === 0) return trimmed;

  // If the current message already names an explicit project/topic, search directly
  if (isExplicitTopicSwitch(trimmed, manifest)) {
    return trimmed;
  }

  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
  const looksLikeFollowup = wordCount <= 5 || DEICTIC_FOLLOWUP_PATTERN.test(trimmed);

  if (!looksLikeFollowup) {
    return trimmed;
  }

  // Gather the most recent 2 user messages (and if unavailable, recent assistant snippet)
  const recentUsers = history
    .filter((m) => m.role === 'user' && m.content.trim().length > 0)
    .slice(-2)
    .map((m) => m.content.trim());

  if (recentUsers.length > 0) {
    return `${recentUsers.join(' ')} ${trimmed}`.slice(0, 600);
  }

  const lastAssistant = [...history]
    .reverse()
    .find((m) => m.role === 'assistant' && m.content.trim().length > 0);

  if (lastAssistant) {
    return `${lastAssistant.content.slice(0, 200)} ${trimmed}`;
  }

  return trimmed;
}
