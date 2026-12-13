import { AIProvider, ChatMessage, GenerateStreamOptions } from './provider-interface';
import { ProviderError, normalizeToProviderError } from './provider-error';

export interface CooldownEntry {
  until: number;
  reason: string;
}

export interface FallbackProviderOptions {
  cooldownMs?: number;
  cooldownStore?: Map<string, CooldownEntry>;
  now?: () => number;
}

const DEFAULT_COOLDOWN_MS = 60_000;

const globalCooldownStore = new Map<string, CooldownEntry>();

export function getConfiguredCooldownMs(): number {
  const raw = process.env.AI_PROVIDER_COOLDOWN_MS;
  if (!raw) return DEFAULT_COOLDOWN_MS;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_COOLDOWN_MS;
}

export function resetProviderCooldowns(): void {
  globalCooldownStore.clear();
}

export function getProviderCooldownSnapshot(): Record<string, CooldownEntry> {
  const now = Date.now();
  const snapshot: Record<string, CooldownEntry> = {};
  for (const [k, v] of globalCooldownStore.entries()) {
    if (v.until > now) {
      snapshot[k] = { ...v };
    }
  }
  return snapshot;
}

/**
 * Resilient multi-provider wrapper that attempts configured LLM providers
 * in priority order, skips providers currently in cooldown, fails over
 * cleanly before committing HTTP streams, and falls back to last-resort
 * recovery if every provider is in cooldown.
 */
export class FallbackLLMProvider implements AIProvider {
  public readonly name: string;
  public readonly providers: AIProvider[];
  public lastUsedProvider: string | null = null;
  private readonly cooldownMs: number;
  private readonly cooldownStore: Map<string, CooldownEntry>;
  private readonly now: () => number;

  constructor(providers: AIProvider[], options?: FallbackProviderOptions) {
    if (!providers || providers.length === 0) {
      throw new Error('FallbackLLMProvider requires at least one provider');
    }
    this.providers = providers;
    this.name =
      providers.length === 1
        ? providers[0].name
        : `fallback(${providers.map((p) => p.name).join('->')})`;
    this.cooldownMs = options?.cooldownMs ?? getConfiguredCooldownMs();
    this.cooldownStore = options?.cooldownStore ?? globalCooldownStore;
    this.now = options?.now ?? (() => Date.now());
  }

  public async generateStream(
    messages: ChatMessage[],
    options?: GenerateStreamOptions
  ): Promise<ReadableStream<Uint8Array>> {
    const currentNow = this.now();
    const healthy: AIProvider[] = [];
    const coolingDown: AIProvider[] = [];

    for (const provider of this.providers) {
      const entry = this.cooldownStore.get(provider.name);
      if (entry && entry.until > currentNow) {
        coolingDown.push(provider);
      } else {
        if (entry) this.cooldownStore.delete(provider.name);
        healthy.push(provider);
      }
    }

    if (coolingDown.length > 0 && healthy.length > 0) {
      console.info(
        `[AI Fallback] Skipping providers in cooldown: ${coolingDown.map((p) => p.name).join(', ')}`
      );
    }

    // Try healthy providers first; if all are in cooldown or fail, attempt coolingDown as last resort
    const attemptOrder = [...healthy, ...coolingDown];
    const failures: string[] = [];
    const failedOverFrom: string[] = [];
    let lastError: ProviderError | undefined;

    for (const provider of attemptOrder) {
      const isLastResort = coolingDown.includes(provider);
      if (isLastResort && healthy.length === 0 && failedOverFrom.length === 0) {
        console.warn(
          `[AI Fallback] All providers in cooldown; attempting last-resort recovery via "${provider.name}".`
        );
      }

      try {
        const stream = await provider.generateStream(messages, options);
        this.cooldownStore.delete(provider.name);
        this.lastUsedProvider = provider.name;

        if (failedOverFrom.length > 0) {
          console.info(
            `[AI Fallback] Succeeded with "${provider.name}" after failover from [${failedOverFrom.join(', ')}].`
          );
        } else {
          console.info(`[AI Provider] Served request via "${provider.name}".`);
        }

        return stream;
      } catch (err) {
        const normalized = normalizeToProviderError(provider.name, err);
        lastError = normalized;
        failedOverFrom.push(provider.name);
        failures.push(`${provider.name}: ${normalized.message}`);

        console.warn(
          `[AI Provider Failure] provider="${provider.name}" status=${normalized.statusCode ?? 'network'} retryable=${normalized.retryable} reason="${normalized.message}"`
        );

        if (normalized.triggersCooldown && this.cooldownMs > 0) {
          this.cooldownStore.set(provider.name, {
            until: this.now() + this.cooldownMs,
            reason: normalized.message,
          });
        }

        if (!normalized.retryable) {
          throw normalized;
        }
      }
    }

    throw new ProviderError({
      provider: this.name,
      statusCode: lastError?.statusCode || 503,
      message: `All configured AI providers failed (${failures.join(' | ')})`,
      retryable: false,
      triggersCooldown: false,
      cause: lastError,
    });
  }
}
