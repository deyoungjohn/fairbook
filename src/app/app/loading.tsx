import { AppShell } from '@/components/AppShell';
import { HomePageSkeleton } from '@/components/PageSkeletons';

export default function AppHomeLoading() {
  return (
    <AppShell>
      <HomePageSkeleton />
    </AppShell>
  );
}
