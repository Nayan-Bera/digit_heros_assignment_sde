import Redis, { RedisOptions } from "ioredis";
import { env } from "../config/env";
import { logger } from "./logger";

declare global {
  // eslint-disable-next-line no-var
  var __redisClient: Redis | undefined;
}

class RedisClientManager {
  public getClient(): Redis | null {
    if (globalThis.__redisClient) {
      return globalThis.__redisClient;
    }

    try {
      const isTls = env.REDIS_URL.startsWith("rediss://");

      const options: RedisOptions = {
        maxRetriesPerRequest: 3,
        connectTimeout: 10000,
        enableOfflineQueue: true,
        retryStrategy(times) {
          if (times > 5) {
            return null; // Stop retrying after 5 failed attempts
          }
          return Math.min(times * 200, 1000);
        },
      };

      // Support TLS/SSL connections for Cloud Redis providers (Upstash, Render, Railway, Redis Cloud)
      if (isTls) {
        options.tls = {
          rejectUnauthorized: false,
        };
      }

      const client = new Redis(env.REDIS_URL, options);

      client.on("connect", () => {
        logger.info("Redis connected successfully");
      });

      client.on("ready", () => {
        logger.info("Redis client ready");
      });

      client.on("error", (err) => {
        logger.warn({ err: err.message }, "Redis connection warning/error");
      });

      client.on("end", () => {
        logger.warn("Redis connection closed");
      });

      globalThis.__redisClient = client;
      return client;
    } catch (err) {
      logger.error({ err }, "Failed to initialize Redis client");
      globalThis.__redisClient = undefined;
      return null;
    }
  }

  public async getStatus(): Promise<"connected" | "disconnected"> {
    const client = this.getClient();
    if (!client) {
      return "disconnected";
    }
    try {
      const ping = await client.ping();
      return ping === "PONG" ? "connected" : "disconnected";
    } catch {
      return "disconnected";
    }
  }

  public async disconnect(): Promise<void> {
    if (globalThis.__redisClient) {
      await globalThis.__redisClient.quit();
      globalThis.__redisClient = undefined;
    }
  }
}

export const redisManager = new RedisClientManager();
