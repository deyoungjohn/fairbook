import type { Metadata } from 'next';
import { AppShell } from '@/components/AppShell';
import { AuditVerifier } from '@/components/AuditVerifier';

export const metadata: Metadata = {
  title: 'Audit Verifier — Fairbook',
  description:
    'Verify Fairbook salted Merkle proofs against Solana Mainnet Memo attestations with the 1-Byte Tamper Simulator.',
};

export default function VerifierDefaultPage() {
  return (
    <AppShell>
      <AuditVerifier txSig="demo" />
    </AppShell>
  );
}
