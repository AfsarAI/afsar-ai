import { z } from 'zod';
import { loadPortfolioManifest } from '../content/portfolio-data';
import { PortfolioManifest, isSafeHttpOrMailOrRelativeUrl } from '../content/schema';

export type ValidatedToolCall =
  | { name: 'openSection'; arguments: { section: string } }
  | { name: 'openProject'; arguments: { projectId: string } }
  | { name: 'openResume'; arguments: Record<string, never> }
  | { name: 'openExternalLink'; arguments: { platform: string } };

function buildEnumSchema(values: string[], fieldName: string) {
  if (values.length === 0) {
    return z.never({ errorMap: () => ({ message: `No allowlisted ${fieldName} available` }) });
  }
  const [first, ...rest] = values;
  return z.enum([first, ...rest]);
}

export function validateToolCall(
  name: string,
  rawArgs: unknown,
  manifest?: PortfolioManifest
): { valid: boolean; call?: ValidatedToolCall; error?: string } {
  try {
    const m = manifest || loadPortfolioManifest();
    const argsObj = typeof rawArgs === 'string' ? JSON.parse(rawArgs) : rawArgs || {};

    const sectionIds = m.sections.map((s) => s.id);
    const projectIds = m.projects.map((p) => p.id);
    const safePlatforms = m.externalLinks
      .filter((l) => isSafeHttpOrMailOrRelativeUrl(l.url))
      .map((l) => l.platform);

    switch (name) {
      case 'openSection': {
        const schema = z.object({ section: buildEnumSchema(sectionIds, 'section') });
        const validated = schema.parse(argsObj);
        return { valid: true, call: { name: 'openSection', arguments: validated } };
      }
      case 'openProject': {
        const schema = z.object({ projectId: buildEnumSchema(projectIds, 'projectId') });
        const validated = schema.parse(argsObj);
        return { valid: true, call: { name: 'openProject', arguments: validated } };
      }
      case 'openResume': {
        z.object({}).optional().parse(argsObj);
        return { valid: true, call: { name: 'openResume', arguments: {} } };
      }
      case 'openExternalLink': {
        const schema = z.object({ platform: buildEnumSchema(safePlatforms, 'platform') });
        const validated = schema.parse(argsObj);
        return { valid: true, call: { name: 'openExternalLink', arguments: validated } };
      }
      default:
        return { valid: false, error: `Unauthorized or unrecognized tool: ${name}` };
    }
  } catch (err) {
    return {
      valid: false,
      error: `Invalid arguments for tool ${name}: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
