/**
 * In-memory cache — replaces the former Redis-backed cache.
 *
 * Exposes the same API surface (`getCached`, `setCached`, `clearCachePattern`)
 * so that existing consumers don't need to change their imports.
 *
 * NOTE: This is a single-process cache. For multi-instance deployments a
 * shared cache layer (e.g. Redis) would need to be re-introduced, but the
 * current single-node deployment model does not require it.
 */

import { logger } from './logger';

interface CacheEntry {
  value: string;
  expiry: number; // epoch ms
}

class MemoryCache {
  private store = new Map<string, CacheEntry>();
  /** Periodic cleanup interval (ms). */
  private readonly cleanupIntervalMs = 60_000;
  private cleanupTimer: NodeJS.Timeout | null = null;

  constructor() {
    // Lazy-start cleanup; runs every 60s to evict expired entries.
    this.cleanupTimer = setInterval(() => this.evictExpired(), this.cleanupIntervalMs);
    // Allow the process to exit even if the timer is still running.
    if (this.cleanupTimer.unref) this.cleanupTimer.unref();
  }

  async get(key: string): Promise<string | null> {
    const item = this.store.get(key);
    if (!item) return null;
    if (Date.now() > item.expiry) {
      this.store.delete(key);
      return null;
    }
    return item.value;
  }

  async setex(key: string, ttlSeconds: number, value: string): Promise<void> {
    this.store.set(key, {
      value,
      expiry: Date.now() + ttlSeconds * 1000,
    });
  }

  async keys(pattern: string): Promise<string[]> {
    const keysArray = Array.from(this.store.keys());
    // Convert glob pattern (* → .*) to RegExp
    const regexStr = '^' + pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$';
    const regex = new RegExp(regexStr);
    return keysArray.filter((k) => regex.test(k));
  }

  async del(...keys: string[]): Promise<void> {
    keys.forEach((k) => this.store.delete(k));
  }

  /** Remove all expired entries to bound memory growth. */
  private evictExpired(): void {
    const now = Date.now();
    for (const [key, entry] of this.store) {
      if (now > entry.expiry) {
        this.store.delete(key);
      }
    }
  }

  /** Clear all cached entries (useful for tests / shutdown). */
  flush(): void {
    this.store.clear();
  }
}

const memoryCache = new MemoryCache();

// ============================================================
// Cache helper functions (API-compatible with previous Redis impl)
// ============================================================
export const getCached = async <T>(key: string): Promise<T | null> => {
  try {
    const data = await memoryCache.get(key);
    return data ? JSON.parse(data) : null;
  } catch (err) {
    logger.error('Cache get failed', { key, error: (err as Error).message });
    return null;
  }
};

export const setCached = async (key: string, value: any, ttlSeconds = 300): Promise<void> => {
  try {
    const data = JSON.stringify(value);
    await memoryCache.setex(key, ttlSeconds, data);
  } catch (err) {
    logger.error('Cache set failed', { key, error: (err as Error).message });
  }
};

export const clearCachePattern = async (pattern: string): Promise<void> => {
  try {
    const keys = await memoryCache.keys(pattern);
    if (keys.length > 0) {
      await memoryCache.del(...keys);
    }
  } catch (err) {
    logger.error('Cache clear pattern failed', { pattern, error: (err as Error).message });
  }
};
