import { NextResponse } from "next/server";

export async function GET() {
  const openApiSpec = {
    openapi: "3.0.3",
    info: {
      title: "Page Pulse API",
      description: "Production URL Audit Service API built for Digital Heroes Software Development Task A.",
      version: "1.0.0",
      contact: {
        name: "Digital Heroes Support",
        url: "https://digitalheroesco.com",
      },
    },
    servers: [
      {
        url: "/api/v1",
        description: "V1 API Base Server",
      },
    ],
    paths: {
      "/audit": {
        post: {
          summary: "Audit a URL",
          description: "Fetches and analyzes webpage metadata including title, HTTP status code, response time, content length, content type, and cache status.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["url"],
                  properties: {
                    url: {
                      type: "string",
                      format: "uri",
                      example: "https://example.com",
                      description: "The HTTP or HTTPS URL to audit",
                    },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "Audit completed successfully",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      requestId: { type: "string", example: "b548b261-2292-4211-9257-19d67b7f14fa" },
                      data: {
                        type: "object",
                        properties: {
                          url: { type: "string", example: "https://example.com" },
                          title: { type: "string", example: "Example Domain" },
                          status: { type: "integer", example: 200 },
                          responseTime: { type: "integer", example: 183 },
                          contentLength: { type: "integer", example: 1256 },
                          contentType: { type: "string", example: "text/html" },
                          cached: { type: "boolean", example: false },
                          timestamp: { type: "string", format: "date-time", example: "2026-07-24T21:56:57.000Z" },
                        },
                      },
                    },
                  },
                },
              },
            },
            "400": {
              description: "Invalid URL provided",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: false },
                      requestId: { type: "string" },
                      error: {
                        type: "object",
                        properties: {
                          code: { type: "string", example: "INVALID_URL" },
                          message: { type: "string", example: "Please provide a valid HTTP or HTTPS URL." },
                        },
                      },
                    },
                  },
                },
              },
            },
            "429": {
              description: "Rate limit exceeded",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: false },
                      requestId: { type: "string" },
                      error: {
                        type: "object",
                        properties: {
                          code: { type: "string", example: "RATE_LIMIT_EXCEEDED" },
                          message: { type: "string", example: "Too many requests." },
                        },
                      },
                    },
                  },
                },
              },
            },
            "504": {
              description: "Audit timeout",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: false },
                      requestId: { type: "string" },
                      error: {
                        type: "object",
                        properties: {
                          code: { type: "string", example: "TIMEOUT" },
                          message: { type: "string", example: "Website did not respond within timeout." },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      "/health": {
        get: {
          summary: "Health Check",
          description: "Returns application status, Redis connection state, and uptime.",
          responses: {
            "200": {
              description: "Health status details",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      status: { type: "string", example: "ok" },
                      redis: { type: "string", example: "connected" },
                      uptime: { type: "integer", example: 12345 },
                      timestamp: { type: "string", format: "date-time" },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  };

  return NextResponse.json(openApiSpec, { status: 200 });
}
