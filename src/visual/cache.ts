/**
 * Visual Cache - File-based caching for generated visuals.
 */

import { createHash } from 'crypto';
import { readdir, stat, access, constants, mkdir, copyFile } from 'fs/promises';
import { join, extname, resolve } from 'path';

export interface CacheEntry {
  key: string;
  path: string;
  format: 'svg' | 'png';
  createdAt: number;
}

/**
 * Recursively serialize any JSON-compatible value with sorted object keys at all depths.
 */
export function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return (
      '[' +
      value
        .map((item) => (item === undefined ? 'null' : canonicalStringify(item)))
        .join(',') +
      ']'
    );
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  const entries: string[] = [];
  for (const key of keys) {
    const val = obj[key];
    if (val !== undefined) {
      entries.push(`${JSON.stringify(key)}:${canonicalStringify(val)}`);
    }
  }
  return '{' + entries.join(',') + '}';
}

export class VisualCache {
  private cacheDir: string;
  private memoryCache: Map<string, string> = new Map();

  constructor(cacheDir: string) {
    this.cacheDir = cacheDir;
  }

  /**
   * Generate deterministic SHA-256 cache key from spec using recursive canonical JSON.
   */
  getKey(spec: unknown): string {
    const json = canonicalStringify(spec);
    return createHash('sha256').update(json).digest('hex');
  }

  /**
   * Check if cached file exists and return path.
   */
  async get(spec: unknown): Promise<string | null> {
    const key = this.getKey(spec);

    // Check memory cache first
    if (this.memoryCache.has(key)) {
      const cachedPath = this.memoryCache.get(key)!;
      if (await this.fileExists(cachedPath)) {
        return cachedPath;
      }
      this.memoryCache.delete(key);
    }

    // Check file system
    for (const ext of ['.svg', '.png']) {
      const cachedPath = join(this.cacheDir, `${key}${ext}`);
      if (await this.fileExists(cachedPath)) {
        this.memoryCache.set(key, cachedPath);
        return cachedPath;
      }
    }

    return null;
  }

  /**
   * Copy generated file into cacheDir under its content-addressed key and return the cached path.
   */
  async put(spec: unknown, sourcePath: string): Promise<string> {
    const key = this.getKey(spec);
    const rawExt = extname(sourcePath).toLowerCase();
    const ext = rawExt === '.svg' || rawExt === '.png' ? rawExt : '.svg';

    await this.ensureDir();
    const cachedPath = join(this.cacheDir, `${key}${ext}`);

    if (resolve(sourcePath) !== resolve(cachedPath)) {
      await copyFile(sourcePath, cachedPath);
    }

    this.memoryCache.set(key, cachedPath);
    return cachedPath;
  }

  /**
   * Get cached file path for a key (without spec).
   */
  getCachePath(key: string, ext: 'svg' | 'png'): string {
    return join(this.cacheDir, `${key}.${ext}`);
  }

  /**
   * Ensure cache directory exists.
   */
  async ensureDir(): Promise<void> {
    await mkdir(this.cacheDir, { recursive: true });
  }

  /**
   * Clear expired entries older than maxAge (ms).
   */
  async cleanup(maxAge: number = 7 * 24 * 60 * 60 * 1000): Promise<number> {
    let deleted = 0;
    const now = Date.now();

    try {
      const files = await readdir(this.cacheDir);
      const fs = await import('fs/promises');

      for (const file of files) {
        const filePath = join(this.cacheDir, file);
        const stats = await stat(filePath);
        const age = now - stats.mtimeMs;

        if (age > maxAge) {
          await fs.unlink(filePath);
          deleted++;
        }
      }
    } catch {
      // Ignore errors during cleanup
    }

    return deleted;
  }

  /**
   * Get cache statistics.
   */
  async getStats(): Promise<{ files: number; size: number }> {
    let files = 0;
    let size = 0;

    try {
      const entries = await readdir(this.cacheDir);

      for (const entry of entries) {
        const stats = await stat(join(this.cacheDir, entry));
        if (stats.isFile()) {
          files++;
          size += stats.size;
        }
      }
    } catch {
      // Cache dir may not exist yet
    }

    return { files, size };
  }

  private async fileExists(filePath: string): Promise<boolean> {
    try {
      await access(filePath, constants.R_OK);
      return true;
    } catch {
      return false;
    }
  }
}
