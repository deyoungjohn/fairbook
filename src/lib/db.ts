import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const DEFAULT_DB_PATH = './data/fairbook.db';

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS cg_cache (
  cache_key TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  fetched_at INTEGER NOT NULL,
  ttl_seconds INTEGER NOT NULL -- 0 = immutable historical record
);

CREATE TABLE IF NOT EXISTS leaderboard_snapshots (
  address TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  spot_usd REAL NOT NULL,
  larv_usd REAL NOT NULL,
  realizable_ratio REAL NOT NULL,
  level1_pct REAL NOT NULL,
  level2_pct REAL NOT NULL,
  level3_pct REAL NOT NULL,
  snapshot_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
`;

const dbPool = new Map<string, Database.Database>();

function assertServerSide(): void {
  if (typeof window !== 'undefined') {
    throw new Error('src/lib/db.ts is server-only and cannot run in the browser.');
  }
}

export function resolveDbPath(dbPath?: string): string {
  const raw = dbPath ?? process.env.FAIRBOOK_DB_PATH ?? DEFAULT_DB_PATH;
  if (raw === ':memory:' || raw.startsWith('file:')) {
    return raw;
  }
  return path.resolve(process.cwd(), raw);
}

export function getDb(dbPath?: string): Database.Database {
  assertServerSide();
  const resolved = resolveDbPath(dbPath);
  const existing = dbPool.get(resolved);
  if (existing && existing.open) {
    return existing;
  }

  if (resolved !== ':memory:' && !resolved.startsWith('file:')) {
    const dir = path.dirname(resolved);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new Database(resolved);
  db.pragma('journal_mode = WAL');
  db.exec(SCHEMA_SQL);
  dbPool.set(resolved, db);
  return db;
}

export function closeDb(dbPath?: string): void {
  if (dbPath !== undefined) {
    const resolved = resolveDbPath(dbPath);
    const db = dbPool.get(resolved);
    if (db && db.open) {
      db.close();
    }
    dbPool.delete(resolved);
    return;
  }

  for (const [key, db] of dbPool.entries()) {
    if (db.open) {
      db.close();
    }
    dbPool.delete(key);
  }
}

interface CacheRow {
  payload_json: string;
  fetched_at: number;
  ttl_seconds: number;
}

export function getCached<T>(
  key: string,
  nowSec: number = Math.floor(Date.now() / 1000),
  dbPath?: string,
): T | null {
  const db = getDb(dbPath);
  const row = db
    .prepare('SELECT payload_json, fetched_at, ttl_seconds FROM cg_cache WHERE cache_key = ?')
    .get(key) as CacheRow | undefined;

  if (!row) {
    return null;
  }

  // ttl_seconds === 0 means immutable historical record that never expires
  if (row.ttl_seconds > 0 && nowSec - row.fetched_at >= row.ttl_seconds) {
    return null;
  }

  return JSON.parse(row.payload_json) as T;
}

export function setCached<T>(
  key: string,
  payload: T,
  ttlSeconds: number,
  nowSec: number = Math.floor(Date.now() / 1000),
  dbPath?: string,
): void {
  const db = getDb(dbPath);
  const serialized = JSON.stringify(payload);
  db.prepare(
    `INSERT INTO cg_cache (cache_key, payload_json, fetched_at, ttl_seconds)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(cache_key) DO UPDATE SET
       payload_json = excluded.payload_json,
       fetched_at = excluded.fetched_at,
       ttl_seconds = excluded.ttl_seconds`,
  ).run(key, serialized, nowSec, ttlSeconds);
}

export async function withCacheMeta<T>(
  key: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>,
  nowSec: number = Math.floor(Date.now() / 1000),
  dbPath?: string,
): Promise<{ value: T; cacheHit: boolean }> {
  const cached = getCached<T>(key, nowSec, dbPath);
  if (cached !== null) {
    return { value: cached, cacheHit: true };
  }

  const fresh = await fetcher();
  setCached(key, fresh, ttlSeconds, nowSec, dbPath);
  return { value: fresh, cacheHit: false };
}

export async function withCache<T>(
  key: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>,
  nowSec: number = Math.floor(Date.now() / 1000),
  dbPath?: string,
): Promise<T> {
  const { value } = await withCacheMeta(key, ttlSeconds, fetcher, nowSec, dbPath);
  return value;
}
