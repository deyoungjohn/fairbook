import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import daoWatchlist from '@/data/dao-watchlist.json';
import { GET } from '@/app/api/leaderboard/route';
import { closeDb } from '@/lib/db';
import {
  buildSeededLeaderboardSnapshots,
  computeLeaderboardAggregates,
  getLeaderboardSnapshots,
  upsertLeaderboardSnapshot,
} from '@/lib/leaderboard';
import type { LeaderboardDaoRow } from '@/lib/types';

describe('Phase 6 — Leaderboard SQLite Engine & Seeded Fallback (leaderboard.ts)', () => {
  beforeEach(() => {
    closeDb();
    process.env.FAIRBOOK_DB_PATH = ':memory:';
  });

  afterEach(() => {
    closeDb();
    delete process.env.FAIRBOOK_DB_PATH;
  });

  it('persists and updates snapshots on conflict in leaderboard_snapshots', () => {
    const initial: LeaderboardDaoRow = {
      address: daoWatchlist[0].address,
      label: daoWatchlist[0].label,
      category: daoWatchlist[0].category,
      spotUsd: 10_000_000,
      larvUsd: 9_000_000,
      haircutUsd: 1_000_000,
      haircutPct: 0.1,
      realizableRatio: 0.9,
      level1Pct: 80,
      level2Pct: 15,
      level3Pct: 5,
      anomalousFlags: 1,
      offHoursDowngrades: 0,
      updatedAt: '2026-12-03T12:00:00.000Z',
      dataSource: 'sqlite_live',
    };

    upsertLeaderboardSnapshot(initial, { sample: true }, ':memory:');
    const firstRead = getLeaderboardSnapshots(':memory:');
    expect(firstRead).toHaveLength(1);
    expect(firstRead[0]).toMatchObject({
      address: initial.address,
      spotUsd: 10_000_000,
      larvUsd: 9_000_000,
      anomalousFlags: 1,
    });

    // Update on conflict
    upsertLeaderboardSnapshot(
      {
        ...initial,
        spotUsd: 12_000_000,
        larvUsd: 11_400_000,
        haircutUsd: 600_000,
        haircutPct: 0.05,
        realizableRatio: 0.95,
        anomalousFlags: 0,
      },
      { sample: true, updated: true },
      ':memory:',
    );

    const secondRead = getLeaderboardSnapshots(':memory:');
    expect(secondRead).toHaveLength(1);
    expect(secondRead[0]).toMatchObject({
      spotUsd: 12_000_000,
      larvUsd: 11_400_000,
      realizableRatio: 0.95,
      anomalousFlags: 0,
    });
  });

  it('builds seeded snapshots for all 12 watchlist DAOs with valid ratios and ASC 820 sums', () => {
    const seeded = buildSeededLeaderboardSnapshots();
    expect(seeded).toHaveLength(daoWatchlist.length);
    expect(seeded.length).toBeGreaterThanOrEqual(12);

    const seededAddresses = new Set(seeded.map((d) => d.address));
    for (const entry of daoWatchlist) {
      expect(seededAddresses.has(entry.address)).toBe(true);
    }

    for (const row of seeded) {
      expect(row.larvUsd).toBeLessThanOrEqual(row.spotUsd);
      expect(row.realizableRatio).toBeGreaterThanOrEqual(0);
      expect(row.realizableRatio).toBeLessThanOrEqual(1);
      const pctSum = row.level1Pct + row.level2Pct + row.level3Pct;
      expect(Math.abs(pctSum - 100)).toBeLessThanOrEqual(0.2);
    }
  });

  it('computes exact aggregate Spot, LARV, Haircut, and Realizable Ratio math', () => {
    const rows: LeaderboardDaoRow[] = [
      {
        address: 'A',
        label: 'DAO A',
        category: 'DeFi',
        spotUsd: 1_000_000,
        larvUsd: 900_000,
        haircutUsd: 100_000,
        haircutPct: 0.1,
        realizableRatio: 0.9,
        level1Pct: 80,
        level2Pct: 20,
        level3Pct: 0,
        anomalousFlags: 1,
        offHoursDowngrades: 0,
        updatedAt: '2026-12-03T12:00:00.000Z',
        dataSource: 'seeded_demo',
      },
      {
        address: 'B',
        label: 'DAO B',
        category: 'DeFi',
        spotUsd: 3_000_000,
        larvUsd: 2_300_000,
        haircutUsd: 700_000,
        haircutPct: 700_000 / 3_000_000,
        realizableRatio: 2_300_000 / 3_000_000,
        level1Pct: 60,
        level2Pct: 30,
        level3Pct: 10,
        anomalousFlags: 2,
        offHoursDowngrades: 1,
        updatedAt: '2026-12-03T12:00:00.000Z',
        dataSource: 'seeded_demo',
      },
    ];

    const agg = computeLeaderboardAggregates(rows);
    expect(agg.treasuryCount).toBe(2);
    expect(agg.totalSpotUsd).toBe(4_000_000);
    expect(agg.totalLarvUsd).toBe(3_200_000);
    expect(agg.totalHaircutUsd).toBe(800_000);
    expect(agg.aggregateHaircutPct).toBeCloseTo(0.2, 6);
    expect(agg.aggregateRealizableRatio).toBeCloseTo(0.8, 6);
    expect(agg.totalAnomalousFlags).toBe(3);
  });
});

describe('Phase 6 — GET /api/leaderboard', () => {
  const originalCgKey = process.env.COINGECKO_API_KEY;
  const originalHeliusKey = process.env.HELIUS_API_KEY;

  beforeEach(() => {
    closeDb();
    process.env.FAIRBOOK_DB_PATH = ':memory:';
  });

  afterEach(() => {
    if (originalCgKey === undefined) delete process.env.COINGECKO_API_KEY;
    else process.env.COINGECKO_API_KEY = originalCgKey;

    if (originalHeliusKey === undefined) delete process.env.HELIUS_API_KEY;
    else process.env.HELIUS_API_KEY = originalHeliusKey;

    delete process.env.FAIRBOOK_DB_PATH;
    closeDb();
  });

  it('returns 200 with 12 DAO rows, aggregates, and corporate benchmarks when API keys are unset', async () => {
    delete process.env.COINGECKO_API_KEY;
    delete process.env.HELIUS_API_KEY;

    const res = await GET(new Request('http://localhost/api/leaderboard'));
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.daos).toHaveLength(12);
    expect(body.dataSource).toBe('seeded_demo');
    expect(body.corporateSource).toBe('seeded_benchmark');
    expect(body.corporateBenchmarks.length).toBeGreaterThanOrEqual(4);
    expect(body.aggregates.treasuryCount).toBe(12);
    expect(body.aggregates.totalSpotUsd).toBeGreaterThan(body.aggregates.totalLarvUsd);
  });
});
