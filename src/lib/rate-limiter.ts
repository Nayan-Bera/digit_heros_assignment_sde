import { RateLimiterRedis, RateLimiterMemory } from "rate-limiter-flexible";
import { env } from "../config/env";
import { redisManager } from "./redis";
import { RateLimitExceededError } from "./errors";
import { logger } from "./logger";

let rateLimiterRedis: RateLimiterRedis | null = null;

const points = typeof env.RATE_LIMIT_MAX === "number" && !isNaN(env.RATE_LIMIT_MAX) ? env.RATE_LIMIT_MAX : Number(env.RATE_LIMIT_MAX) || 100;
const duration = typeof env.RATE_LIMIT_WINDOW === "number" && !isNaN(env.RATE_LIMIT_WINDOW) ? env.RATE_LIMIT_WINDOW : Number(env.RATE_LIMIT_WINDOW) || 3600;

const memoryLimiter = new RateLimiterMemory({
  points,
  duration,
});

export const checkRateLimit = async (identifier: string): Promise<void> => {
  const redis = redisManager.getClient();

  if (redis) {
    if (!rateLimiterRedis) {
      rateLimiterRedis = new RateLimiterRedis({
        storeClient: redis,
        keyPrefix: "rl",
        points,
        duration,
      });
    }

    try {
      await rateLimiterRedis.consume(identifier);
      return;
    } catch (rej) {
      if (rej instanceof Error) {
        logger.warn({ err: rej.message }, "RateLimiterRedis error, falling back to RateLimiterMemory");
      } else {
        throw new RateLimitExceededError();
      }
    }
  }

  // Memory fallback
  try {
    await memoryLimiter.consume(identifier);
  } catch (rej) {
    if (!(rej instanceof Error)) {
      throw new RateLimitExceededError();
    }
  }
};
