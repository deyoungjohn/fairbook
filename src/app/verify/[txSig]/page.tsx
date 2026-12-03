import { AuditVerifier } from '@/components/AuditVerifier';

export default async function VerifyPage({
  params,
}: {
  params: Promise<{ txSig: string }>;
}) {
  const { txSig } = await params;
  return <AuditVerifier txSig={txSig} />;
}
