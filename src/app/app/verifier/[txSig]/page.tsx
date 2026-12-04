import { AppShell } from '@/components/AppShell';
import { AuditVerifier } from '@/components/AuditVerifier';

export default async function VerifierTxPage({
  params,
}: {
  params: Promise<{ txSig: string }>;
}) {
  const { txSig } = await params;
  return (
    <AppShell>
      <AuditVerifier txSig={txSig} />
    </AppShell>
  );
}
