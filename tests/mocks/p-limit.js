/* eslint-disable */
function pLimit(_concurrency) {
  const limit = async (fn) => fn();
  limit.activeCount = 0;
  limit.pendingCount = 0;
  limit.clearQueue = () => {};
  return limit;
}
module.exports = pLimit;
module.exports.default = pLimit;
