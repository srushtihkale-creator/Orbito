import { z } from 'zod';
import { uuidSchema } from '@/validation/common.schema';

export const chatLanguageSchema = z.enum(['en-IN', 'hi-IN']);
export type ChatLanguage = z.infer<typeof chatLanguageSchema>;

export const chatRequestSchema = z.object({
  message: z.string().trim().min(1, 'Message cannot be empty.').max(4000, 'Message is too long.'),
  conversationId: uuidSchema.optional(),
  language: chatLanguageSchema.optional(),
});

export type ChatRequestInput = z.infer<typeof chatRequestSchema>;
