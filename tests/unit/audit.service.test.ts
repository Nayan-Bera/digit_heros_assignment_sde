/* eslint-disable @typescript-eslint/no-explicit-any */
import { AuditService } from "@/src/services/audit.service";
import { cacheService } from "@/src/services/cache.service";
import { TimeoutError } from "@/src/lib/errors";
import axios from "axios";

jest.mock("axios");
jest.mock("@/src/services/cache.service");

describe("AuditService", () => {
  let auditService: AuditService;

  beforeEach(() => {
    auditService = new AuditService();
    jest.clearAllMocks();
  });

  it("should return cached result if cache hit occurs", async () => {
    const mockCachedData = {
      url: "https://example.com",
      title: "Cached Example Domain",
      status: 200,
      responseTime: 10,
      contentLength: 1256,
      contentType: "text/html",
      cached: true,
      timestamp: new Date().toISOString(),
    };

    (cacheService.getAudit as jest.Mock).mockResolvedValue(mockCachedData);

    const result = await auditService.auditUrl("https://example.com");

    expect(cacheService.getAudit).toHaveBeenCalledWith("https://example.com");
    expect(axios.get).not.toHaveBeenCalled();
    expect(result.cached).toBe(true);
    expect(result.title).toBe("Cached Example Domain");
  });

  it("should perform live audit on cache miss and store in cache", async () => {
    (cacheService.getAudit as jest.Mock).mockResolvedValue(null);

    const mockHtml = "<html><head><title>Test Title Page</title></head><body>Hello</body></html>";
    (axios.get as jest.Mock).mockResolvedValue({
      status: 200,
      data: mockHtml,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "content-length": "70",
      },
    });

    const result = await auditService.auditUrl("https://example.com");

    expect(axios.get).toHaveBeenCalledWith(
      "https://example.com",
      expect.objectContaining({ timeout: expect.anything() })
    );
    expect(result.title).toBe("Test Title Page");
    expect(result.status).toBe(200);
    expect(result.cached).toBe(false);
    expect(result.contentType).toBe("text/html");
    expect(cacheService.setAudit).toHaveBeenCalledWith("https://example.com", result);
  });

  it("should throw TimeoutError when axios request times out", async () => {
    (cacheService.getAudit as jest.Mock).mockResolvedValue(null);

    const timeoutErr: any = new Error("timeout of 5000ms exceeded");
    timeoutErr.code = "ECONNABORTED";
    timeoutErr.isAxiosError = true;

    (axios.get as jest.Mock).mockRejectedValue(timeoutErr);
    (axios.isAxiosError as unknown as jest.Mock) = jest.fn().mockReturnValue(true);

    await expect(auditService.auditUrl("https://slow-website.com")).rejects.toThrow(TimeoutError);
  });
});
