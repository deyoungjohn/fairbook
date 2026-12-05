import { AppShell } from '@/components/AppShell';
import { AuditVerifier } from '@/components/AuditVerifier';

export default async function VerifierTxPage({
  params,
}: {
  params: Promise<{ txSig: string }>;
}) {
  const { txSig } = await params;
  return (
    <AppShell
      title="Audit Proof Verifier"
      subtitle="Verify salted Merkle audit packages in your browser against onchain Solana Memo attestations."
    >
      <AuditVerifier txSig={txSig} />
    </AppShell>
  );
}
