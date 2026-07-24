import { GET } from "@/app/api/v1/health/route";
import { cacheService } from "@/src/services/cache.service";

jest.mock("@/src/services/cache.service");

describe("GET /api/v1/health API Route Handler", () => {
  it("should return 200 with status ok and connected redis", async () => {
    (cacheService.getRedisStatus as jest.Mock).mockResolvedValue("connected");

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.status).toBe("ok");
    expect(body.redis).toBe("connected");
    expect(typeof body.uptime).toBe("number");
    expect(body.timestamp).toBeDefined();
  });

  it("should return redis disconnected state if redis is down", async () => {
    (cacheService.getRedisStatus as jest.Mock).mockResolvedValue("disconnected");

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.status).toBe("ok");
    expect(body.redis).toBe("disconnected");
  });
});
