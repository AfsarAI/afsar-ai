import { OpenAICompatibleProvider } from './openai-compatible-provider';

export class OpenRouterProvider extends OpenAICompatibleProvider {
  constructor(apiKey?: string, model?: string, baseUrl?: string) {
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'https://afsar-ai.vercel.app';
    super({
      name: 'openrouter',
      apiKey: apiKey || process.env.OPENROUTER_API_KEY || '',
      model: model || process.env.OPENROUTER_MODEL || 'openrouter/free',
      baseUrl: baseUrl || process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
      extraHeaders: {
        'HTTP-Referer': siteUrl,
        'X-Title': 'Afsar AI Portfolio',
      },
      missingConfigMessage: 'OPENROUTER_API_KEY is not configured',
    });
  }
}
