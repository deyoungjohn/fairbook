import { AppShell } from '@/components/AppShell';
import { TreasuryWorkstation } from '@/components/TreasuryWorkstation';
import daoWatchlist from '@/data/dao-watchlist.json';
import type { DaoWatchlistEntry } from '@/lib/types';

export default async function WorkstationAddressPage({
  params,
}: {
  params: Promise<{ address: string }>;
}) {
  const { address } = await params;
  const watchlistEntry = (daoWatchlist as DaoWatchlistEntry[]).find(
    (entry) => entry.address === address,
  );

  return (
    <AppShell>
      <TreasuryWorkstation address={address} initialLabel={watchlistEntry?.label} />
    </AppShell>
  );
}
