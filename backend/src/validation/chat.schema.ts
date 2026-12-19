import { z } from 'zod';
import { uuidSchema } from '@/validation/common.schema';

export const chatRequestSchema = z.object({
  message: z.string().trim().min(1, 'Message cannot be empty.').max(4000, 'Message is too long.'),
  conversationId: uuidSchema.optional(),
});

export type ChatRequestInput = z.infer<typeof chatRequestSchema>;
