import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/treasury/[address]/route';
import { closeDb } from '@/lib/db';
import { TOKEN_2022_PROGRAM_ID, WRAPPED_SOL_MINT } from '@/lib/helius';
import { getUsEquityMarketStatus, isUsEquityMarketClosed } from '@/lib/market-hours';
import type { EnrichedHolding, ValuationPolicy } from '@/lib/types';
import {
  classifyAndValueHolding,
  computePolicyHash,
  DEFAULT_VALUATION_POLICY,
  valueTreasuryHoldings,
} from '@/lib/valuation';

const TEST_WALLET = 'Du3Ysj1wKbxPKkuPPnvzQLQh8oMSVifs3jGZjJWXFmHN';
const TSLAX_MINT = 'XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB';
const SPYX_MINT = 'XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W';
const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const SOL_POOL = '58oQChx4yWmvKdwLLZzBi4ChoCc2fqCUWBkwMihLYQo2';
const TSLAX_POOL = '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin';

// Wednesday June 10, 2026 14:00 UTC = 10:00 EDT (NYSE open)
const WEEKDAY_OPEN = new Date('2026-06-10T14:00:00Z');
// Saturday June 13, 2026 16:00 UTC = 12:00 EDT (weekend)
const SATURDAY_NOON = new Date('2026-06-13T16:00:00Z');

function makeHolding(overrides: Partial<EnrichedHolding> = {}): EnrichedHolding {
  return {
    mint: WRAPPED_SOL_MINT,
    symbol: 'SOL',
    name: 'Solana',
    decimals: 9,
    uiAmount: 100,
    tokenProgram: 'spl-token',
    isTokenizedEquity: false,
    priceUsd: 200,
    spotUsd: 20_000,
    volume24hUsd: 50_000_000,
    usableDepthUsd: 10_000_000,
    anomalousTradeRatio: 0,
    topPool: null,
    coingeckoId: 'solana',
    ...overrides,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Phase 2 — US Equity Market Hours (market-hours.ts)', () => {
  it('recognizes open NYSE hours and exact 09:30 / 16:00 ET boundaries (EDT)', () => {
    // 2026-06-10 is EDT (UTC-4): 09:30 ET = 13:30 UTC, 16:00 ET = 20:00 UTC
    expect(isUsEquityMarketClosed(new Date('2026-06-10T14:00:00Z'))).toBe(false);
    expect(getUsEquityMarketStatus(new Date('2026-06-10T13:30:00Z'))).toMatchObject({
      isClosed: false,
      reason: 'open',
      timeEt: '09:30',
    });
    expect(getUsEquityMarketStatus(new Date('2026-06-10T13:29:00Z'))).toMatchObject({
      isClosed: true,
      reason: 'after_hours',
      timeEt: '09:29',
    });
    expect(getUsEquityMarketStatus(new Date('2026-06-10T19:59:00Z'))).toMatchObject({
      isClosed: false,
      reason: 'open',
      timeEt: '15:59',
    });
    expect(getUsEquityMarketStatus(new Date('2026-06-10T20:00:00Z'))).toMatchObject({
      isClosed: true,
      reason: 'after_hours',
      timeEt: '16:00',
    });
  });

  it('marks Saturdays and Sundays as closed with reason weekend', () => {
    expect(getUsEquityMarketStatus(SATURDAY_NOON)).toMatchObject({
      isClosed: true,
      reason: 'weekend',
    });
    expect(getUsEquityMarketStatus(new Date('2026-06-14T15:00:00Z'))).toMatchObject({
      isClosed: true,
      reason: 'weekend',
    });
  });

  it('marks 2026 NYSE holidays as closed with reason nyse_holiday', () => {
    // 2026-07-03 (Observed Independence Day), 2026-11-26 (Thanksgiving), 2026-12-25 (Christmas)
    expect(getUsEquityMarketStatus(new Date('2026-07-03T15:00:00Z'))).toMatchObject({
      isClosed: true,
      reason: 'nyse_holiday',
      isoDateEt: '2026-07-03',
    });
    expect(getUsEquityMarketStatus(new Date('2026-11-26T16:00:00Z'))).toMatchObject({
      isClosed: true,
      reason: 'nyse_holiday',
      isoDateEt: '2026-11-26',
    });
    expect(getUsEquityMarketStatus(new Date('2026-12-25T16:00:00Z'))).toMatchObject({
      isClosed: true,
      reason: 'nyse_holiday',
      isoDateEt: '2026-12-25',
    });
  });
});

describe('Phase 2 — ASC 820 Valuation & LARV Engine (valuation.ts)', () => {
  it('Priority 1: quarantines spam/dust (<$100 spot & <$5k depth) unless whitelisted', () => {
    const dust = makeHolding({
      mint: 'SpamMint11111111111111111111111111111111111',
      symbol: 'SPAM',
      spotUsd: 42,
      usableDepthUsd: 800,
    });

    const quarantined = classifyAndValueHolding(dust, { valuationDate: WEEKDAY_OPEN });
    expect(quarantined.isDustQuarantined).toBe(true);
    expect(quarantined.asc820Level).toBe(3);
    expect(quarantined.larvUsd).toBe(0);
    expect(quarantined.haircutPct).toBe(1);

    // Whitelisted bypasses quarantine and falls through to Priority 3 illiquid floor
    const whitelisted = classifyAndValueHolding(dust, {
      valuationDate: WEEKDAY_OPEN,
      whitelisted: true,
    });
    expect(whitelisted.isDustQuarantined).toBe(false);
    expect(whitelisted.asc820Level).toBe(3);
    expect(whitelisted.larvUsd).toBeCloseTo(42 * 0.15, 6);
  });

  it('Priority 2: locked/vesting override forces Level 3 with ASU 2023-08 disclosure note', () => {
    const sol = makeHolding({ spotUsd: 100_000, usableDepthUsd: 25_000_000 });
    const valued = classifyAndValueHolding(sol, {
      valuationDate: WEEKDAY_OPEN,
      markedLocked: true,
    });

    expect(valued.asc820Level).toBe(3);
    expect(valued.markedLockedInUi).toBe(true);
    expect(valued.haircutPct).toBe(DEFAULT_VALUATION_POLICY.lockedDefaultHaircut);
    expect(valued.larvUsd).toBeCloseTo(65_000, 6);
    expect(valued.classificationNote).toContain('ASU 2023-08');
  });

  it('Priority 3: applies 85% illiquid floor when depth < $10k and 0 LARV when unpriced', () => {
    const illiquid = makeHolding({ spotUsd: 10_000, usableDepthUsd: 7_500 });
    const valued = classifyAndValueHolding(illiquid, { valuationDate: WEEKDAY_OPEN });
    expect(valued.asc820Level).toBe(3);
    expect(valued.haircutPct).toBe(0.85);
    expect(valued.larvUsd).toBeCloseTo(1_500, 6);

    const unpriced = makeHolding({ priceUsd: null, spotUsd: 0, usableDepthUsd: 0 });
    const valuedUnpriced = classifyAndValueHolding(unpriced, {
      valuationDate: WEEKDAY_OPEN,
      whitelisted: true,
    });
    expect(valuedUnpriced.asc820Level).toBe(3);
    expect(valuedUnpriced.larvUsd).toBe(0);
    expect(valuedUnpriced.haircutPct).toBe(1);
  });

  it('Priority 4: downgrades TSLAx/SPYx from Level 1 -> Level 2 on weekends, after-hours, and NYSE holidays', () => {
    const tslax = makeHolding({
      mint: TSLAX_MINT,
      symbol: 'TSLAx',
      isTokenizedEquity: true,
      spotUsd: 10_000,
      usableDepthUsd: 1_000_000,
      volume24hUsd: 2_000_000,
      anomalousTradeRatio: 0,
    });

    const weekdayVal = classifyAndValueHolding(tslax, { valuationDate: WEEKDAY_OPEN });
    expect(weekdayVal.asc820Level).toBe(1);
    expect(weekdayVal.haircutPct).toBe(0);
    expect(weekdayVal.larvUsd).toBe(10_000);

    for (const closedDate of [
      SATURDAY_NOON,
      new Date('2026-06-10T21:00:00Z'), // 17:00 ET after-hours
      new Date('2026-11-26T16:00:00Z'), // Thanksgiving NYSE holiday
    ]) {
      const closedVal = classifyAndValueHolding(tslax, { valuationDate: closedDate });
      expect(closedVal.asc820Level).toBe(2);
      expect(closedVal.classificationNote).toContain('Off-hours US equity downgrade');
      // 0.03 + 10_000 / (2 * 1_000_000) + 0 = 0.035
      expect(closedVal.haircutPct).toBeCloseTo(0.035, 6);
      expect(closedVal.larvUsd).toBeCloseTo(9_650, 6);
    }

    const spyx = makeHolding({
      mint: SPYX_MINT,
      symbol: 'SPYx',
      isTokenizedEquity: true,
      spotUsd: 20_000,
      usableDepthUsd: 2_000_000,
      volume24hUsd: 3_000_000,
      anomalousTradeRatio: 0,
    });
    expect(classifyAndValueHolding(spyx, { valuationDate: SATURDAY_NOON }).asc820Level).toBe(2);
  });

  it('Priority 5: applies Level 2 LARV haircut on thin depth, anomalous ratio, or thin clean volume and caps at 0.95', () => {
    // Thin depth: spot / depth = 0.30 (> 0.20), anomalous = 0.10 (> 0.05)
    // haircut = 30_000 / (2 * 100_000) + 0.5 * 0.10 = 0.15 + 0.05 = 0.20
    const thinAndAnomalous = makeHolding({
      spotUsd: 30_000,
      usableDepthUsd: 100_000,
      volume24hUsd: 1_000_000,
      anomalousTradeRatio: 0.10,
    });
    const valued = classifyAndValueHolding(thinAndAnomalous, { valuationDate: WEEKDAY_OPEN });
    expect(valued.asc820Level).toBe(2);
    expect(valued.isAnomalous).toBe(true);
    expect(valued.haircutPct).toBeCloseTo(0.20, 6);
    expect(valued.larvUsd).toBeCloseTo(24_000, 6);

    // Thin clean 24h volume trigger alone: cleanVol = 100_000 * (1 - 0) = 100_000; spot / cleanVol = 0.15 > 0.10
    const thinVolumeOnly = makeHolding({
      spotUsd: 15_000,
      usableDepthUsd: 500_000,
      volume24hUsd: 100_000,
      anomalousTradeRatio: 0,
    });
    const valuedThinVol = classifyAndValueHolding(thinVolumeOnly, { valuationDate: WEEKDAY_OPEN });
    expect(valuedThinVol.asc820Level).toBe(2);
    expect(valuedThinVol.isAnomalous).toBe(false);
    expect(valuedThinVol.haircutPct).toBeCloseTo(15_000 / (2 * 500_000), 6);

    // Extreme position size caps haircut at maxHaircut (0.95)
    const extreme = makeHolding({
      spotUsd: 500_000,
      usableDepthUsd: 20_000,
      volume24hUsd: 100_000,
      anomalousTradeRatio: 0.40,
    });
    const valuedExtreme = classifyAndValueHolding(extreme, { valuationDate: WEEKDAY_OPEN });
    expect(valuedExtreme.asc820Level).toBe(2);
    expect(valuedExtreme.haircutPct).toBe(0.95);
    expect(valuedExtreme.larvUsd).toBeCloseTo(25_000, 6);
  });

  it('Priority 6: assigns Level 1 with 0% haircut for active principal market', () => {
    const active = makeHolding({
      spotUsd: 50_000,
      usableDepthUsd: 10_000_000,
      volume24hUsd: 50_000_000,
      anomalousTradeRatio: 0.01,
    });
    const valued = classifyAndValueHolding(active, { valuationDate: WEEKDAY_OPEN });
    expect(valued.asc820Level).toBe(1);
    expect(valued.haircutPct).toBe(0);
    expect(valued.larvUsd).toBe(50_000);
    expect(valued.isAnomalous).toBe(false);
  });

  it('computes deterministic policyHash independent of key order and matches node:crypto SHA-256', () => {
    const reordered = Object.fromEntries(
      Object.entries(DEFAULT_VALUATION_POLICY).reverse(),
    ) as unknown as ValuationPolicy;

    const hashA = computePolicyHash(DEFAULT_VALUATION_POLICY);
    const hashB = computePolicyHash(reordered);
    expect(hashA).toBe(hashB);
    expect(hashA).toMatch(/^[0-9a-f]{16}$/);

    // Verify exact match with node:crypto SHA-256
    const sortedKeys = Object.keys(DEFAULT_VALUATION_POLICY).sort();
    const canonicalObj: Record<string, number> = {};
    for (const k of sortedKeys) {
      canonicalObj[k] = DEFAULT_VALUATION_POLICY[k as keyof ValuationPolicy];
    }
    const expected = createHash('sha256')
      .update(JSON.stringify(canonicalObj))
      .digest('hex')
      .slice(0, 16);
    expect(hashA).toBe(expected);

    const modifiedHash = computePolicyHash({
      ...DEFAULT_VALUATION_POLICY,
      lockedDefaultHaircut: 0.45,
    });
    expect(modifiedHash).not.toBe(hashA);
  });

  it('conserves waterfall deductions (grossSpotUsd - sum(deductions) === finalLarvUsd)', () => {
    const holdings: EnrichedHolding[] = [
      makeHolding({ mint: WRAPPED_SOL_MINT, symbol: 'SOL', spotUsd: 100_000, usableDepthUsd: 20_000_000 }),
      makeHolding({
        mint: TSLAX_MINT,
        symbol: 'TSLAx',
        isTokenizedEquity: true,
        spotUsd: 20_000,
        usableDepthUsd: 1_000_000,
        anomalousTradeRatio: 0.08,
      }),
      makeHolding({
        mint: USDC_MINT,
        symbol: 'USDC',
        spotUsd: 50_000,
        usableDepthUsd: 50_000_000,
      }),
      makeHolding({
        mint: 'Illiq11111111111111111111111111111111111111',
        symbol: 'ILLIQ',
        spotUsd: 5_000,
        usableDepthUsd: 4_000,
      }),
      makeHolding({
        mint: 'Dust111111111111111111111111111111111111111',
        symbol: 'DUST',
        spotUsd: 25,
        usableDepthUsd: 100,
      }),
    ];

    const { valuedHoldings, quarantinedDust, valuation } = valueTreasuryHoldings(holdings, {
      valuationDate: SATURDAY_NOON,
      lockedMints: [USDC_MINT],
    });

    expect(quarantinedDust).toHaveLength(1);
    expect(valuedHoldings).toHaveLength(4);
    expect(valuation.offHoursDowngradeCount).toBe(1);
    expect(valuation.anomalousCount).toBe(1);

    const wf = valuation.waterfall;
    const totalDeductions =
      wf.dustQuarantineDeductionUsd +
      wf.anomalousDeductionUsd +
      wf.thinDepthDeductionUsd +
      wf.offHoursEquityDeductionUsd +
      wf.lockedDeductionUsd +
      wf.illiquidFloorDeductionUsd;

    expect(wf.grossSpotUsd - totalDeductions).toBeCloseTo(wf.finalLarvUsd, 6);
    expect(valuation.level1Usd + valuation.level2Usd + valuation.level3Usd).toBeCloseTo(
      valuation.totalLarvUsd,
      6,
    );
    expect(valuation.level1Pct + valuation.level2Pct + valuation.level3Pct).toBeCloseTo(100, 6);
  });
});

describe('Phase 2 — GET /api/treasury/[address] (?at= & ?locked=)', () => {
  const originalFetch = globalThis.fetch;
  const originalCgKey = process.env.COINGECKO_API_KEY;
  const originalHeliusKey = process.env.HELIUS_API_KEY;

  beforeEach(() => {
    closeDb();
    process.env.FAIRBOOK_DB_PATH = ':memory:';
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalCgKey === undefined) delete process.env.COINGECKO_API_KEY;
    else process.env.COINGECKO_API_KEY = originalCgKey;

    if (originalHeliusKey === undefined) delete process.env.HELIUS_API_KEY;
    else process.env.HELIUS_API_KEY = originalHeliusKey;

    delete process.env.FAIRBOOK_DB_PATH;
    closeDb();
  });

  it('returns 400 when ?at= is not a valid timestamp', async () => {
    const req = new Request(`http://localhost/api/treasury/${TEST_WALLET}?at=not-a-date`);
    const res = await GET(req, { params: Promise.resolve({ address: TEST_WALLET }) });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/timestamp/i);
  });

  it('applies weekend downgrade and ?locked= Level 3 override on GET /api/treasury/[address]', async () => {
    process.env.HELIUS_API_KEY = 'test-helius-key';
    process.env.COINGECKO_API_KEY = 'test-cg-key';

    globalThis.fetch = vi.fn(async (input) => {
      const url = String(input);
      if (url.includes('helius-rpc.com')) {
        return jsonResponse({
          jsonrpc: '2.0',
          id: '1',
          result: {
            nativeBalance: { lamports: 10_000_000_000 }, // 10 SOL -> $2,000
            items: [
              {
                id: TSLAX_MINT,
                interface: 'FungibleToken',
                token_info: {
                  symbol: 'TSLAx',
                  balance: 1_000_000_000, // 10 TSLAx -> $3,500
                  decimals: 8,
                  token_program: TOKEN_2022_PROGRAM_ID,
                },
              },
            ],
          },
        });
      }

      if (url.includes('/tokens/multi/')) {
        return jsonResponse({
          data: [
            {
              attributes: {
                address: WRAPPED_SOL_MINT,
                symbol: 'SOL',
                price_usd: '200',
                volume_usd: { h24: '50000000' },
                coingecko_coin_id: 'solana',
              },
            },
            {
              attributes: {
                address: TSLAX_MINT,
                symbol: 'TSLAx',
                price_usd: '350',
                volume_usd: { h24: '2000000' },
                coingecko_coin_id: 'tesla-xstock',
              },
            },
          ],
        });
      }

      if (url.includes(`/tokens/${WRAPPED_SOL_MINT}/pools`)) {
        return jsonResponse({
          data: [
            {
              attributes: {
                address: SOL_POOL,
                reserve_in_usd: '25000000',
                volume_usd: { h24: '15000000' },
                base_token_price_usd: '200',
              },
              relationships: { dex: { data: { id: 'raydium' } } },
            },
          ],
        });
      }

      if (url.includes(`/tokens/${TSLAX_MINT}/pools`)) {
        return jsonResponse({
          data: [
            {
              attributes: {
                address: TSLAX_POOL,
                reserve_in_usd: '1000000',
                volume_usd: { h24: '1500000' },
                base_token_price_usd: '350',
              },
              relationships: { dex: { data: { id: 'raydium' } } },
            },
          ],
        });
      }

      if (url.includes('/trades')) {
        return jsonResponse({ data: [{ attributes: { is_anomalous: false } }] });
      }

      return jsonResponse({ error: 'unexpected url' }, 404);
    }) as typeof fetch;

    const req = new Request(
      `http://localhost/api/treasury/${TEST_WALLET}?at=2026-06-13T16:00:00Z&locked=${WRAPPED_SOL_MINT}`,
    );
    const res = await GET(req, { params: Promise.resolve({ address: TEST_WALLET }) });
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.valuationTimestamp).toBe('2026-06-13T16:00:00.000Z');
    expect(body.policyHash).toMatch(/^[0-9a-f]{16}$/);

    const sol = body.valuedHoldings.find((h: { mint: string }) => h.mint === WRAPPED_SOL_MINT);
    expect(sol.asc820Level).toBe(3);
    expect(sol.markedLockedInUi).toBe(true);
    expect(sol.larvUsd).toBeCloseTo(2000 * 0.65, 4);

    const tslax = body.valuedHoldings.find((h: { mint: string }) => h.mint === TSLAX_MINT);
    expect(tslax.asc820Level).toBe(2);
    expect(tslax.classificationNote).toContain('Off-hours US equity downgrade');
    expect(body.valuation.offHoursDowngradeCount).toBe(1);
  });
});
