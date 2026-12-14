"use strict";

function sampleResources() {
  const memory = process.memoryUsage();
  return { rss: memory.rss, heapUsed: memory.heapUsed, at: Date.now() };
}

function resourceBlocked(sample, limits = {}) {
  if (!sample) return false;
  if (Number.isFinite(limits.rss) && sample.rss > limits.rss) return true;
  if (Number.isFinite(limits.heapUsed) && sample.heapUsed > limits.heapUsed) return true;
  return false;
}

module.exports = { sampleResources, resourceBlocked };
