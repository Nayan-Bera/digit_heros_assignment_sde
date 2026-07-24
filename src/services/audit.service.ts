import axios, { AxiosError } from "axios";
import { env } from "../config/env";
import { executeWithConcurrencyLimit } from "../lib/concurrency";
import { AuditFetchError, TimeoutError } from "../lib/errors";
import { logger } from "../lib/logger";
import { AuditData } from "../types/audit";
import { cacheService } from "./cache.service";

export class AuditService {
  /**
   * Extract HTML title tag content from response body string
   */
  private extractTitle(html: string, fallbackUrl: string): string {
    if (!html || typeof html !== "string") {
      try {
        const u = new URL(fallbackUrl);
        return u.hostname;
      } catch {
        return "Untitled Page";
      }
    }

    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (titleMatch && titleMatch[1]) {
      const rawTitle = titleMatch[1].replace(/\s+/g, " ").trim();
      const decoded = rawTitle
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'");
      return decoded || "Untitled Page";
    }

    try {
      const u = new URL(fallbackUrl);
      return u.hostname;
    } catch {
      return "Untitled Page";
    }
  }

  /**
   * Main audit method
   */
  public async auditUrl(url: string): Promise<AuditData> {
    // 1. Check Redis Cache
    const cachedData = await cacheService.getAudit(url);
    if (cachedData) {
      logger.info({ url }, "Audit result served from cache");
      return cachedData;
    }

    // 2. Perform live audit wrapped inside p-limit concurrency control
    return executeWithConcurrencyLimit(async () => {
      const startTime = performance.now();
      const isoTimestamp = new Date().toISOString();

      try {
        const response = await axios.get(url, {
          timeout: env.REQUEST_TIMEOUT,
          maxRedirects: 5,
          validateStatus: () => true,
          headers: {
            "User-Agent": "PagePulse-AuditService/1.0 (+https://digitalheroesco.com)",
            Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          },
          responseType: "text",
          transformResponse: [(data) => data],
        });

        const duration = Math.round(performance.now() - startTime);
        const rawBody = typeof response.data === "string" ? response.data : String(response.data || "");
        const title = this.extractTitle(rawBody, url);

        const status = response.status;
        const contentTypeHeader = response.headers["content-type"] || "text/html";
        const contentType = String(contentTypeHeader).split(";")[0].trim();

        let contentLength = 0;
        if (response.headers["content-length"]) {
          contentLength = parseInt(String(response.headers["content-length"]), 10);
        }
        if (!contentLength || isNaN(contentLength)) {
          contentLength = Buffer.byteLength(rawBody, "utf-8");
        }

        const auditData: AuditData = {
          url,
          title,
          status,
          responseTime: duration,
          contentLength,
          contentType,
          cached: false,
          timestamp: isoTimestamp,
        };

        // 3. Save to Redis Cache
        await cacheService.setAudit(url, auditData);

        return auditData;
      } catch (err: unknown) {
        const duration = Math.round(performance.now() - startTime);

        if (axios.isAxiosError(err)) {
          const axiosErr = err as AxiosError;
          if (axiosErr.code === "ECONNABORTED" || axiosErr.code === "ETIMEDOUT" || axiosErr.message.includes("timeout")) {
            logger.warn({ url, duration }, "Request timed out during URL audit");
            throw new TimeoutError("Website did not respond within timeout.");
          }
        }

        logger.error({ err, url, duration }, "Failed to audit URL");
        throw new AuditFetchError(`Failed to reach or audit URL: ${(err as Error).message || "Unknown error"}`);
      }
    });
  }
}

export const auditService = new AuditService();
