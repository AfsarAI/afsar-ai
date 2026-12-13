/**
 * Shared metadata, human-readable labels, and concise fallback summaries
 * for all allowlisted agentic portfolio tools.
 *
 * Dynamically resolves project titles, section labels, and external link labels
 * from the canonical generated `data/portfolio-manifest.json` (and/or an
 * explicit manifest passed at runtime) with zero hardcoded portfolio data.
 */

import defaultManifestJson from '../../../data/portfolio-manifest.json';
import type { PortfolioManifest } from '../content/schema';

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

const defaultManifest = defaultManifestJson as unknown as PortfolioManifest;

function titleCaseSlug(slug: string): string {
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatPlatformLabel(platform: string, manifest: PortfolioManifest): string {
  if (platform === 'email') return 'Email Composer';
  const found = manifest.externalLinks.find((l) => l.platform === platform);
  if (found) {
    if (found.url.startsWith('mailto:')) return found.label;
    if (/profile$/i.test(found.label)) return found.label;
    return `${found.label} Profile`;
  }
  return `${titleCaseSlug(platform)} Profile`;
}

/**
 * Derives rich display and summary metadata for any allowlisted tool call.
 */
export function getToolCallMetadata(
  toolCall: ToolCallPayload,
  manifest: PortfolioManifest = defaultManifest
): ToolCallMetadata {
  const { name, arguments: rawArgs } = toolCall;
  const args = rawArgs ?? {};
  const ownerShort = manifest.owner?.shortName || 'Afsar';

  switch (name) {
    case 'openProject': {
      const projectId = typeof args.projectId === 'string' ? args.projectId : '';
      const matched = manifest.projects.find((p) => p.id === projectId);
      const targetLabel =
        matched?.title || (projectId ? titleCaseSlug(projectId) : 'Project Details');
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
      const matched = manifest.sections.find((s) => s.id === section);
      const targetLabel = matched?.label || titleCaseSlug(section);
      return {
        name,
        arguments: args,
        targetLabel,
        label: `Navigated to ${targetLabel} section`,
        actionButtonLabel: 'Go to Section',
        summaryText: `I've navigated to the **${targetLabel}** section of ${ownerShort}'s portfolio.`,
      };
    }

    case 'openResume': {
      return {
        name,
        arguments: args,
        targetLabel: 'Verified Resume (PDF)',
        label: 'Opened Verified Resume (PDF)',
        actionButtonLabel: 'Open Resume PDF',
        summaryText: `I've opened ${ownerShort}'s verified **Resume (PDF)** in a new tab.`,
      };
    }

    case 'openExternalLink': {
      const platform = typeof args.platform === 'string' ? args.platform : 'github';
      const targetLabel = formatPlatformLabel(platform, manifest);
      return {
        name,
        arguments: args,
        targetLabel,
        label: `Opened ${targetLabel}`,
        actionButtonLabel: 'Open Link',
        summaryText: `I've opened ${ownerShort}'s **${targetLabel}** for you.`,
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
export function buildToolFallbackSummary(
  toolCalls: ToolCallPayload[],
  manifest: PortfolioManifest = defaultManifest
): string {
  if (!toolCalls || toolCalls.length === 0) return '';
  if (toolCalls.length === 1) {
    return getToolCallMetadata(toolCalls[0], manifest).summaryText;
  }
  const labels = toolCalls.map(
    (tc) => `**${getToolCallMetadata(tc, manifest).targetLabel}**`
  );
  return `I've completed those portfolio actions for you: ${labels.join(', ')}.`;
}
