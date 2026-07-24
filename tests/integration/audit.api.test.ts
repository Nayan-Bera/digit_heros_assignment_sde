/* eslint-disable @typescript-eslint/no-explicit-any */
import { POST } from "@/app/api/v1/audit/route";
import { auditService } from "@/src/services/audit.service";
import { checkRateLimit } from "@/src/lib/rate-limiter";
import { RateLimitExceededError, TimeoutError } from "@/src/lib/errors";
import { NextRequest } from "next/server";

jest.mock("@/src/services/audit.service");
jest.mock("@/src/lib/rate-limiter");
jest.mock("@/src/lib/logger");

describe("POST /api/v1/audit API Route Handler", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (checkRateLimit as jest.Mock).mockResolvedValue(undefined);
  });

  const createNextRequest = (body: any) => {
    return new NextRequest("http://localhost:3000/api/v1/audit", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });
  };

  it("should return 200 with audit data on valid URL", async () => {
    const mockAuditData = {
      url: "https://example.com",
      title: "Example Domain",
      status: 200,
      responseTime: 183,
      contentLength: 1256,
      contentType: "text/html",
      cached: false,
      timestamp: "2026-07-24T21:56:57.000Z",
    };

    (auditService.auditUrl as jest.Mock).mockResolvedValue(mockAuditData);

    const req = createNextRequest({ url: "https://example.com" });
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.requestId).toBeDefined();
    expect(body.data).toEqual(mockAuditData);
  });

  it("should return 400 when URL is invalid or malformed", async () => {
    const req = createNextRequest({ url: "invalid-url-format" });
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("INVALID_URL");
    expect(body.error.message).toBe("Please provide a valid HTTP or HTTPS URL.");
  });

  it("should return 400 when request body is empty or missing url", async () => {
    const req = createNextRequest({});
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("INVALID_URL");
  });

  it("should return 429 when rate limit is exceeded", async () => {
    (checkRateLimit as jest.Mock).mockRejectedValue(new RateLimitExceededError("Too many requests."));

    const req = createNextRequest({ url: "https://example.com" });
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(429);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("RATE_LIMIT_EXCEEDED");
    expect(body.error.message).toBe("Too many requests.");
  });

  it("should return 504 when target website times out", async () => {
    (auditService.auditUrl as jest.Mock).mockRejectedValue(
      new TimeoutError("Website did not respond within timeout.")
    );

    const req = createNextRequest({ url: "https://timeout-domain.com" });
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(504);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("TIMEOUT");
    expect(body.error.message).toBe("Website did not respond within timeout.");
  });
});
