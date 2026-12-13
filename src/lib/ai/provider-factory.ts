import { AIProvider } from './provider-interface';
import { GroqProvider } from './groq-provider';
import { GeminiProvider } from './gemini-provider';
import { OpenRouterProvider } from './openrouter-provider';
import { MockProvider } from './mock-provider';
import { FallbackLLMProvider } from './fallback-provider';

export type LiveProviderName = 'groq' | 'gemini' | 'openrouter';
export type ProviderName = LiveProviderName | 'mock';

export const DEFAULT_PROVIDER_PRIORITY: readonly LiveProviderName[] = [
  'groq',
  'gemini',
  'openrouter',
];

const VALID_PROVIDER_NAMES = new Set<string>([
  'groq',
  'gemini',
  'openrouter',
  'mock',
]);

export function isProviderConfigured(
  name: ProviderName,
  env: NodeJS.ProcessEnv = process.env
): boolean {
  switch (name) {
    case 'groq':
      return Boolean(env.GROQ_API_KEY?.trim());
    case 'gemini':
      return Boolean(env.GEMINI_API_KEY?.trim());
    case 'openrouter':
      return Boolean(env.OPENROUTER_API_KEY?.trim());
    case 'mock':
      return true;
    default:
      return false;
  }
}

/**
 * Resolves the ordered provider priority list from environment configuration:
 * 1. Explicit `AI_PROVIDER=mock` forces offline `MockProvider` (for CI / evals).
 * 2. Explicit `AI_PROVIDER_PRIORITY` (comma-separated) defines exact order.
 * 3. Explicit `AI_PROVIDER` (live provider) puts that provider first, followed by defaults.
 * 4. Otherwise uses DEFAULT_PROVIDER_PRIORITY (`groq,gemini,openrouter`).
 */
export function resolveProviderPriority(
  env: NodeJS.ProcessEnv = process.env
): ProviderName[] {
  const chosen = env.AI_PROVIDER?.trim().toLowerCase();
  if (chosen === 'mock') {
    return ['mock'];
  }

  const rawPriority = env.AI_PROVIDER_PRIORITY?.trim();
  if (rawPriority) {
    const parsed = rawPriority
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s): s is ProviderName => VALID_PROVIDER_NAMES.has(s));

    const deduped: ProviderName[] = [];
    for (const p of parsed) {
      if (!deduped.includes(p)) deduped.push(p);
    }
    if (deduped.length > 0) {
      return deduped;
    }
  }

  if (chosen && VALID_PROVIDER_NAMES.has(chosen)) {
    const primary = chosen as LiveProviderName;
    return [
      primary,
      ...DEFAULT_PROVIDER_PRIORITY.filter((p) => p !== primary),
    ];
  }

  return [...DEFAULT_PROVIDER_PRIORITY];
}

function instantiateProvider(name: ProviderName): AIProvider {
  switch (name) {
    case 'groq':
      return new GroqProvider();
    case 'gemini':
      return new GeminiProvider();
    case 'openrouter':
      return new OpenRouterProvider();
    case 'mock':
      return new MockProvider();
  }
}

export function getConfiguredProviders(
  env: NodeJS.ProcessEnv = process.env
): AIProvider[] {
  const priority = resolveProviderPriority(env);
  if (priority.length === 1 && priority[0] === 'mock') {
    return [new MockProvider()];
  }

  const configured = priority
    .filter((name) => isProviderConfigured(name, env))
    .map((name) => instantiateProvider(name));

  return configured.length > 0 ? configured : [new MockProvider()];
}

export function getAIProvider(): AIProvider {
  const providers = getConfiguredProviders(process.env);
  if (providers.length === 1 && providers[0].name === 'mock') {
    return providers[0];
  }
  return new FallbackLLMProvider(providers);
}
