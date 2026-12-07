/**
 * In-memory sliding-window rate limiter for MVP (no external Redis required).
 * Automatically cleans up expired windows to prevent memory leaks.
 */

interface RateLimitRecord {
  timestamps: number[];
}

const rateLimitStore = new Map<string, RateLimitRecord>();

// Periodic cleanup every 5 minutes
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
let lastCleanup = Date.now();

function cleanupStore(windowMs: number) {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) {
    return;
  }
  lastCleanup = now;
  for (const [key, record] of rateLimitStore.entries()) {
    record.timestamps = record.timestamps.filter((ts) => now - ts < windowMs);
    if (record.timestamps.length === 0) {
      rateLimitStore.delete(key);
    }
  }
}

export interface RateLimitConfig {
  limit: number;
  windowMs: number;
}

/**
 * Checks if a key (e.g., client IP + action) is within the rate limit.
 * Returns { allowed: boolean, remaining: number, resetInMs: number }
 */
export function checkRateLimit(
  key: string,
  config: RateLimitConfig
): { allowed: boolean; remaining: number; resetInMs: number } {
  cleanupStore(config.windowMs);

  const now = Date.now();
  let record = rateLimitStore.get(key);

  if (!record) {
    record = { timestamps: [] };
    rateLimitStore.set(key, record);
  }

  // Remove timestamps outside current window
  record.timestamps = record.timestamps.filter((ts) => now - ts < config.windowMs);

  if (record.timestamps.length >= config.limit) {
    const oldest = record.timestamps[0];
    const resetInMs = Math.max(0, config.windowMs - (now - oldest));
    return {
      allowed: false,
      remaining: 0,
      resetInMs,
    };
  }

  record.timestamps.push(now);
  return {
    allowed: true,
    remaining: config.limit - record.timestamps.length,
    resetInMs: config.windowMs,
  };
}
