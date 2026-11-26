/**
 * Builds an enriched RAG retrieval query for multi-turn conversations.
 *
 * When a visitor asks an anaphoric/follow-up question (e.g. "What tech stack
 * did he use in that project?" or "Open its GitHub repo"), standalone BM25
 * search lacks the referenced project/topic keyword from earlier turns.
 * This helper selectively prepends recent user context ONLY for follow-ups,
 * without polluting explicit new-topic queries.
 */

const DEICTIC_FOLLOWUP_PATTERN =
  /\b(it|its|that|this|those|they|them|there|same|above|more details|tell me more|what about|elaborate|explain more|tech stack|github|repo|repository|demo|architecture)\b/i;

const EXPLICIT_TOPIC_PATTERN =
  /\b(redactvision|stroke2d|civic|quizmaster|sgbc|brain centre|iit madras|jnv|education|cgpa|gpa|experience|internship|skills|achievements|leetcode|contact|email|resume|who is afsar)\b/i;

export function buildRetrievalQuery(
  currentQuery: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }>
): string {
  const trimmed = currentQuery.trim();
  if (!history || history.length === 0) return trimmed;

  // If the current message already names an explicit project/topic, search directly
  if (EXPLICIT_TOPIC_PATTERN.test(trimmed)) {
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
