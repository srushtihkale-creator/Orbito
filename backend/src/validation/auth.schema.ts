import { z } from 'zod';

export const signupSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(120, 'Name must be at most 120 characters.'),
  email: z.string().trim().toLowerCase().email('Must be a valid email address.').max(320),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be at most 128 characters.'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Must be a valid email address.').max(320),
  password: z.string().min(1, 'Password is required.').max(128),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
