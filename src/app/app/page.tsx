import type { Metadata } from 'next';
import { AppShell } from '@/components/AppShell';
import { LeaderboardTable } from '@/components/LeaderboardTable';
import { getLeaderboardData } from '@/lib/leaderboard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Home — Solana DAO Leaderboard | Fairbook',
  description:
    'Live Spot-vs.-LARV leaderboard for Solana DAO treasuries benchmarked against CoinGecko Public Treasuries.',
};

export default async function AppHomePage() {
  const data = await getLeaderboardData();
  return (
    <AppShell
      title="Treasury Overview"
      subtitle="Compare what Solana DAO treasuries claim at sticker price vs. what they can actually convert to cash."
    >
      <LeaderboardTable initialData={data} />
    </AppShell>
  );
}
