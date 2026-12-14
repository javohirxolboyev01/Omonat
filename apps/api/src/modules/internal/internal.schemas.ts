import { z } from 'zod';

const telegramId = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);

export const botSyncSchema = z.object({
  telegramUser: z.object({
    id: telegramId,
    first_name: z.string().min(1).max(256),
    last_name: z.string().max(256).optional(),
    username: z.string().max(64).optional(),
    language_code: z.string().max(16).optional(),
  }),
});
export type BotSyncInput = z.infer<typeof botSyncSchema>;

export const botContactSchema = z.object({ telegramId, phoneNumber: z.string().min(5).max(32) });
export type BotContactInput = z.infer<typeof botContactSchema>;

export const botStatusSchema = z.object({ telegramId, blocked: z.boolean() });
export type BotStatusInput = z.infer<typeof botStatusSchema>;
