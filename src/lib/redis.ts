import Redis from "ioredis";
import { env } from "../config/env";
import { logger } from "./logger";

class RedisClientManager {
  private client: Redis | null = null;

  public getClient(): Redis | null {
    if (this.client) {
      return this.client;
    }

    try {
      this.client = new Redis(env.REDIS_URL, {
        maxRetriesPerRequest: 3,
        connectTimeout: 5000,
        enableOfflineQueue: true, // Allow ioredis to queue commands briefly while establishing TCP socket
        retryStrategy(times) {
          if (times > 5) {
            return null; // stop retrying after 5 attempts
          }
          return Math.min(times * 200, 1000);
        },
      });

      this.client.on("connect", () => {
        logger.info("Redis connected successfully");
      });

      this.client.on("ready", () => {
        logger.info("Redis client ready");
      });

      this.client.on("error", (err) => {
        logger.warn({ err: err.message }, "Redis connection warning/error");
      });

      this.client.on("end", () => {
        logger.warn("Redis connection closed");
      });

      return this.client;
    } catch (err) {
      logger.error({ err }, "Failed to initialize Redis client");
      this.client = null;
      return null;
    }
  }

  public async getStatus(): Promise<"connected" | "disconnected"> {
    if (!this.client) {
      return "disconnected";
    }
    try {
      if (this.client.status !== "ready" && this.client.status !== "connect") {
        return "disconnected";
      }
      const ping = await this.client.ping();
      return ping === "PONG" ? "connected" : "disconnected";
    } catch {
      return "disconnected";
    }
  }

  public async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.quit();
      this.client = null;
    }
  }
}

export const redisManager = new RedisClientManager();
