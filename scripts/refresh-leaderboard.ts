import {
  computeLeaderboardAggregates,
  refreshLeaderboardSnapshots,
} from '@/lib/leaderboard';

async function main() {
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
