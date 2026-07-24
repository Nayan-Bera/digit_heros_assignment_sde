import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { auditService } from "@/src/services/audit.service";
import { checkRateLimit } from "@/src/lib/rate-limiter";
import { auditInputSchema } from "@/src/validators/audit.validator";
import { AppError } from "@/src/lib/errors";
import { logRequestStart, logRequestFinished, logRequestError } from "@/src/lib/logger";

export async function POST(req: NextRequest) {
  const requestId = uuidv4();
  const startTime = performance.now();
  const route = "/api/v1/audit";
  const method = "POST";

  // Get client IP for rate limiting
  const clientIp =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "127.0.0.1";

  logRequestStart({ requestId, method, route });

  let requestedUrl = "";

  try {
    // 1. Rate Limiting Check
    await checkRateLimit(clientIp);

    // 2. Parse & Validate Request Body
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        {
          success: false,
          requestId,
          error: {
            code: "INVALID_URL",
            message: "Please provide a valid HTTP or HTTPS URL.",
          },
        },
        { status: 400 }
      );
    }

    const validationResult = auditInputSchema.safeParse(body);
    if (!validationResult.success) {
      const errorMessage =
        validationResult.error.issues[0]?.message ||
        "Please provide a valid HTTP or HTTPS URL.";
      return NextResponse.json(
        {
          success: false,
          requestId,
          error: {
            code: "INVALID_URL",
            message: errorMessage,
          },
        },
        { status: 400 }
      );
    }

    requestedUrl = validationResult.data.url;

    // 3. Execute Audit Service
    const auditData = await auditService.auditUrl(requestedUrl);

    const durationMs = Math.round(performance.now() - startTime);

    logRequestFinished({
      requestId,
      method,
      route,
      url: requestedUrl,
      durationMs,
      status: 200,
      cached: auditData.cached,
    });

    return NextResponse.json(
      {
        success: true,
        requestId,
        data: auditData,
      },
      {
        status: 200,
        headers: {
          "x-request-id": requestId,
        },
      }
    );
  } catch (err: unknown) {
    const durationMs = Math.round(performance.now() - startTime);
    const error = err as Error;

    logRequestError({ requestId, method, route, url: requestedUrl, durationMs }, error);

    if (error instanceof AppError) {
      return NextResponse.json(
        {
          success: false,
          requestId,
          error: {
            code: error.code,
            message: error.message,
          },
        },
        { status: error.statusCode }
      );
    }

    // Default 500 Global Error Handler (Never expose stack traces)
    return NextResponse.json(
      {
        success: false,
        requestId,
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "An unexpected error occurred while processing your request.",
        },
      },
      { status: 500 }
    );
  }
}
