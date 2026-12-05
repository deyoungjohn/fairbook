import type { Metadata } from 'next';
import { AppShell } from '@/components/AppShell';
import { TreasuryWorkstation } from '@/components/TreasuryWorkstation';
import daoWatchlist from '@/data/dao-watchlist.json';
import type { DaoWatchlistEntry } from '@/lib/types';

export const metadata: Metadata = {
  title: 'Treasury Workstation — Fairbook',
  description:
    'Interactive ASC 820 classification, LARV waterfall, LP cost-basis reconciler, and GAAP/IFRS workpaper exports.',
};

const DEFAULT_WORKSTATION_ADDRESS = 'Du3Ysj1wKbxPKkuPPnvzQLQh8oMSVifs3jGZjJWXFmHN';

export default function WorkstationDefaultPage() {
  const watchlistEntry = (daoWatchlist as DaoWatchlistEntry[]).find(
    (entry) => entry.address === DEFAULT_WORKSTATION_ADDRESS,
  );

  return (
    <AppShell
      title="Treasury Workstation"
      subtitle="Inspect ASC 820 fair-value tiers, DEX liquidity haircuts, LP cost basis, and export GAAP workpapers."
    >
      <TreasuryWorkstation
        address={DEFAULT_WORKSTATION_ADDRESS}
        initialLabel={watchlistEntry?.label ?? 'Marinade Reserve'}
      />
    </AppShell>
  );
}
