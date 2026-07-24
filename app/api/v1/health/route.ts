import { NextResponse } from "next/server";
import { cacheService } from "@/src/services/cache.service";

const startTime = Date.now();

export async function GET() {
  const redisStatus = await cacheService.getRedisStatus();
  const uptime = Math.floor((Date.now() - startTime) / 1000);

  return NextResponse.json(
    {
      status: "ok",
      redis: redisStatus,
      uptime,
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
