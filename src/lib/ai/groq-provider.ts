import { OpenAICompatibleProvider } from './openai-compatible-provider';

export class GroqProvider extends OpenAICompatibleProvider {
  constructor(apiKey?: string, model?: string) {
    super({
      name: 'groq',
      apiKey: apiKey || process.env.GROQ_API_KEY || '',
      model: model || process.env.GROQ_MODEL || 'qwen/qwen3.8-27b',
      baseUrl: 'https://api.groq.com/openai/v1',
      missingConfigMessage: 'GROQ_API_KEY is not configured',
    });
  }
}
