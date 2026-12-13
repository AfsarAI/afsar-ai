import { AIProvider, ChatMessage, GenerateStreamOptions } from './provider-interface';
import { getPortfolioTools } from '../agent/tools';
import { validateToolCall } from '../agent/tool-validator';
import { buildToolFallbackSummary, ToolCallPayload } from '../agent/tool-metadata';
import { loadPortfolioManifest } from '../content/portfolio-data';
import { ProviderError, normalizeToProviderError } from './provider-error';

export interface OpenAICompatibleConfig {
  name: string;
  apiKey: string;
  model: string;
  baseUrl: string;
  extraHeaders?: Record<string, string>;
  timeoutMs?: number;
  missingConfigMessage?: string;
}

const DEFAULT_PROVIDER_TIMEOUT_MS = 15_000;

export function getConfiguredProviderTimeoutMs(): number {
  const raw = process.env.AI_PROVIDER_TIMEOUT_MS;
  if (!raw) return DEFAULT_PROVIDER_TIMEOUT_MS;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 1000 ? parsed : DEFAULT_PROVIDER_TIMEOUT_MS;
}

/**
 * Reusable OpenAI-compatible Chat Completions streaming provider.
 * Supports Groq and OpenRouter with:
 * - Strict request/first-chunk timeout via AbortController
 * - Streaming-safe pre-read validation (fails over before committing HTTP stream)
 * - Dynamic allowlisted tool calling & tool-only fallback summaries
 */
export class OpenAICompatibleProvider implements AIProvider {
  public readonly name: string;
  protected readonly apiKey: string;
  protected readonly model: string;
  protected readonly baseUrl: string;
  protected readonly extraHeaders: Record<string, string>;
  protected readonly timeoutMs: number;
  protected readonly missingConfigMessage: string;

  constructor(config: OpenAICompatibleConfig) {
    this.name = config.name;
    this.apiKey = config.apiKey.trim();
    this.model = config.model.trim();
    this.baseUrl = config.baseUrl.trim().replace(/\/+$/, '');
    this.extraHeaders = config.extraHeaders || {};
    this.timeoutMs = config.timeoutMs ?? getConfiguredProviderTimeoutMs();
    this.missingConfigMessage =
      config.missingConfigMessage || `${config.name} API key or base URL is not configured`;
  }

  public isConfigured(): boolean {
    return Boolean(this.apiKey && this.baseUrl && this.model);
  }

  public async generateStream(
    messages: ChatMessage[],
    options?: GenerateStreamOptions
  ): Promise<ReadableStream<Uint8Array>> {
    if (!this.isConfigured()) {
      throw new ProviderError({
        provider: this.name,
        statusCode: 503,
        message: this.missingConfigMessage,
        retryable: true,
        triggersCooldown: false,
      });
    }

    const manifest = loadPortfolioManifest();
    const rawTools = options?.tools !== undefined ? options.tools : getPortfolioTools(manifest);
    const formattedTools = rawTools.map((t) => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      },
    }));

    const endpoint = this.baseUrl.endsWith('/chat/completions')
      ? this.baseUrl
      : `${this.baseUrl}/chat/completions`;

    const abortController = new AbortController();
    const timeoutId = setTimeout(() => abortController.abort(), this.timeoutMs);

    let response: Response;
    try {
      const requestBody: Record<string, unknown> = {
        model: this.model,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
        stream: true,
        temperature: options?.temperature ?? 0.1,
      };
      if (formattedTools.length > 0) {
        requestBody.tools = formattedTools;
        requestBody.tool_choice = 'auto';
      }

      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          ...this.extraHeaders,
        },
        body: JSON.stringify(requestBody),
        signal: abortController.signal,
      });
    } catch (err) {
      clearTimeout(timeoutId);
      throw normalizeToProviderError(this.name, err);
    }

    if (!response.ok) {
      clearTimeout(timeoutId);
      const errText = await response.text().catch(() => '');
      throw new ProviderError({
        provider: this.name,
        statusCode: response.status,
        message: `${this.name} API error (${response.status}): ${errText}`,
      });
    }

    const reader = response.body?.getReader();
    if (!reader) {
      clearTimeout(timeoutId);
      throw new ProviderError({
        provider: this.name,
        statusCode: 502,
        message: `Failed to get readable stream from ${this.name} response`,
      });
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    let buffer = '';
    let accumulatedText = '';
    const accumulatedToolCalls: Array<{ name: string; argsString: string }> = [];
    const pendingEvents: Uint8Array[] = [];

    const parseSseLine = (line: string): { hasDelta: boolean; doneSignal: boolean } => {
      const trimmed = line.trim();
      if (!trimmed) return { hasDelta: false, doneSignal: false };
      if (trimmed === 'data: [DONE]') return { hasDelta: false, doneSignal: true };
      if (!trimmed.startsWith('data: ')) return { hasDelta: false, doneSignal: false };

      let json: Record<string, unknown>;
      try {
        json = JSON.parse(trimmed.slice(6)) as Record<string, unknown>;
      } catch {
        return { hasDelta: false, doneSignal: false };
      }

      // Detect upstream SSE error frame even on HTTP 200
      if (json.error && typeof json.error === 'object') {
        const errObj = json.error as { message?: string; code?: number; status?: number };
        const code =
          typeof errObj.code === 'number'
            ? errObj.code
            : typeof errObj.status === 'number'
            ? errObj.status
            : 502;
        throw new ProviderError({
          provider: this.name,
          statusCode: code,
          message: `${this.name} stream error: ${errObj.message || JSON.stringify(errObj)}`,
        });
      }

      const choices = Array.isArray(json.choices) ? json.choices : [];
      const delta = (choices[0] as { delta?: Record<string, unknown> } | undefined)?.delta;
      let hasDelta = false;

      if (delta && typeof delta.content === 'string' && delta.content.length > 0) {
        accumulatedText += delta.content;
        const payload = JSON.stringify({ type: 'text', content: delta.content });
        pendingEvents.push(encoder.encode(`data: ${payload}\n\n`));
        hasDelta = true;
      }

      if (delta && Array.isArray(delta.tool_calls)) {
        for (const tc of delta.tool_calls as Array<{
          index?: number;
          function?: { name?: string; arguments?: string };
        }>) {
          const idx = tc.index ?? 0;
          if (!accumulatedToolCalls[idx]) {
            accumulatedToolCalls[idx] = {
              name: tc.function?.name || '',
              argsString: tc.function?.arguments || '',
            };
          } else {
            if (tc.function?.name) accumulatedToolCalls[idx].name += tc.function.name;
            if (tc.function?.arguments) accumulatedToolCalls[idx].argsString += tc.function.arguments;
          }
          hasDelta = true;
        }
      }

      return { hasDelta, doneSignal: false };
    };

    // Streaming-safe pre-read: verify at least one meaningful delta arrives before committing stream
    let upstreamEndedEarly = false;
    try {
      let gotFirstMeaningfulDelta = false;
      while (!gotFirstMeaningfulDelta) {
        const { done, value } = await reader.read();
        if (done) {
          if (buffer.trim()) {
            const parsed = parseSseLine(buffer);
            if (parsed.hasDelta) gotFirstMeaningfulDelta = true;
          }
          upstreamEndedEarly = true;
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const parsed = parseSseLine(line);
          if (parsed.hasDelta) {
            gotFirstMeaningfulDelta = true;
          }
          if (parsed.doneSignal) {
            upstreamEndedEarly = true;
          }
        }
      }

      if (!gotFirstMeaningfulDelta && accumulatedToolCalls.length === 0 && !accumulatedText) {
        throw new ProviderError({
          provider: this.name,
          statusCode: 502,
          message: `${this.name} returned an empty response stream`,
        });
      }
    } catch (err) {
      clearTimeout(timeoutId);
      reader.cancel().catch(() => {});
      throw normalizeToProviderError(this.name, err);
    }

    clearTimeout(timeoutId);
    const providerName = this.name;

    return new ReadableStream<Uint8Array>({
      async start(controller) {
        const emittedToolCalls: ToolCallPayload[] = [];

        try {
          // Flush events buffered during pre-read
          while (pendingEvents.length > 0) {
            const evt = pendingEvents.shift();
            if (evt) controller.enqueue(evt);
          }

          if (!upstreamEndedEarly) {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;

              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split('\n');
              buffer = lines.pop() || '';

              for (const line of lines) {
                parseSseLine(line);
                while (pendingEvents.length > 0) {
                  const evt = pendingEvents.shift();
                  if (evt) controller.enqueue(evt);
                }
              }
            }

            if (buffer.trim()) {
              parseSseLine(buffer);
              while (pendingEvents.length > 0) {
                const evt = pendingEvents.shift();
                if (evt) controller.enqueue(evt);
              }
            }
          }

          // Validate and emit accumulated tool calls
          for (const tc of accumulatedToolCalls) {
            if (tc && tc.name) {
              const validated = validateToolCall(tc.name, tc.argsString, manifest);
              if (validated.valid && validated.call) {
                const callPayload: ToolCallPayload = {
                  name: validated.call.name,
                  arguments: validated.call.arguments as Record<string, unknown>,
                };
                emittedToolCalls.push(callPayload);
                const toolPayload = JSON.stringify({
                  type: 'tool_call',
                  toolCall: callPayload,
                });
                controller.enqueue(encoder.encode(`data: ${toolPayload}\n\n`));
              }
            }
          }

          // Guarantee non-empty text summary when LLM emitted only tool calls
          if (!accumulatedText.trim() && emittedToolCalls.length > 0) {
            const summary = buildToolFallbackSummary(emittedToolCalls, manifest);
            if (summary) {
              const fallbackPayload = JSON.stringify({ type: 'text', content: summary });
              controller.enqueue(encoder.encode(`data: ${fallbackPayload}\n\n`));
            }
          }

          if (options?.sources && options.sources.length > 0) {
            const sourcePayload = JSON.stringify({ type: 'sources', sources: options.sources });
            controller.enqueue(encoder.encode(`data: ${sourcePayload}\n\n`));
          }

          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'done' })}\n\n`));
          controller.close();
        } catch (err) {
          console.error(`Stream error in ${providerName}:`, err);
          controller.error(err);
        }
      },
    });
  }
}
