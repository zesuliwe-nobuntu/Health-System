import Redis from 'ioredis';
import { URL } from 'url';

/**
 * Builds an ioredis connection for BullMQ queues/workers, enabling TLS for `rediss://` URLs.
 */
export function buildBullConnection(maxRetries: number | null) {
  const raw = process.env.REDIS_URL ?? 'redis://localhost:6379';
  if (raw.startsWith('rediss://')) {
    const u = new URL(raw);
    return new Redis({
      host: u.hostname,
      port: Number(u.port) || 6379,
      password: u.password || undefined,
      tls: {},
      maxRetriesPerRequest: maxRetries,
    });
  }
  return new Redis(raw, { maxRetriesPerRequest: maxRetries });
}
