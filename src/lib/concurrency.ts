import pLimit from "p-limit";
import { env } from "../config/env";

const limit = pLimit(env.CONCURRENCY_LIMIT);

export const executeWithConcurrencyLimit = <T>(fn: () => Promise<T>): Promise<T> => {
  return limit(fn);
};

export const getActiveCount = () => limit.activeCount;
export const getPendingCount = () => limit.pendingCount;
