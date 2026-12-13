import { loadPortfolioManifest } from '../content/portfolio-data';
import { PortfolioManifest } from '../content/schema';

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: string;
    properties: Record<
      string,
      {
        type: string;
        description: string;
        enum?: string[];
      }
    >;
    required: string[];
  };
}

/**
 * Dynamically builds the allowlisted agent tool definitions directly from
 * the canonical `content/` portfolio manifest so newly added projects,
 * sections, or verified external links are automatically exposed to the LLM.
 */
export function getPortfolioTools(manifest?: PortfolioManifest): ToolDefinition[] {
  const m = manifest || loadPortfolioManifest();
  const ownerShort = m.owner.shortName || 'the owner';

  const sectionIds = m.sections.map((s) => s.id);
  const projectIds = m.projects.map((p) => p.id);
  const projectDescriptions = m.projects
    .map((p) => `${p.id} (${p.title})`)
    .join(', ');
  const platforms = m.externalLinks.map((l) => l.platform);

  return [
    {
      name: 'openSection',
      description: `Scrolls to and highlights a specific section in ${ownerShort}'s portfolio UI.`,
      parameters: {
        type: 'object',
        properties: {
          section: {
            type: 'string',
            description: 'The target portfolio section to view.',
            enum: sectionIds.length > 0 ? sectionIds : ['projects', 'about', 'contact'],
          },
        },
        required: ['section'],
      },
    },
    {
      name: 'openProject',
      description: `Opens an interactive deep-dive modal showing full architecture, features, and links for a specific project.${projectDescriptions ? ` Available projects: ${projectDescriptions}.` : ''}`,
      parameters: {
        type: 'object',
        properties: {
          projectId: {
            type: 'string',
            description: 'The slug identifier of the project to open.',
            ...(projectIds.length > 0 ? { enum: projectIds } : {}),
          },
        },
        required: ['projectId'],
      },
    },
    {
      name: 'openResume',
      description: `Opens or triggers the download of ${ownerShort}'s verified resume PDF.`,
      parameters: {
        type: 'object',
        properties: {},
        required: [],
      },
    },
    {
      name: 'openExternalLink',
      description: `Navigates to one of ${ownerShort}'s verified public profiles or initiates contact.`,
      parameters: {
        type: 'object',
        properties: {
          platform: {
            type: 'string',
            description: 'The platform profile to open.',
            ...(platforms.length > 0 ? { enum: platforms } : {}),
          },
        },
        required: ['platform'],
      },
    },
  ];
}

export const PORTFOLIO_TOOLS: ToolDefinition[] = getPortfolioTools();
