import { createAnthropic } from '@ai-sdk/anthropic';
import { createOpenAI } from '@ai-sdk/openai';
import type { LanguageModel } from 'ai';
import { getEnv } from '@/lib/env';
import { ModelUnavailableError } from '@/lib/errors';

export interface ModelConfig {
  provider: 'anthropic' | 'openai';
  modelId: string;
  apiKey: string;
}

export function resolveModelConfig(rawEnv: NodeJS.ProcessEnv = process.env): ModelConfig {
  const env = rawEnv === process.env ? getEnv() : null;
  const provider = env?.AI_PROVIDER ?? (rawEnv.AI_PROVIDER as 'anthropic' | 'openai' | undefined);
  const modelId = env?.AI_MODEL ?? rawEnv.AI_MODEL?.trim();

  if (!provider || (provider !== 'anthropic' && provider !== 'openai')) {
    throw new ModelUnavailableError(
      'AI provider is not configured. Set AI_PROVIDER to "anthropic" or "openai".',
    );
  }
  if (!modelId) {
    throw new ModelUnavailableError('AI model is not configured. Set AI_MODEL in your environment.');
  }

  const apiKey =
    provider === 'anthropic'
      ? (env?.ANTHROPIC_API_KEY ?? rawEnv.ANTHROPIC_API_KEY?.trim())
      : (env?.OPENAI_API_KEY ?? rawEnv.OPENAI_API_KEY?.trim());

  if (!apiKey) {
    throw new ModelUnavailableError(
      `API key for provider "${provider}" is not configured.`,
    );
  }

  return { provider, modelId, apiKey };
}

/**
 * Builds an AI SDK LanguageModel strictly from environment configuration (FR-AGENT-008).
 * Never hardcodes provider model IDs or credentials.
 */
export function createLanguageModel(rawEnv: NodeJS.ProcessEnv = process.env): LanguageModel {
  const config = resolveModelConfig(rawEnv);

  if (config.provider === 'anthropic') {
    const anthropic = createAnthropic({ apiKey: config.apiKey });
    return anthropic(config.modelId);
  }

  const openai = createOpenAI({ apiKey: config.apiKey });
  return openai(config.modelId);
}
