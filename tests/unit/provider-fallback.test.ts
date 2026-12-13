import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getAIProvider,
  getConfiguredProviders,
  isProviderConfigured,
  resolveProviderPriority,
} from '@/lib/ai/provider-factory';
import {
  FallbackLLMProvider,
  resetProviderCooldowns,
} from '@/lib/ai/fallback-provider';
import { OpenRouterProvider } from '@/lib/ai/openrouter-provider';
import { GroqProvider } from '@/lib/ai/groq-provider';
import { GeminiProvider } from '@/lib/ai/gemini-provider';
import { AIProvider } from '@/lib/ai/provider-interface';

const ORIGINAL_ENV = { ...process.env };
const ORIGINAL_FETCH = global.fetch;

async function collectSseEvents(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let raw = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    raw += decoder.decode(value, { stream: true });
  }
  const events: Array<Record<string, unknown>> = [];
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (trimmed.startsWith('data: ')) {
      events.push(JSON.parse(trimmed.slice(6)) as Record<string, unknown>);
    }
  }
  return events;
}

function makeSseStream(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const c of chunks) {
        controller.enqueue(encoder.encode(c));
      }
      controller.close();
    },
  });
}

beforeEach(() => {
  resetProviderCooldowns();
});

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  global.fetch = ORIGINAL_FETCH;
  vi.restoreAllMocks();
});

describe('Provider Priority Resolution & Configuration', () => {
  it('resolves default priority order groq -> gemini -> openrouter', () => {
    delete process.env.AI_PROVIDER;
    delete process.env.AI_PROVIDER_PRIORITY;
    expect(resolveProviderPriority(process.env)).toEqual([
      'groq',
      'gemini',
      'openrouter',
    ]);
  });

  it('respects AI_PROVIDER=mock isolation even when live keys and priority exist', () => {
    process.env.AI_PROVIDER = 'mock';
    process.env.AI_PROVIDER_PRIORITY = 'groq,gemini,openrouter';
    process.env.GROQ_API_KEY = 'gsk_test';
    process.env.GEMINI_API_KEY = 'gem_test';

    const provider = getAIProvider();
    expect(provider.name).toBe('mock');
  });

  it('respects custom AI_PROVIDER_PRIORITY and legacy AI_PROVIDER primary override', () => {
    delete process.env.AI_PROVIDER;
    process.env.AI_PROVIDER_PRIORITY = 'openrouter, groq';
    expect(resolveProviderPriority(process.env)).toEqual([
      'openrouter',
      'groq',
    ]);

    delete process.env.AI_PROVIDER_PRIORITY;
    process.env.AI_PROVIDER = 'gemini';
    expect(resolveProviderPriority(process.env)).toEqual([
      'gemini',
      'groq',
      'openrouter',
    ]);
  });

  it('skips providers with missing or whitespace-only API keys', () => {
    delete process.env.AI_PROVIDER;
    process.env.AI_PROVIDER_PRIORITY = 'groq,gemini,openrouter';
    process.env.GROQ_API_KEY = '   ';
    process.env.GEMINI_API_KEY = 'gem_live_key';
    process.env.OPENROUTER_API_KEY = '';

    expect(isProviderConfigured('groq', process.env)).toBe(false);
    expect(isProviderConfigured('gemini', process.env)).toBe(true);
    expect(isProviderConfigured('openrouter', process.env)).toBe(false);

    const configured = getConfiguredProviders(process.env);
    expect(configured.map((p) => p.name)).toEqual(['gemini']);

    process.env.OPENROUTER_API_KEY = 'or_live_key';
    expect(isProviderConfigured('openrouter', process.env)).toBe(true);
    expect(getConfiguredProviders(process.env).map((p) => p.name)).toEqual([
      'gemini',
      'openrouter',
    ]);
  });
});

describe('OpenRouter & OpenAI-Compatible Headers, Endpoints, and Tool Calling', () => {
  it('sends OpenRouter headers and parses streamed tool calls', async () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://afsar-ai.vercel.app';
    let capturedUrl = '';
    let capturedHeaders: Record<string, string> = {};
    let capturedBody: Record<string, unknown> = {};

    global.fetch = vi.fn(async (url, init) => {
      capturedUrl = String(url);
      capturedHeaders = (init?.headers || {}) as Record<string, string>;
      capturedBody = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;

      return new Response(
        makeSseStream([
          `data: ${JSON.stringify({ choices: [{ delta: { content: 'Opening project. ' } }] })}\n\n`,
          `data: ${JSON.stringify({
            choices: [
              {
                delta: {
                  tool_calls: [
                    {
                      index: 0,
                      function: {
                        name: 'openProject',
                        arguments: '{"projectId":"redactvision-agent"}',
                      },
                    },
                  ],
                },
              },
            ],
          })}\n\n`,
          'data: [DONE]\n\n',
        ]),
        { status: 200 }
      );
    }) as typeof fetch;

    const openRouter = new OpenRouterProvider('or-test-key', 'openrouter/free');
    const stream = await openRouter.generateStream([{ role: 'user', content: 'Open RedactVision' }]);
    const events = await collectSseEvents(stream);

    expect(capturedUrl).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(capturedHeaders.Authorization).toBe('Bearer or-test-key');
    expect(capturedHeaders['HTTP-Referer']).toBe('https://afsar-ai.vercel.app');
    expect(capturedHeaders['X-Title']).toBe('Afsar AI Portfolio');
    expect(capturedBody.model).toBe('openrouter/free');
    expect(events.some((e) => e.type === 'text')).toBe(true);
    expect(
      events.some(
        (e) =>
          e.type === 'tool_call' &&
          (e.toolCall as { name: string })?.name === 'openProject'
      )
    ).toBe(true);
  });

  it('supports custom OpenRouter base URL and omits tools when explicitly empty', async () => {
    let capturedUrl = '';
    let capturedBody: Record<string, unknown> = {};

    global.fetch = vi.fn(async (url, init) => {
      capturedUrl = String(url);
      capturedBody = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
      return new Response(
        makeSseStream([
          `data: ${JSON.stringify({ choices: [{ delta: { content: 'OpenRouter clean text' } }] })}\n\n`,
          'data: [DONE]\n\n',
        ]),
        { status: 200 }
      );
    }) as typeof fetch;

    const openRouter = new OpenRouterProvider(
      'or-secret',
      'openrouter/free',
      'https://openrouter.ai/api/v1/'
    );
    const stream = await openRouter.generateStream([{ role: 'user', content: 'Summarize' }], {
      tools: [],
    });
    const events = await collectSseEvents(stream);

    expect(capturedUrl).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(capturedBody.model).toBe('openrouter/free');
    expect(capturedBody.tools).toBeUndefined();
    expect(events.find((e) => e.type === 'text')?.content).toBe('OpenRouter clean text');
  });
});

describe('FallbackLLMProvider Failover, Streaming Safety, and Cooldowns', () => {
  it('automatically fails over across groq (429) -> gemini (500) -> openrouter (200)', async () => {
    const callOrder: string[] = [];

    global.fetch = vi.fn(async (url) => {
      const u = String(url);
      if (u.includes('api.groq.com')) {
        callOrder.push('groq');
        return new Response('Rate limit exceeded', { status: 429 });
      }
      if (u.includes('generativelanguage.googleapis.com')) {
        callOrder.push('gemini');
        return new Response('Upstream error', { status: 500 });
      }
      if (u.includes('openrouter.ai')) {
        callOrder.push('openrouter');
        return new Response(
          makeSseStream([
            `data: ${JSON.stringify({ choices: [{ delta: { content: 'Recovered via OpenRouter!' } }] })}\n\n`,
            'data: [DONE]\n\n',
          ]),
          { status: 200 }
        );
      }
      throw new Error(`Unexpected URL: ${u}`);
    }) as typeof fetch;

    const fallback = new FallbackLLMProvider([
      new GroqProvider('gsk-key'),
      new GeminiProvider('gem-key'),
      new OpenRouterProvider('or-key'),
    ]);

    const stream = await fallback.generateStream([{ role: 'user', content: 'Who is Afsar?' }]);
    const events = await collectSseEvents(stream);

    expect(callOrder).toEqual(['groq', 'gemini', 'openrouter']);
    expect(fallback.lastUsedProvider).toBe('openrouter');
    expect(events.find((e) => e.type === 'text')?.content).toBe('Recovered via OpenRouter!');
  });

  it('fails over cleanly when upstream returns HTTP 200 with SSE error frame before content', async () => {
    const callOrder: string[] = [];

    global.fetch = vi.fn(async (url) => {
      const u = String(url);
      if (u.includes('api.groq.com')) {
        callOrder.push('groq');
        return new Response(
          makeSseStream([
            `data: ${JSON.stringify({ error: { message: 'Quota exceeded', code: 402 } })}\n\n`,
          ]),
          { status: 200 }
        );
      }
      if (u.includes('openrouter.ai')) {
        callOrder.push('openrouter');
        return new Response(
          makeSseStream([
            `data: ${JSON.stringify({ choices: [{ delta: { content: 'Stream-safe fallback OK' } }] })}\n\n`,
            'data: [DONE]\n\n',
          ]),
          { status: 200 }
        );
      }
      throw new Error(`Unexpected URL: ${u}`);
    }) as typeof fetch;

    const fallback = new FallbackLLMProvider([
      new GroqProvider('gsk-key'),
      new OpenRouterProvider('or-key'),
    ]);

    const stream = await fallback.generateStream([{ role: 'user', content: 'Projects?' }]);
    const events = await collectSseEvents(stream);

    expect(callOrder).toEqual(['groq', 'openrouter']);
    expect(fallback.lastUsedProvider).toBe('openrouter');
    expect(events.find((e) => e.type === 'text')?.content).toBe('Stream-safe fallback OK');
  });

  it('fails over when a provider times out', async () => {
    global.fetch = vi.fn(async (url, init) => {
      const u = String(url);
      if (u.includes('api.groq.com')) {
        return await new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const abortErr = new Error('The operation was aborted');
            abortErr.name = 'AbortError';
            reject(abortErr);
          });
        });
      }
      return new Response(
        makeSseStream([
          `data: ${JSON.stringify({ choices: [{ delta: { content: 'OpenRouter after timeout' } }] })}\n\n`,
          'data: [DONE]\n\n',
        ]),
        { status: 200 }
      );
    }) as typeof fetch;

    const slowGroq = new (class extends GroqProvider {
      constructor() {
        super('gsk-key');
        (this as unknown as { timeoutMs: number }).timeoutMs = 30;
      }
    })();

    const fallback = new FallbackLLMProvider([
      slowGroq,
      new OpenRouterProvider('or-key'),
    ]);

    const stream = await fallback.generateStream([{ role: 'user', content: 'Hello' }]);
    const events = await collectSseEvents(stream);
    expect(fallback.lastUsedProvider).toBe('openrouter');
    expect(events.find((e) => e.type === 'text')?.content).toBe('OpenRouter after timeout');
  });

  it('skips providers in cooldown, recovers after cooldown expires, and uses last-resort recovery if all are in cooldown', async () => {
    let clock = 10_000;
    const store = new Map();

    let primaryCalls = 0;
    let secondaryCalls = 0;
    let primaryShouldFail = true;
    let secondaryShouldFail = false;

    const primary: AIProvider = {
      name: 'groq',
      async generateStream() {
        primaryCalls++;
        if (primaryShouldFail) {
          throw new Error('429 rate limited');
        }
        return makeSseStream([`data: ${JSON.stringify({ type: 'text', content: 'Primary OK' })}\n\n`]);
      },
    };

    const secondary: AIProvider = {
      name: 'gemini',
      async generateStream() {
        secondaryCalls++;
        if (secondaryShouldFail) {
          throw new Error('503 unavailable');
        }
        return makeSseStream([`data: ${JSON.stringify({ type: 'text', content: 'Secondary OK' })}\n\n`]);
      },
    };

    const fallback = new FallbackLLMProvider([primary, secondary], {
      cooldownMs: 60_000,
      cooldownStore: store,
      now: () => clock,
    });

    // Request 1: primary fails -> secondary succeeds, primary enters 60s cooldown
    await fallback.generateStream([{ role: 'user', content: 'Hi' }]);
    expect(primaryCalls).toBe(1);
    expect(secondaryCalls).toBe(1);
    expect(fallback.lastUsedProvider).toBe('gemini');

    // Request 2 (10s later): primary is skipped straight to secondary!
    clock += 10_000;
    await fallback.generateStream([{ role: 'user', content: 'Hi again' }]);
    expect(primaryCalls).toBe(1);
    expect(secondaryCalls).toBe(2);

    // Request 3 (when BOTH are in cooldown): primary recovers and clears cooldown on last-resort attempt!
    secondaryShouldFail = true;
    await expect(fallback.generateStream([{ role: 'user', content: 'Trigger 2nd fail' }])).rejects.toThrow();
    expect(store.has('gemini')).toBe(true);

    primaryShouldFail = false;
    await fallback.generateStream([{ role: 'user', content: 'Last resort' }]);
    expect(fallback.lastUsedProvider).toBe('groq');
    expect(store.has('groq')).toBe(false);

    // Request 4 (after cooldown expires naturally)
    clock += 70_000;
    await fallback.generateStream([{ role: 'user', content: 'Recovered' }]);
    expect(fallback.lastUsedProvider).toBe('groq');
  });
});
