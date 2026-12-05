import { AppShell } from '@/components/AppShell';
import { VerifierSkeleton } from '@/components/PageSkeletons';

export default function VerifierLoading() {
  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Audit Proof Verifier
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-neutral-300">
            Independently verify salted Merkle audit packages against onchain Solana Memo attestations.
          </p>
        </div>
        <VerifierSkeleton />
      </div>
    </AppShell>
  );
}
