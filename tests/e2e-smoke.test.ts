import { Keypair } from '@solana/web3.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GET as getLeaderboard } from '@/app/api/leaderboard/route';
import { GET as getVerify } from '@/app/api/verify/[txSig]/route';
import { closeDb } from '@/lib/db';
import { buildDemoAuditProofAndCert, DEMO_WALLET_ADDRESS } from '@/lib/demo-proof';
import { buildDemoTreasuryReport, DEMO_HOLDINGS, DEMO_LP_FIXTURES } from '@/lib/demo-treasury';
import {
  ACCOUNTING_DISCLAIMER,
  generateGaapCsv,
  generatePrintableAuditHtml,
} from '@/lib/export';
import { calculateLpCostBasis } from '@/lib/lp-cost-basis';
import {
  buildFairbookMemoTx,
  createFairbookMemoCert,
  MAX_FAIRBOOK_CERT_BYTES,
  MEMO_PROGRAM_ID,
} from '@/lib/memo';
import { buildAuditProofPackage, verifySaltedMerkleProof } from '@/lib/merkle';
import { valueTreasuryHoldings } from '@/lib/valuation';

describe('Phase 7 — End-to-End Offline User Journey Smoke Test', () => {
  const originalCgKey = process.env.COINGECKO_API_KEY;
  const originalHeliusKey = process.env.HELIUS_API_KEY;

  beforeEach(() => {
    closeDb();
    process.env.FAIRBOOK_DB_PATH = ':memory:';
    delete process.env.COINGECKO_API_KEY;
    delete process.env.HELIUS_API_KEY;
  });

  afterEach(() => {
    if (originalCgKey === undefined) delete process.env.COINGECKO_API_KEY;
    else process.env.COINGECKO_API_KEY = originalCgKey;

    if (originalHeliusKey === undefined) delete process.env.HELIUS_API_KEY;
    else process.env.HELIUS_API_KEY = originalHeliusKey;

    delete process.env.FAIRBOOK_DB_PATH;
    closeDb();
  });

  it('1. GET /api/leaderboard returns 200 with 12 DAOs, aggregate Spot > LARV, and corporate benchmarks', async () => {
    const res = await getLeaderboard(new Request('http://localhost/api/leaderboard'));
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.daos).toHaveLength(12);
    expect(body.aggregates.totalSpotUsd).toBeGreaterThan(body.aggregates.totalLarvUsd);
    expect(body.corporateBenchmarks.length).toBeGreaterThanOrEqual(4);
  });

  it('2. Demo treasury weekday vs. Saturday weekend close downgrades TSLAx/SPYx, lock toggle forces L3, and waterfall conserves', () => {
    const solMint = DEMO_HOLDINGS[0].mint;
    const weekday = valueTreasuryHoldings(DEMO_HOLDINGS, {
      valuationDate: new Date('2026-06-10T15:00:00Z'),
    });
    const weekendWithLock = valueTreasuryHoldings(DEMO_HOLDINGS, {
      valuationDate: new Date('2026-06-13T16:00:00Z'),
      lockedMints: [solMint],
    });

    expect(weekday.valuation.offHoursDowngradeCount).toBe(0);
    expect(weekendWithLock.valuation.offHoursDowngradeCount).toBe(2);

    const tslax = weekendWithLock.valuedHoldings.find((h) => h.symbol === 'TSLAx');
    const spyx = weekendWithLock.valuedHoldings.find((h) => h.symbol === 'SPYx');
    const lockedSol = weekendWithLock.valuedHoldings.find((h) => h.mint === solMint);

    expect(tslax?.asc820Level).toBe(2);
    expect(spyx?.asc820Level).toBe(2);
    expect(lockedSol?.asc820Level).toBe(3);
    expect(lockedSol?.markedLockedInUi).toBe(true);

    const wf = weekendWithLock.valuation.waterfall;
    const deductions =
      wf.dustQuarantineDeductionUsd +
      wf.anomalousDeductionUsd +
      wf.thinDepthDeductionUsd +
      wf.offHoursEquityDeductionUsd +
      wf.lockedDeductionUsd +
      wf.illiquidFloorDeductionUsd;
    expect(wf.grossSpotUsd - deductions).toBeCloseTo(wf.finalLarvUsd, 6);
  });

  it('3. Proof -> <260B Memo Cert -> read-only spl-memo tx -> Web Crypto verify passes clean and fails +$0.01 tamper', async () => {
    const report = buildDemoTreasuryReport(DEMO_WALLET_ADDRESS, '2026-06-10T15:00:00.000Z', []);
    const lpSummary = calculateLpCostBasis(
      DEMO_LP_FIXTURES[0].events,
      'fifo',
      DEMO_LP_FIXTURES[0].currentValueUsd,
      'coingecko_liquidity_events',
    );

    const proof = await buildAuditProofPackage(report, [lpSummary]);
    const cert = createFairbookMemoCert({
      periodId: proof.periodId,
      merkleRoot: proof.merkleRoot,
      spotUsd: proof.spotUsd,
      larvUsd: proof.larvUsd,
      policyHash: proof.policyHash,
    });

    expect(new TextEncoder().encode(JSON.stringify(cert)).length).toBeLessThan(
      MAX_FAIRBOOK_CERT_BYTES,
    );

    const signer = Keypair.generate().publicKey;
    const tx = buildFairbookMemoTx(signer, cert);
    expect(tx.instructions).toHaveLength(1);
    expect(tx.instructions[0].programId.equals(MEMO_PROGRAM_ID)).toBe(true);
    expect(tx.instructions[0].keys).toEqual([
      { pubkey: signer, isSigner: true, isWritable: false },
    ]);

    const cleanVerify = await verifySaltedMerkleProof(
      proof.leaves.map((l) => ({ nonce: l.nonce, data: l.data })),
      cert.merkle_root,
    );
    expect(cleanVerify.verified).toBe(true);

    // 1-Byte Tamper (+$0.01 on first holding)
    const tamperedLeaves = proof.leaves.map((l, idx) => {
      if (idx !== 0) return { nonce: l.nonce, data: l.data };
      const rec = { ...(l.data as Record<string, unknown>) };
      rec.spotUsd = Math.round(((rec.spotUsd as number) + 0.01) * 100) / 100;
      return { nonce: l.nonce, data: rec };
    });

    const tamperedVerify = await verifySaltedMerkleProof(tamperedLeaves, cert.merkle_root);
    expect(tamperedVerify.verified).toBe(false);
    expect(tamperedVerify.recomputedRoot).not.toBe(cert.merkle_root);
  });

  it('4. GET /api/verify/demo returns 200 with cert matching deterministic demo proof package', async () => {
    const { proof } = await buildDemoAuditProofAndCert();
    const res = await getVerify(new Request('http://localhost/api/verify/demo'), {
      params: Promise.resolve({ txSig: 'demo' }),
    });
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.cert.merkle_root).toBe(proof.merkleRoot);
    const verified = await verifySaltedMerkleProof(
      proof.leaves.map((l) => ({ nonce: l.nonce, data: l.data })),
      body.cert.merkle_root,
    );
    expect(verified.verified).toBe(true);
  });

  it('5. GAAP CSV and Printable HTML exports both include ACCOUNTING_DISCLAIMER', () => {
    const report = buildDemoTreasuryReport(DEMO_WALLET_ADDRESS, '2026-06-10T15:00:00.000Z', []);
    const csv = generateGaapCsv(report);
    const html = generatePrintableAuditHtml(report);

    expect(csv).toContain(ACCOUNTING_DISCLAIMER);
    expect(html).toContain(ACCOUNTING_DISCLAIMER);
  });
});
