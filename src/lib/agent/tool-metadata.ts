/**
 * Shared metadata, human-readable labels, and concise fallback summaries
 * for all allowlisted agentic portfolio tools.
 *
 * Used by both server AI providers (when an LLM emits a tool call with empty
 * text) and client UI components (action confirmation cards, persistence, and
 * re-trigger controls).
 */

export interface ToolCallPayload {
  name: string;
  arguments: Record<string, unknown>;
}

export interface ToolCallMetadata extends ToolCallPayload {
  label: string;
  targetLabel: string;
  actionButtonLabel: string;
  summaryText: string;
}

const PROJECT_TITLES: Record<string, string> = {
  'redactvision-agent': 'RedactVision Agent',
  stroke2d: 'Stroke2D',
  'civic-services-platform': 'Civic Services Platform',
  quizmaster: 'QuizMaster',
};

const SECTION_TITLES: Record<string, string> = {
  about: 'About',
  projects: 'Projects',
  experience: 'Experience',
  education: 'Education',
  skills: 'Skills',
  achievements: 'Achievements',
  contact: 'Contact',
};

const PLATFORM_TITLES: Record<string, string> = {
  github: 'GitHub Profile',
  linkedin: 'LinkedIn Profile',
  leetcode: 'LeetCode Profile',
  email: 'Email Composer',
};

function titleCaseSlug(slug: string): string {
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/**
 * Derives rich display and summary metadata for any allowlisted tool call.
 */
export function getToolCallMetadata(toolCall: ToolCallPayload): ToolCallMetadata {
  const { name, arguments: rawArgs } = toolCall;
  const args = rawArgs ?? {};

  switch (name) {
    case 'openProject': {
      const projectId = typeof args.projectId === 'string' ? args.projectId : '';
      const targetLabel =
        PROJECT_TITLES[projectId] ?? (projectId ? titleCaseSlug(projectId) : 'Project Details');
      return {
        name,
        arguments: args,
        targetLabel,
        label: `Opened project: ${targetLabel}`,
        actionButtonLabel: 'View Project',
        summaryText: `I've opened the **${targetLabel}** project deep-dive and architecture view for you.`,
      };
    }

    case 'openSection': {
      const section = typeof args.section === 'string' ? args.section : 'projects';
      const targetLabel = SECTION_TITLES[section] ?? titleCaseSlug(section);
      return {
        name,
        arguments: args,
        targetLabel,
        label: `Navigated to ${targetLabel} section`,
        actionButtonLabel: 'Go to Section',
        summaryText: `I've navigated to the **${targetLabel}** section of Afsar's portfolio.`,
      };
    }

    case 'openResume': {
      return {
        name,
        arguments: args,
        targetLabel: 'Verified Resume (PDF)',
        label: 'Opened Verified Resume (PDF)',
        actionButtonLabel: 'Open Resume PDF',
        summaryText: `I've opened Afsar's verified **Resume (PDF)** in a new tab.`,
      };
    }

    case 'openExternalLink': {
      const platform = typeof args.platform === 'string' ? args.platform : 'github';
      const targetLabel = PLATFORM_TITLES[platform] ?? titleCaseSlug(platform);
      return {
        name,
        arguments: args,
        targetLabel,
        label: `Opened ${targetLabel}`,
        actionButtonLabel: 'Open Link',
        summaryText: `I've opened Afsar's **${targetLabel}** for you.`,
      };
    }

    default: {
      const fallbackName = titleCaseSlug(name || 'action');
      return {
        name,
        arguments: args,
        targetLabel: fallbackName,
        label: `Executed action: ${fallbackName}`,
        actionButtonLabel: 'Run Again',
        summaryText: `I've executed the **${fallbackName}** portfolio action.`,
      };
    }
  }
}

/**
 * Generates a concise fallback assistant message when one or more tool calls
 * were executed without accompanying LLM text.
 */
export function buildToolFallbackSummary(toolCalls: ToolCallPayload[]): string {
  if (!toolCalls || toolCalls.length === 0) return '';
  if (toolCalls.length === 1) {
    return getToolCallMetadata(toolCalls[0]).summaryText;
  }
  const labels = toolCalls.map((tc) => `**${getToolCallMetadata(tc).targetLabel}**`);
  return `I've completed those portfolio actions for you: ${labels.join(', ')}.`;
}
