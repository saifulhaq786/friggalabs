import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const envPath = fileURLToPath(new URL('../../.env', import.meta.url));
dotenv.config({ path: envPath });

const envSchema = z.object({
  HOST: z.string().trim().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5050),
  MONGODB_URI: z
    .string()
    .trim()
    .min(1)
    .default('mongodb://127.0.0.1:27017/opsledger'),
  MONGODB_URI_TEST: z
    .string()
    .trim()
    .min(1)
    .default('mongodb://127.0.0.1:27017/opsledger_test'),
  CLIENT_ORIGIN: z.string().trim().min(1).default('http://localhost:5173'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid server environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

/**
 * Returns the MongoDB URI appropriate for the active NODE_ENV.
 */
export function getMongoUri() {
  return env.NODE_ENV === 'test' ? env.MONGODB_URI_TEST : env.MONGODB_URI;
}
