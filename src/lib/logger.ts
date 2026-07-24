import pino from "pino";
import { env } from "../config/env";

export const logger = pino({
  level: env.LOG_LEVEL || "info",
  base: {
    env: env.NODE_ENV,
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

export interface RequestLogContext {
  requestId: string;
  method: string;
  route: string;
  url?: string;
  durationMs?: number;
  status?: number;
  cached?: boolean;
  error?: string;
}

export const logRequestStart = (context: RequestLogContext) => {
  logger.info({
    type: "REQUEST_STARTED",
    requestId: context.requestId,
    method: context.method,
    route: context.route,
    url: context.url,
  }, `[${context.requestId}] ${context.method} ${context.route} - Request Started`);
};

export const logRequestFinished = (context: RequestLogContext) => {
  logger.info({
    type: "REQUEST_FINISHED",
    requestId: context.requestId,
    method: context.method,
    route: context.route,
    url: context.url,
    duration: context.durationMs,
    status: context.status,
    cached: context.cached ?? false,
  }, `[${context.requestId}] ${context.method} ${context.route} ${context.status} - Finished in ${context.durationMs}ms (Cache: ${context.cached ? "HIT" : "MISS"})`);
};

export const logRequestError = (context: RequestLogContext, err: Error) => {
  logger.error({
    type: "REQUEST_ERROR",
    requestId: context.requestId,
    method: context.method,
    route: context.route,
    url: context.url,
    duration: context.durationMs,
    status: context.status ?? 500,
    errorName: err.name,
    errorMessage: err.message,
  }, `[${context.requestId}] ${context.method} ${context.route} - Error: ${err.message}`);
};
