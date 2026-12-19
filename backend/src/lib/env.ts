import { z } from 'zod';
import { isValidTimeZone } from '@/lib/dates';

const postgresUrlSchema = z
  .string()
  .min(1, 'must not be empty')
  .refine(
    (value) => value.startsWith('postgres://') || value.startsWith('postgresql://'),
    'must be a postgres:// or postgresql:// connection string',
  );

const optionalNonEmpty = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().min(1).optional(),
);

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: postgresUrlSchema,
  DATABASE_URL_TEST: postgresUrlSchema.optional(),
  AI_PROVIDER: z.enum(['anthropic', 'openai']).optional(),
  AI_MODEL: optionalNonEmpty,
  ANTHROPIC_API_KEY: optionalNonEmpty,
  OPENAI_API_KEY: optionalNonEmpty,
  APP_TIMEZONE: z
    .string()
    .default('Asia/Kolkata')
    .refine(isValidTimeZone, 'must be a valid IANA timezone'),
  MAX_AGENT_STEPS: z.coerce.number().int().min(1).max(50).default(8),
  MAX_HISTORY_MESSAGES: z.coerce.number().int().min(1).max(200).default(30),
  MAX_OUTPUT_TOKENS: z.coerce.number().int().min(64).max(16384).default(1024),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(30).default(7),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

/**
 * Parses and validates environment variables without exposing secret values in error messages.
 */
export function parseEnv(raw: NodeJS.ProcessEnv): AppEnv {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  return result.data;
}

export function getEnv(): AppEnv {
  if (!cachedEnv) {
    cachedEnv = parseEnv(process.env);
  }
  return cachedEnv;
}

export function resetEnvCache(): void {
  cachedEnv = null;
}
