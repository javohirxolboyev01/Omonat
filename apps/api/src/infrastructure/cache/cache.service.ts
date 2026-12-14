import { Injectable } from '@nestjs/common';

interface Entry {
  value: unknown;
  expiresAt: number;
  bytes: number;
}

const MAX_ENTRIES = 5000;
/** Image thumbnails are cached here too; keep their total size bounded. */
const MAX_BYTES = 64 * 1024 * 1024;

/**
 * In-process LRU cache with per-entry TTL. Good for a single API process; values are cloned on
 * read and write so callers cannot mutate cached data by accident.
 */
@Injectable()
export class CacheService {
  private readonly entries = new Map<string, Entry>();
  private bytes = 0;

  async get<T>(key: string): Promise<T | null> {
    const entry = this.entries.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.remove(key);
      return null;
    }
    // Refresh LRU position.
    this.entries.delete(key);
    this.entries.set(key, entry);
    return copy(entry.value) as T;
  }

  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    if (value === undefined || value === null) return;
    const bytes = Buffer.isBuffer(value) ? value.length : 0;
    if (bytes > MAX_BYTES / 8) return; // not worth evicting everything for one item
    this.remove(key);
    this.entries.set(key, { value: copy(value), expiresAt: Date.now() + ttlSeconds * 1000, bytes });
    this.bytes += bytes;
    this.evict();
  }

  async del(...keys: string[]): Promise<void> {
    for (const key of keys) this.remove(key);
  }

  async wrap<T>(key: string, ttlSeconds: number, loader: () => Promise<T>): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) return cached;
    const value = await loader();
    await this.set(key, value, ttlSeconds);
    return value;
  }

  private remove(key: string): void {
    const entry = this.entries.get(key);
    if (!entry) return;
    this.bytes -= entry.bytes;
    this.entries.delete(key);
  }

  private evict(): void {
    for (const key of this.entries.keys()) {
      if (this.entries.size <= MAX_ENTRIES && this.bytes <= MAX_BYTES) break;
      this.remove(key);
    }
  }
}

function copy(value: unknown): unknown {
  if (Buffer.isBuffer(value)) return value; // buffers are treated as immutable
  return typeof value === 'object' && value !== null ? structuredClone(value) : value;
}
