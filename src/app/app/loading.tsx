import { AppShell } from '@/components/AppShell';
import { HomePageSkeleton } from '@/components/PageSkeletons';

export default function AppHomeLoading() {
  return (
    <AppShell
      title="Treasury Overview"
      subtitle="Compare what Solana DAO treasuries claim at sticker price vs. what they can actually convert to cash."
    >
      <HomePageSkeleton />
    </AppShell>
  );
}
