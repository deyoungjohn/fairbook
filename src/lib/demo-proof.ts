import { buildDemoTreasuryReport, DEMO_LP_FIXTURES } from '@/lib/demo-treasury';
import { calculateLpCostBasis } from '@/lib/lp-cost-basis';
import { createFairbookMemoCert } from '@/lib/memo';
import { buildAuditProofPackage, type FairbookAuditProofPackage } from '@/lib/merkle';
import type { FairbookMemoCert } from '@/lib/types';

export const DEMO_WALLET_ADDRESS = 'Du3Ysj1wKbxPKkuPPnvzQLQh8oMSVifs3jGZjJWXFmHN';
export const DEMO_VALUATION_TIMESTAMP = '2026-06-10T15:00:00.000Z';

function deterministicDemoNonce(index: number): string {
  return index.toString(16).padStart(2, '0').repeat(32);
}

export async function buildDemoAuditProofAndCert(): Promise<{
  proof: FairbookAuditProofPackage;
  cert: FairbookMemoCert;
}> {
  const report = buildDemoTreasuryReport(DEMO_WALLET_ADDRESS, DEMO_VALUATION_TIMESTAMP, []);
  const lpSummary = calculateLpCostBasis(
    DEMO_LP_FIXTURES[0].events,
    'fifo',
    DEMO_LP_FIXTURES[0].currentValueUsd,
    'coingecko_liquidity_events',
  );

  const leafCount =
    report.valuedHoldings.length + report.quarantinedDust.length + 1;
  const nonces = Array.from({ length: leafCount }, (_, i) => deterministicDemoNonce(i + 1));

  const proof = await buildAuditProofPackage(report, [lpSummary], nonces);
  const cert = createFairbookMemoCert({
    periodId: proof.periodId,
    merkleRoot: proof.merkleRoot,
    spotUsd: proof.spotUsd,
    larvUsd: proof.larvUsd,
    policyHash: proof.policyHash,
  });

  return { proof, cert };
}
