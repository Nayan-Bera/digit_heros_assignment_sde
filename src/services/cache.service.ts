import { env } from "../config/env";
import { logger } from "../lib/logger";
import { redisManager } from "../lib/redis";
import { AuditData } from "../types/audit";

export class CacheService {
  private formatKey(url: string): string {
    // Normalize URL string by trimming whitespace
    const normalizedUrl = url.trim().toLowerCase();
    return `audit:${normalizedUrl}`;
  }

  public async getAudit(url: string): Promise<AuditData | null> {
    try {
      const redis = redisManager.getClient();
      if (!redis) return null;

      const key = this.formatKey(url);
      const rawData = await redis.get(key);

      if (!rawData) {
        return null;
      }

      const parsed: AuditData = JSON.parse(rawData);
      return {
        ...parsed,
        cached: true,
      };
    } catch (err) {
      logger.warn({ err, url }, "Cache fetch failed, falling back to direct audit");
      return null;
    }
  }

  public async setAudit(url: string, data: AuditData, ttl: number = env.CACHE_TTL): Promise<void> {
    try {
      const redis = redisManager.getClient();
      if (!redis) return;

      const key = this.formatKey(url);
      // Store data with cached flag set to true for future fetches
      const cachePayload: AuditData = {
        ...data,
        cached: true,
      };

      await redis.set(key, JSON.stringify(cachePayload), "EX", ttl);
      logger.debug({ key, ttl }, "Audit cached successfully");
    } catch (err) {
      logger.warn({ err, url }, "Failed to cache audit result");
    }
  }

  public async getRedisStatus(): Promise<"connected" | "disconnected"> {
    return await redisManager.getStatus();
  }
}

export const cacheService = new CacheService();
