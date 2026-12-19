import { z } from 'zod';
import { localDateSchema } from '@/validation/common.schema';

export const dashboardQuerySchema = z
  .object({
    days: z.coerce.number().int().min(1).max(90).default(7),
    from: localDateSchema.optional(),
    to: localDateSchema.optional(),
  })
  .refine(
    (data) => {
      if (data.from && data.to) {
        return data.from <= data.to;
      }
      return true;
    },
    { message: '`from` must be on or before `to`.' },
  );

export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;
