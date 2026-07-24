import { z } from "zod";

const envSchema = z.object({
  PORT: z.string().default("3000").transform(Number),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  CACHE_TTL: z.string().default("300").transform(Number),
  REQUEST_TIMEOUT: z.string().default("5000").transform(Number),
  CONCURRENCY_LIMIT: z.string().default("20").transform(Number),
  RATE_LIMIT_MAX: z.string().default("100").transform(Number),
  RATE_LIMIT_WINDOW: z.string().default("3600").transform(Number),
  LOG_LEVEL: z.string().default("info"),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
});

const getEnv = () => {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error("Invalid environment variables:", parsed.error.format());
    return envSchema.parse({});
  }
  return parsed.data;
};

export const env = getEnv();
export type Env = z.infer<typeof envSchema>;
