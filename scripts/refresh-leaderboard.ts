import fs from 'node:fs';
import path from 'node:path';
import {
  computeLeaderboardAggregates,
  refreshLeaderboardSnapshots,
} from '@/lib/leaderboard';

function loadEnvLocal(): void {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  for (const raw of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadEnvLocal();
  console.log('Refreshing Fairbook Solana DAO leaderboard snapshots...');
  const { refreshedCount, daos, warnings } = await refreshLeaderboardSnapshots();
  const agg = computeLeaderboardAggregates(daos);

  console.log(`Refreshed ${refreshedCount} treasuries.`);
  console.log(`Total Spot NAV: $${agg.totalSpotUsd.toLocaleString('en-US', { maximumFractionDigits: 2 })}`);
  console.log(`Total Realizable LARV: $${agg.totalLarvUsd.toLocaleString('en-US', { maximumFractionDigits: 2 })}`);
  console.log(`Aggregate Haircut: ${(agg.aggregateHaircutPct * 100).toFixed(2)}%`);

  if (warnings.length > 0) {
    console.warn('Warnings:', warnings);
  }
}

main().catch((err) => {
  console.error('Leaderboard refresh failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
