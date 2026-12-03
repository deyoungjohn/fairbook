import { describe, expect, it } from 'vitest';
import { buildDemoTreasuryReport, DEMO_LP_FIXTURES } from '@/lib/demo-treasury';
import {
  ACCOUNTING_DISCLAIMER,
  generateAuditProofJson,
  generateGaapCsv,
  generatePrintableAuditHtml,
} from '@/lib/export';
import { calculateLpCostBasis } from '@/lib/lp-cost-basis';

const DEMO_WALLET = 'Du3Ysj1wKbxPKkuPPnvzQLQh8oMSVifs3jGZjJWXFmHN';
const SOL_MINT = 'So11111111111111111111111111111111111111112';

describe('Phase 4 — GAAP/IFRS Export Utilities (export.ts)', () => {
  it('generateGaapCsv escapes RFC-4180 characters, includes KPIs, active + dust + locked rows, LP summary, and disclaimer', () => {
    const report = buildDemoTreasuryReport(
      DEMO_WALLET,
      '2026-06-10T15:00:00.000Z',
      [SOL_MINT],
    );

    // Inject special characters (comma + quotes) to verify RFC-4180 escaping
    report.valuedHoldings[0] = {
      ...report.valuedHoldings[0],
      name: 'Solana, "Wrapped" Token',
    };

    const lpSummary = calculateLpCostBasis(
      DEMO_LP_FIXTURES[0].events,
      'fifo',
      DEMO_LP_FIXTURES[0].currentValueUsd,
      'coingecko_liquidity_events',
    );

    const csv = generateGaapCsv(report, [lpSummary]);

    expect(csv).toContain('"Solana, ""Wrapped"" Token"');
    expect(csv).toContain(`Treasury Address,${DEMO_WALLET}`);
    expect(csv).toContain(`Policy Hash,${report.policyHash}`);
    expect(csv).toContain('Gross Spot NAV (USD)');
    expect(csv).toContain('Realizable LARV (USD)');
    expect(csv).toContain('SOL,');
    expect(csv).toContain('AIRDROP,');
    expect(csv).toContain('Contractually locked/vesting (ASU 2023-08 sale-restriction disclosure)');
    expect(csv).toContain('LP Cost-Basis Summaries');
    expect(csv).toContain('CG Liquidity Events');
    expect(csv).toContain(ACCOUNTING_DISCLAIMER);
  });

  it('generateAuditProofJson produces valid JSON with policyHash, summary, holdings, dust, and disclaimer', () => {
    const report = buildDemoTreasuryReport(DEMO_WALLET, '2026-06-10T15:00:00.000Z', []);
    const rawJson = generateAuditProofJson(report, []);
    const parsed = JSON.parse(rawJson);

    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.app).toBe('fairbook');
    expect(parsed.address).toBe(DEMO_WALLET);
    expect(parsed.policyHash).toBe(report.policyHash);
    expect(parsed.summary.totalLarvUsd).toBeCloseTo(report.valuation.totalLarvUsd, 6);
    expect(parsed.valuedHoldings.length).toBe(report.valuedHoldings.length);
    expect(parsed.quarantinedDust.length).toBe(report.quarantinedDust.length);
    expect(parsed.disclaimer).toBe(ACCOUNTING_DISCLAIMER);
  });

  it('generatePrintableAuditHtml escapes HTML entities and includes address, policyHash, KPIs, and disclaimer', () => {
    const report = buildDemoTreasuryReport(DEMO_WALLET, '2026-06-10T15:00:00.000Z', []);
    report.valuedHoldings[0] = {
      ...report.valuedHoldings[0],
      name: '<script>alert("xss")</script> & Co',
    };

    const html = generatePrintableAuditHtml(report);

    expect(html).not.toContain('<script>alert("xss")</script>');
    expect(html).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; Co');
    expect(html).toContain(DEMO_WALLET);
    expect(html).toContain(report.policyHash);
    expect(html).toContain('Gross Spot NAV');
    expect(html).toContain('Realizable LARV');
    expect(html).toContain(ACCOUNTING_DISCLAIMER);
  });
});

describe('Phase 4 — Demo Treasury Weekend Close Downgrade', () => {
  it('downgrades TSLAx and SPYx from Level 1 -> Level 2 when toggling weekday open to Saturday', () => {
    const weekday = buildDemoTreasuryReport(DEMO_WALLET, '2026-06-10T15:00:00.000Z', []);
    const weekend = buildDemoTreasuryReport(DEMO_WALLET, '2026-06-13T16:00:00.000Z', []);

    expect(weekday.valuation.offHoursDowngradeCount).toBe(0);
    expect(weekend.valuation.offHoursDowngradeCount).toBe(2);

    const tslaxWeekday = weekday.valuedHoldings.find((h) => h.symbol === 'TSLAx');
    const spyxWeekday = weekday.valuedHoldings.find((h) => h.symbol === 'SPYx');
    expect(tslaxWeekday?.asc820Level).toBe(1);
    expect(spyxWeekday?.asc820Level).toBe(1);

    const tslaxWeekend = weekend.valuedHoldings.find((h) => h.symbol === 'TSLAx');
    const spyxWeekend = weekend.valuedHoldings.find((h) => h.symbol === 'SPYx');
    expect(tslaxWeekend?.asc820Level).toBe(2);
    expect(spyxWeekend?.asc820Level).toBe(2);
    expect(weekend.valuation.totalLarvUsd).toBeLessThan(weekday.valuation.totalLarvUsd);
  });
});
