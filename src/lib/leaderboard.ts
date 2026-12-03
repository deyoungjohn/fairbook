import daoWatchlist from '@/data/dao-watchlist.json';
import {
  fetchPublicTreasuries,
  MissingProviderKeyError,
  type CoinGeckoClientOptions,
} from '@/lib/coingecko';
import { getDb } from '@/lib/db';
import { buildTreasuryReport, type TreasuryEnrichmentOptions } from '@/lib/treasury';
import type {
  CorporateBenchmarkSource,
  CorporateTreasuryBenchmark,
  DaoWatchlistEntry,
  LeaderboardAggregates,
  LeaderboardApiResponse,
  LeaderboardDaoRow,
  LeaderboardDataSource,
} from '@/lib/types';

export interface LeaderboardOptions extends TreasuryEnrichmentOptions {
  valuationTimestamp?: string;
}

const WATCHLIST = daoWatchlist as DaoWatchlistEntry[];

interface SnapshotDbRow {
  address: string;
  label: string;
  spot_usd: number;
  larv_usd: number;
  realizable_ratio: number;
  level1_pct: number;
  level2_pct: number;
  level3_pct: number;
  snapshot_json: string;
  updated_at: number;
}

export function upsertLeaderboardSnapshot(
  row: LeaderboardDaoRow,
  snapshotPayload: unknown,
  dbPath?: string,
): void {
  const db = getDb(dbPath);
  const updatedAtSec = Math.floor(Date.parse(row.updatedAt) / 1000) || Math.floor(Date.now() / 1000);
  const storedJson = JSON.stringify({
    category: row.category,
    haircutUsd: row.haircutUsd,
    haircutPct: row.haircutPct,
    anomalousFlags: row.anomalousFlags,
    offHoursDowngrades: row.offHoursDowngrades,
    dataSource: row.dataSource,
    payload: snapshotPayload,
  });

  db.prepare(
    `INSERT INTO leaderboard_snapshots (
       address, label, spot_usd, larv_usd, realizable_ratio,
       level1_pct, level2_pct, level3_pct, snapshot_json, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(address) DO UPDATE SET
       label = excluded.label,
       spot_usd = excluded.spot_usd,
       larv_usd = excluded.larv_usd,
       realizable_ratio = excluded.realizable_ratio,
       level1_pct = excluded.level1_pct,
       level2_pct = excluded.level2_pct,
       level3_pct = excluded.level3_pct,
       snapshot_json = excluded.snapshot_json,
       updated_at = excluded.updated_at`,
  ).run(
    row.address,
    row.label,
    row.spotUsd,
    row.larvUsd,
    row.realizableRatio,
    row.level1Pct,
    row.level2Pct,
    row.level3Pct,
    storedJson,
    updatedAtSec,
  );
}

export function getLeaderboardSnapshots(dbPath?: string): LeaderboardDaoRow[] {
  const db = getDb(dbPath);
  const rows = db
    .prepare(
      `SELECT address, label, spot_usd, larv_usd, realizable_ratio,
              level1_pct, level2_pct, level3_pct, snapshot_json, updated_at
       FROM leaderboard_snapshots
       ORDER BY spot_usd DESC`,
    )
    .all() as SnapshotDbRow[];

  return rows.map((r) => {
    let meta: Partial<{
      category: string;
      haircutUsd: number;
      haircutPct: number;
      anomalousFlags: number;
      offHoursDowngrades: number;
      dataSource: LeaderboardDataSource;
    }> = {};
    try {
      meta = JSON.parse(r.snapshot_json);
    } catch {
      meta = {};
    }

    const watchlistMatch = WATCHLIST.find((w) => w.address === r.address);
    const haircutUsd = meta.haircutUsd ?? Math.max(0, r.spot_usd - r.larv_usd);
    const haircutPct =
      meta.haircutPct ?? (r.spot_usd > 0 ? haircutUsd / r.spot_usd : 0);

    return {
      address: r.address,
      label: r.label,
      category: meta.category ?? watchlistMatch?.category ?? 'Solana DAO',
      spotUsd: r.spot_usd,
      larvUsd: r.larv_usd,
      haircutUsd,
      haircutPct,
      realizableRatio: r.realizable_ratio,
      level1Pct: r.level1_pct,
      level2Pct: r.level2_pct,
      level3Pct: r.level3_pct,
      anomalousFlags: meta.anomalousFlags ?? 0,
      offHoursDowngrades: meta.offHoursDowngrades ?? 0,
      updatedAt: new Date(r.updated_at * 1000).toISOString(),
      dataSource: meta.dataSource ?? 'sqlite_live',
    };
  });
}

const SEEDED_PROFILES: Array<{
  spotUsd: number;
  level1Pct: number;
  level2Pct: number;
  level3Pct: number;
  haircutPct: number;
  anomalousFlags: number;
  offHoursDowngrades: number;
}> = [
  { spotUsd: 42_850_000, level1Pct: 78, level2Pct: 14, level3Pct: 8, haircutPct: 0.084, anomalousFlags: 1, offHoursDowngrades: 0 },
  { spotUsd: 31_400_000, level1Pct: 88, level2Pct: 9, level3Pct: 3, haircutPct: 0.042, anomalousFlags: 0, offHoursDowngrades: 0 },
  { spotUsd: 18_920_000, level1Pct: 52, level2Pct: 26, level3Pct: 22, haircutPct: 0.215, anomalousFlags: 2, offHoursDowngrades: 1 },
  { spotUsd: 26_500_000, level1Pct: 92, level2Pct: 6, level3Pct: 2, haircutPct: 0.028, anomalousFlags: 0, offHoursDowngrades: 0 },
  { spotUsd: 14_750_000, level1Pct: 81, level2Pct: 14, level3Pct: 5, haircutPct: 0.065, anomalousFlags: 0, offHoursDowngrades: 0 },
  { spotUsd: 9_640_000, level1Pct: 64, level2Pct: 21, level3Pct: 15, haircutPct: 0.148, anomalousFlags: 1, offHoursDowngrades: 1 },
  { spotUsd: 12_380_000, level1Pct: 69, level2Pct: 19, level3Pct: 12, haircutPct: 0.122, anomalousFlags: 1, offHoursDowngrades: 0 },
  { spotUsd: 8_120_000, level1Pct: 44, level2Pct: 28, level3Pct: 28, haircutPct: 0.268, anomalousFlags: 3, offHoursDowngrades: 0 },
  { spotUsd: 5_430_000, level1Pct: 74, level2Pct: 18, level3Pct: 8, haircutPct: 0.092, anomalousFlags: 0, offHoursDowngrades: 0 },
  { spotUsd: 4_890_000, level1Pct: 61, level2Pct: 27, level3Pct: 12, haircutPct: 0.156, anomalousFlags: 2, offHoursDowngrades: 0 },
  { spotUsd: 3_760_000, level1Pct: 71, level2Pct: 20, level3Pct: 9, haircutPct: 0.104, anomalousFlags: 1, offHoursDowngrades: 0 },
  { spotUsd: 6_210_000, level1Pct: 84, level2Pct: 11, level3Pct: 5, haircutPct: 0.055, anomalousFlags: 0, offHoursDowngrades: 0 },
];

export function buildSeededLeaderboardSnapshots(): LeaderboardDaoRow[] {
  const seededTimestamp = '2026-12-03T12:00:00.000Z';

  return WATCHLIST.map((entry, idx) => {
    const profile = SEEDED_PROFILES[idx % SEEDED_PROFILES.length];
    const spotUsd = profile.spotUsd;
    const haircutUsd = Math.round(spotUsd * profile.haircutPct);
    const larvUsd = spotUsd - haircutUsd;
    const realizableRatio = spotUsd > 0 ? larvUsd / spotUsd : 1;

    return {
      address: entry.address,
      label: entry.label,
      category: entry.category,
      spotUsd,
      larvUsd,
      haircutUsd,
      haircutPct: profile.haircutPct,
      realizableRatio,
      level1Pct: profile.level1Pct,
      level2Pct: profile.level2Pct,
      level3Pct: profile.level3Pct,
      anomalousFlags: profile.anomalousFlags,
      offHoursDowngrades: profile.offHoursDowngrades,
      updatedAt: seededTimestamp,
      dataSource: 'seeded_demo' as const,
    };
  }).sort((a, b) => b.spotUsd - a.spotUsd);
}

export function getSeededCorporateBenchmarks(): CorporateTreasuryBenchmark[] {
  return [
    {
      name: 'Strategy (MicroStrategy)',
      symbol: 'MSTR',
      country: 'US',
      coinId: 'bitcoin',
      totalHoldings: 478_740,
      totalEntryValueUsd: 31_100_000_000,
      totalCurrentValueUsd: 45_480_000_000,
      percentageOfTotalSupply: 2.28,
    },
    {
      name: 'MARA Holdings',
      symbol: 'MARA',
      country: 'US',
      coinId: 'bitcoin',
      totalHoldings: 45_659,
      totalEntryValueUsd: 2_890_000_000,
      totalCurrentValueUsd: 4_337_000_000,
      percentageOfTotalSupply: 0.217,
    },
    {
      name: 'DeFi Development Corp',
      symbol: 'DFDV',
      country: 'US',
      coinId: 'solana',
      totalHoldings: 609_190,
      totalEntryValueUsd: 96_500_000,
      totalCurrentValueUsd: 121_838_000,
      percentageOfTotalSupply: 0.118,
    },
    {
      name: 'SOL Strategies',
      symbol: 'HODL',
      country: 'CA',
      coinId: 'solana',
      totalHoldings: 392_667,
      totalEntryValueUsd: 62_400_000,
      totalCurrentValueUsd: 78_533_400,
      percentageOfTotalSupply: 0.076,
    },
    {
      name: 'Upexi Inc.',
      symbol: 'UPXI',
      country: 'US',
      coinId: 'solana',
      totalHoldings: 326_347,
      totalEntryValueUsd: 54_100_000,
      totalCurrentValueUsd: 65_269_400,
      percentageOfTotalSupply: 0.063,
    },
  ];
}

export function computeLeaderboardAggregates(daos: LeaderboardDaoRow[]): LeaderboardAggregates {
  const totalSpotUsd = daos.reduce((sum, d) => sum + d.spotUsd, 0);
  const totalLarvUsd = daos.reduce((sum, d) => sum + d.larvUsd, 0);
  const totalHaircutUsd = totalSpotUsd - totalLarvUsd;
  const aggregateHaircutPct = totalSpotUsd > 0 ? totalHaircutUsd / totalSpotUsd : 0;
  const aggregateRealizableRatio = totalSpotUsd > 0 ? totalLarvUsd / totalSpotUsd : 1;
  const totalAnomalousFlags = daos.reduce((sum, d) => sum + d.anomalousFlags, 0);

  return {
    treasuryCount: daos.length,
    totalSpotUsd,
    totalLarvUsd,
    totalHaircutUsd,
    aggregateHaircutPct,
    aggregateRealizableRatio,
    totalAnomalousFlags,
  };
}

export async function refreshLeaderboardSnapshots(
  options: LeaderboardOptions = {},
): Promise<{ refreshedCount: number; daos: LeaderboardDaoRow[]; warnings: string[] }> {
  const warnings: string[] = [];
  const refreshed: LeaderboardDaoRow[] = [];

  for (const entry of WATCHLIST) {
    try {
      const report = await buildTreasuryReport(entry.address, options);
      const v = report.valuation;
      const row: LeaderboardDaoRow = {
        address: entry.address,
        label: entry.label,
        category: entry.category,
        spotUsd: v.totalSpotUsd,
        larvUsd: v.totalLarvUsd,
        haircutUsd: v.totalHaircutUsd,
        haircutPct: v.totalHaircutPct,
        realizableRatio: v.realizableRatio,
        level1Pct: v.level1Pct,
        level2Pct: v.level2Pct,
        level3Pct: v.level3Pct,
        anomalousFlags: v.anomalousCount,
        offHoursDowngrades: v.offHoursDowngradeCount,
        updatedAt: report.fetchedAt,
        dataSource: 'sqlite_live',
      };
      upsertLeaderboardSnapshot(row, report.valuation, options.dbPath);
      refreshed.push(row);
    } catch (err) {
      if (err instanceof MissingProviderKeyError) {
        throw err;
      }
      warnings.push(
        `Failed to refresh ${entry.label} (${entry.address.slice(0, 6)}...): ${
          err instanceof Error ? err.message : 'Unknown error'
        }`,
      );
    }
  }

  return {
    refreshedCount: refreshed.length,
    daos: refreshed,
    warnings,
  };
}

export async function getLeaderboardData(
  options: LeaderboardOptions = {},
): Promise<LeaderboardApiResponse> {
  const warnings: string[] = [];

  let daos = getLeaderboardSnapshots(options.dbPath);
  let dataSource: LeaderboardDataSource = 'sqlite_live';

  if (daos.length === 0) {
    daos = buildSeededLeaderboardSnapshots();
    dataSource = 'seeded_demo';
  }

  const cgOptions: CoinGeckoClientOptions = {
    apiKey: options.coingeckoApiKey,
    fetchFn: options.fetchFn,
    dbPath: options.dbPath,
    nowSec: options.nowSec,
  };

  let corporateBenchmarks: CorporateTreasuryBenchmark[] = [];
  let corporateSource: CorporateBenchmarkSource = 'coingecko_live';

  try {
    const [solRes, btcRes] = await Promise.all([
      fetchPublicTreasuries('solana', cgOptions),
      fetchPublicTreasuries('bitcoin', cgOptions),
    ]);

    const solCompanies = (solRes.companies ?? []).slice(0, 5).map((c) => ({
      name: c.name,
      symbol: c.symbol,
      country: c.country,
      coinId: 'solana' as const,
      totalHoldings: c.total_holdings,
      totalEntryValueUsd: c.total_entry_value_usd,
      totalCurrentValueUsd: c.total_current_value_usd,
      percentageOfTotalSupply: c.percentage_of_total_supply,
    }));

    const btcCompanies = (btcRes.companies ?? []).slice(0, 5).map((c) => ({
      name: c.name,
      symbol: c.symbol,
      country: c.country,
      coinId: 'bitcoin' as const,
      totalHoldings: c.total_holdings,
      totalEntryValueUsd: c.total_entry_value_usd,
      totalCurrentValueUsd: c.total_current_value_usd,
      percentageOfTotalSupply: c.percentage_of_total_supply,
    }));

    corporateBenchmarks = [...solCompanies, ...btcCompanies];
    if (corporateBenchmarks.length === 0) {
      corporateBenchmarks = getSeededCorporateBenchmarks();
      corporateSource = 'seeded_benchmark';
    }
  } catch {
    corporateBenchmarks = getSeededCorporateBenchmarks();
    corporateSource = 'seeded_benchmark';
    warnings.push('Using seeded corporate public-treasury benchmarks (CoinGecko API key unset or unreachable).');
  }

  const aggregates = computeLeaderboardAggregates(daos);
  const updatedAt = daos[0]?.updatedAt ?? new Date().toISOString();

  return {
    daos,
    aggregates,
    corporateBenchmarks,
    dataSource,
    corporateSource,
    updatedAt,
    warnings,
  };
}
