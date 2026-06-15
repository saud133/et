import { config as loadEnv } from "dotenv";
import { z } from "zod";
import { emptyToUndefined } from "../utils/emptyEnv.js";

loadEnv();

const optionalString = z.preprocess(emptyToUndefined, z.string().optional());

const optionalUrl = z.preprocess(emptyToUndefined, z.string().url().optional());

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL مطلوب"),
  SESSION_SECRET: z.string().min(16),
  CSRF_SECRET: z.string().min(16),
  FRONTEND_URL: z.string().url().default("http://localhost:3000"),
  UPLOAD_DIR: z.string().default("./uploads"),
  MAX_UPLOAD_MB: z.coerce.number().default(10),
  REDIS_URL: optionalString,
  AI_PROVIDER: z.enum(["ollama", "openai", "fallback"]).default("ollama"),
  OLLAMA_BASE_URL: z.preprocess(emptyToUndefined, z.string().url().default("http://127.0.0.1:11434")),
  OLLAMA_MODEL: z.preprocess(emptyToUndefined, z.string().default("qwen2.5:3b")),
  OPENAI_API_KEY: optionalString,
  OPENAI_BASE_URL: optionalUrl,
});

export type Env = z.infer<typeof schema>;
export type AiProvider = Env["AI_PROVIDER"];

let cached: Env | null = null;

export function getEnv(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const msg = parsed.error.flatten().fieldErrors;
    throw new Error(`تهيئة البيئة غير صالحة: ${JSON.stringify(msg)}`);
  }
  cached = parsed.data;
  return cached;
}
