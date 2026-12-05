import { AppShell } from '@/components/AppShell';
import { WorkstationSkeleton } from '@/components/PageSkeletons';

export default function WorkstationLoading() {
  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Treasury Workstation
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-neutral-300">
            Analyze ASC 820 fair-value tiers, DEX liquidity haircuts, LP cost basis, and export GAAP workpapers.
          </p>
        </div>
        <WorkstationSkeleton />
      </div>
    </AppShell>
  );
}
