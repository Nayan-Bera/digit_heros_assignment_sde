/* eslint-disable */
export default function pLimit(_concurrency?: number) {
  const limit = async (fn: (...args: any[]) => any) => fn();
  limit.activeCount = 0;
  limit.pendingCount = 0;
  limit.clearQueue = () => {};
  return limit;
}
