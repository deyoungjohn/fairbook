import { NextResponse } from 'next/server';
import {
  computeLeaderboardAggregates,
  getLeaderboardData,
  refreshLeaderboardSnapshots,
} from '@/lib/leaderboard';

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const shouldRefresh = searchParams.get('refresh') === '1';
  const extraWarnings: string[] = [];

  if (shouldRefresh) {
    const hasCg = Boolean(process.env.COINGECKO_API_KEY?.trim());
    const hasHelius = Boolean(process.env.HELIUS_API_KEY?.trim());
    if (hasCg && hasHelius) {
      try {
        const res = await refreshLeaderboardSnapshots();
        extraWarnings.push(...res.warnings);
      } catch {
        extraWarnings.push('Live refresh failed; serving cached or seeded snapshots.');
      }
    } else {
      extraWarnings.push(
        'Live refresh skipped (COINGECKO_API_KEY and HELIUS_API_KEY are required); serving cached or seeded snapshots.',
      );
    }
  }

  const data = await getLeaderboardData();
  const aggregates = computeLeaderboardAggregates(data.daos);

  return NextResponse.json(
    {
      ...data,
      aggregates,
      warnings: [...extraWarnings, ...data.warnings],
    },
    { status: 200 },
  );
}
