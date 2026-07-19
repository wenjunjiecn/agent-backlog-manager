import Redis from 'ioredis';

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

// Simple in-memory fallback store
class MemoryCache {
  private store = new Map<string, { value: string; expiry: number }>();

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
    // Basic glob pattern to regex converter
    const regexStr = '^' + pattern.replace(/\*/g, '.*') + '$';
    const regex = new RegExp(regexStr);
    return keysArray.filter((k) => regex.test(k));
  }

  async del(...keys: string[]): Promise<void> {
    keys.forEach((k) => this.store.delete(k));
  }
}

const memoryFallback = new MemoryCache();
let useRedis = true;

export const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: 1, // Fail fast to activate mock memory mode
  lazyConnect: true, // Don't block startup
  retryStrategy() {
    console.warn('Redis connection failed. Gracefully falling back to IN-MEMORY Mock cache.');
    useRedis = false;
    return null; // Stop retrying
  },
});

// Connect asynchronously to check status without blocking
redis.connect().catch(() => {
  // Error handled by retryStrategy and event listeners
});

redis.on('connect', () => {
  console.log('Redis connected successfully');
  useRedis = true;
});

redis.on('error', () => {
  // Suppress continuous log flood, use fallback
  useRedis = false;
});

// Cache helper functions
export const getCached = async <T>(key: string): Promise<T | null> => {
  try {
    const data = useRedis ? await redis.get(key) : await memoryFallback.get(key);
    return data ? JSON.parse(data) : null;
  } catch (err) {
    console.error(`Failed to get cache for key ${key}:`, err);
    return null;
  }
};

export const setCached = async (key: string, value: any, ttlSeconds = 300): Promise<void> => {
  try {
    const data = JSON.stringify(value);
    if (useRedis) {
      await redis.setex(key, ttlSeconds, data);
    } else {
      await memoryFallback.setex(key, ttlSeconds, data);
    }
  } catch (err) {
    console.error(`Failed to set cache for key ${key}:`, err);
  }
};

export const clearCachePattern = async (pattern: string): Promise<void> => {
  try {
    if (useRedis) {
      // Use SCAN (non-blocking, cursor-based) instead of KEYS which blocks the
      // Redis event loop in O(N) and can stall production instances.
      const keys: string[] = [];
      let cursor = '0';
      do {
        const [nextCursor, batch] = await redis.scan(
          cursor,
          'MATCH',
          pattern,
          'COUNT',
          100
        );
        cursor = nextCursor;
        if (batch.length > 0) keys.push(...batch);
      } while (cursor !== '0');

      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } else {
      const keys = await memoryFallback.keys(pattern);
      if (keys.length > 0) {
        await memoryFallback.del(...keys);
      }
    }
  } catch (err) {
    console.error(`Failed to clear cache pattern ${pattern}:`, err);
  }
};
