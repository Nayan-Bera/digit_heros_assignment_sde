/* eslint-disable @typescript-eslint/no-explicit-any */
import { CacheService } from "@/src/services/cache.service";
import { redisManager } from "@/src/lib/redis";
import { AuditData } from "@/src/types/audit";

jest.mock("@/src/lib/redis", () => ({
  redisManager: {
    getClient: jest.fn(),
    getStatus: jest.fn(),
  },
}));

describe("CacheService", () => {
  let cacheService: CacheService;
  let mockRedis: any;

  beforeEach(() => {
    cacheService = new CacheService();
    mockRedis = {
      get: jest.fn(),
      set: jest.fn(),
    };
    (redisManager.getClient as jest.Mock).mockReturnValue(mockRedis);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("should return cached data with cached=true on cache hit", async () => {
    const mockAuditData: AuditData = {
      url: "https://example.com",
      title: "Example Domain",
      status: 200,
      responseTime: 150,
      contentLength: 1200,
      contentType: "text/html",
      cached: false,
      timestamp: new Date().toISOString(),
    };

    mockRedis.get.mockResolvedValue(JSON.stringify(mockAuditData));

    const result = await cacheService.getAudit("https://example.com");

    expect(mockRedis.get).toHaveBeenCalledWith("audit:https://example.com");
    expect(result).not.toBeNull();
    expect(result?.cached).toBe(true);
    expect(result?.title).toBe("Example Domain");
  });

  it("should return null on cache miss", async () => {
    mockRedis.get.mockResolvedValue(null);

    const result = await cacheService.getAudit("https://example.com");

    expect(mockRedis.get).toHaveBeenCalledWith("audit:https://example.com");
    expect(result).toBeNull();
  });

  it("should store audit data in Redis with configured TTL", async () => {
    const mockAuditData: AuditData = {
      url: "https://example.com",
      title: "Example Domain",
      status: 200,
      responseTime: 150,
      contentLength: 1200,
      contentType: "text/html",
      cached: false,
      timestamp: new Date().toISOString(),
    };

    await cacheService.setAudit("https://example.com", mockAuditData, 300);

    expect(mockRedis.set).toHaveBeenCalledWith(
      "audit:https://example.com",
      expect.stringContaining('"cached":true'),
      "EX",
      300
    );
  });

  it("should return disconnected if Redis is unavailable", async () => {
    (redisManager.getStatus as jest.Mock).mockResolvedValue("disconnected");

    const status = await cacheService.getRedisStatus();
    expect(status).toBe("disconnected");
  });
});
