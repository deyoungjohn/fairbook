import type { Metadata } from 'next';
import { AppShell } from '@/components/AppShell';
import { LeaderboardTable } from '@/components/LeaderboardTable';
import { getLeaderboardData } from '@/lib/leaderboard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'App Home — Solana DAO Leaderboard | Fairbook',
  description:
    'Live Spot-vs.-LARV leaderboard for Solana DAO treasuries benchmarked against CoinGecko Public Treasuries.',
};

export default async function AppHomePage() {
  const data = await getLeaderboardData();
  return (
    <AppShell>
      <LeaderboardTable initialData={data} />
    </AppShell>
  );
}
