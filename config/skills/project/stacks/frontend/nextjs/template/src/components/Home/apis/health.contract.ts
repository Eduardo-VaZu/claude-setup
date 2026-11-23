import { z } from 'zod';

// Mirrored by hand from the backend's health contract: change both in the same commit.
export const HealthSchema = z.object({ status: z.enum(['ok', 'unavailable']) });

export type Health = z.infer<typeof HealthSchema>;
