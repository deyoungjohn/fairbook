import daoWatchlist from '@/data/dao-watchlist.json';
import { TreasuryWorkstation } from '@/components/TreasuryWorkstation';
import type { DaoWatchlistEntry } from '@/lib/types';

export default async function TreasuryPage({
  params,
}: {
  params: Promise<{ address: string }>;
}) {
  const { address } = await params;
  const watchlistEntry = (daoWatchlist as DaoWatchlistEntry[]).find(
    (entry) => entry.address === address,
  );

  return <TreasuryWorkstation address={address} initialLabel={watchlistEntry?.label} />;
}
