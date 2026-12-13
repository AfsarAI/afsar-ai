import { AIProvider, ChatMessage, GenerateStreamOptions } from './provider-interface';
import { getPortfolioTools } from '../agent/tools';
import { validateToolCall } from '../agent/tool-validator';
import { buildToolFallbackSummary, ToolCallPayload } from '../agent/tool-metadata';
import { loadPortfolioManifest } from '../content/portfolio-data';
import { getConfiguredProviderTimeoutMs } from './openai-compatible-provider';
import { ProviderError, normalizeToProviderError } from './provider-error';

export class GeminiProvider implements AIProvider {
  public readonly name = 'gemini';
  private apiKey: string;
  private model: string;
  private timeoutMs: number;

  constructor(apiKey?: string, model?: string, timeoutMs?: number) {
    this.apiKey = (apiKey || process.env.GEMINI_API_KEY || '').trim();
    this.model = (model || process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
    this.timeoutMs = timeoutMs ?? getConfiguredProviderTimeoutMs();
  }

  public isConfigured(): boolean {
    return Boolean(this.apiKey && this.model);
  }

  public async generateStream(
    messages: ChatMessage[],
    options?: GenerateStreamOptions
  ): Promise<ReadableStream<Uint8Array>> {
    if (!this.isConfigured()) {
      throw new ProviderError({
        provider: this.name,
        statusCode: 503,
        message: 'GEMINI_API_KEY is not configured',
        retryable: true,
        triggersCooldown: false,
      });
    }

    const systemMessage = messages.find((m) => m.role === 'system')?.content || '';
    const conversationMessages = messages.filter((m) => m.role !== 'system');

    const contents = conversationMessages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const manifest = loadPortfolioManifest();
    const rawTools = options?.tools !== undefined ? options.tools : getPortfolioTools(manifest);
    const functionDeclarations = rawTools.map((t) => ({
      name: t.name,
      description: t.description,
      parameters: t.parameters,
    }));

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:streamGenerateContent?key=${this.apiKey}&alt=sse`;
    const abortController = new AbortController();
    const timeoutId = setTimeout(() => abortController.abort(), this.timeoutMs);

    let response: Response;
    try {
      const requestBody: Record<string, unknown> = {
        contents,
        system_instruction: systemMessage ? { parts: [{ text: systemMessage }] } : undefined,
        generationConfig: {
          temperature: options?.temperature ?? 0.1,
        },
      };
      if (functionDeclarations.length > 0) {
        requestBody.tools = [{ function_declarations: functionDeclarations }];
      }

      response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
        message: `Gemini API error (${response.status}): ${errText}`,
      });
    }

    const reader = response.body?.getReader();
    if (!reader) {
      clearTimeout(timeoutId);
      throw new ProviderError({
        provider: this.name,
        statusCode: 502,
        message: 'Failed to get readable stream from Gemini response',
      });
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    let buffer = '';
    let accumulatedText = '';
    const emittedToolCalls: ToolCallPayload[] = [];
    const pendingEvents: Uint8Array[] = [];

    const parseSseLine = (line: string): boolean => {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data: ')) return false;

      let json: Record<string, unknown>;
      try {
        json = JSON.parse(trimmed.slice(6)) as Record<string, unknown>;
      } catch {
        return false;
      }

      if (json.error && typeof json.error === 'object') {
        const errObj = json.error as { message?: string; code?: number };
        throw new ProviderError({
          provider: this.name,
          statusCode: typeof errObj.code === 'number' ? errObj.code : 502,
          message: `Gemini stream error: ${errObj.message || JSON.stringify(errObj)}`,
        });
      }

      const candidates = Array.isArray(json.candidates) ? json.candidates : [];
      const candidate = candidates[0] as
        | { content?: { parts?: Array<{ text?: string; functionCall?: { name: string; args: unknown } }> } }
        | undefined;
      const parts = candidate?.content?.parts || [];
      let hasMeaningfulPart = false;

      for (const part of parts) {
        if (part.text) {
          accumulatedText += part.text;
          const payload = JSON.stringify({ type: 'text', content: part.text });
          pendingEvents.push(encoder.encode(`data: ${payload}\n\n`));
          hasMeaningfulPart = true;
        }
        if (part.functionCall) {
          const validated = validateToolCall(part.functionCall.name, part.functionCall.args, manifest);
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
            pendingEvents.push(encoder.encode(`data: ${toolPayload}\n\n`));
            hasMeaningfulPart = true;
          }
        }
      }

      return hasMeaningfulPart;
    };

    // Streaming-safe pre-read: verify initial chunk arrives cleanly before committing stream
    let upstreamEndedEarly = false;
    try {
      let gotFirstChunk = false;
      while (!gotFirstChunk) {
        const { done, value } = await reader.read();
        if (done) {
          if (buffer.trim() && parseSseLine(buffer)) {
            gotFirstChunk = true;
          }
          upstreamEndedEarly = true;
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (parseSseLine(line)) {
            gotFirstChunk = true;
          }
        }
      }

      if (!gotFirstChunk && !accumulatedText && emittedToolCalls.length === 0) {
        throw new ProviderError({
          provider: this.name,
          statusCode: 502,
          message: 'Gemini returned an empty response stream',
        });
      }
    } catch (err) {
      clearTimeout(timeoutId);
      reader.cancel().catch(() => {});
      throw normalizeToProviderError(this.name, err);
    }

    clearTimeout(timeoutId);

    return new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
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
          console.error('Stream error in gemini:', err);
          controller.error(err);
        }
      },
    });
  }
}
