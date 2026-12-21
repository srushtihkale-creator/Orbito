import { createGoogleGenerativeAI } from '@ai-sdk/google';
import type { LanguageModel } from 'ai';
import { getEnv } from '@/lib/env';
import { ModelUnavailableError } from '@/lib/errors';

export interface ModelConfig {
  provider: 'google';
  modelId: string;
  apiKey: string;
}

export function resolveModelConfig(rawEnv: NodeJS.ProcessEnv = process.env): ModelConfig {
  const env = rawEnv === process.env ? getEnv() : null;
  const provider = env?.AI_PROVIDER ?? (rawEnv.AI_PROVIDER?.trim() as 'google' | undefined);
  const modelId = env?.AI_MODEL ?? rawEnv.AI_MODEL?.trim();

  if (!provider || provider !== 'google') {
    throw new ModelUnavailableError(
      'AI provider is not configured. Set AI_PROVIDER to "google".',
    );
  }
  if (!modelId) {
    throw new ModelUnavailableError('AI model is not configured. Set AI_MODEL in your environment.');
  }

  const apiKey =
    env?.GEMINI_API_KEY ??
    rawEnv.GEMINI_API_KEY?.trim() ??
    env?.GOOGLE_GENERATIVE_AI_API_KEY ??
    rawEnv.GOOGLE_GENERATIVE_AI_API_KEY?.trim();

  if (!apiKey) {
    throw new ModelUnavailableError(
      'Google Gemini API key is not configured. Set GEMINI_API_KEY or GOOGLE_GENERATIVE_AI_API_KEY in your environment.',
    );
  }

  return { provider, modelId, apiKey };
}

/**
 * Builds an AI SDK LanguageModel for Google Gemini strictly from environment configuration (FR-AGENT-008).
 * Never hardcodes provider model IDs or credentials.
 */
export function createLanguageModel(rawEnv: NodeJS.ProcessEnv = process.env): LanguageModel {
  const config = resolveModelConfig(rawEnv);
  const google = createGoogleGenerativeAI({ apiKey: config.apiKey });
  return google(config.modelId);
}
