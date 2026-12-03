import { LeaderboardTable } from '@/components/LeaderboardTable';
import { getLeaderboardData } from '@/lib/leaderboard';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const data = await getLeaderboardData();
  return <LeaderboardTable initialData={data} />;
}
