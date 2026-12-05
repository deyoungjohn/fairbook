import { AppShell } from '@/components/AppShell';
import { WorkstationSkeleton } from '@/components/PageSkeletons';

export default function WorkstationLoading() {
  return (
    <AppShell
      title="Treasury Workstation"
      subtitle="Inspect ASC 820 fair-value tiers, DEX liquidity haircuts, LP cost basis, and export GAAP workpapers."
    >
      <WorkstationSkeleton />
    </AppShell>
  );
}
