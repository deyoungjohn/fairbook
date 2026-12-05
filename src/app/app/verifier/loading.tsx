import { AppShell } from '@/components/AppShell';
import { VerifierSkeleton } from '@/components/PageSkeletons';

export default function VerifierLoading() {
  return (
    <AppShell
      title="Audit Proof Verifier"
      subtitle="Verify salted Merkle audit packages in your browser against onchain Solana Memo attestations."
    >
      <VerifierSkeleton />
    </AppShell>
  );
}
