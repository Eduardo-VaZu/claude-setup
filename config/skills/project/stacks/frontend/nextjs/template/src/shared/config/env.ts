import { z } from 'zod';

// NEXT_PUBLIC_* values are inlined into the public bundle at build time: never a secret here.
// Each one is read as process.env.NEXT_PUBLIC_X literally, or Next cannot inline it.
const EnvSchema = z.object({
  NEXT_PUBLIC_API_BASE_URL: z.string().min(1).default('/api'),
});

export const env = EnvSchema.parse({ NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL });
