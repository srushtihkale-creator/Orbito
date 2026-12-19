import { z } from 'zod';
import { localDateSchema } from '@/validation/common.schema';

export const calendarQuerySchema = z
  .object({
    from: localDateSchema,
    to: localDateSchema,
  })
  .refine((data) => data.from <= data.to, {
    message: '`from` must be on or before `to`.',
  })
  .refine(
    (data) => {
      const startMs = Date.parse(`${data.from}T00:00:00.000Z`);
      const endMs = Date.parse(`${data.to}T00:00:00.000Z`);
      const diffDays = (endMs - startMs) / (1000 * 60 * 60 * 24);
      return diffDays <= 366;
    },
    { message: 'Date range must not exceed 366 days.' },
  );

export type CalendarQuery = z.infer<typeof calendarQuerySchema>;
