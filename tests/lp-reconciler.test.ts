import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/lp-basis/route';
import { closeDb } from '@/lib/db';
import { parseHeliusLpTransactions, WRAPPED_SOL_MINT } from '@/lib/helius';
import {
  calculateLpCostBasis,
  CG_LIQUIDITY_EVENTS_MIN_TS,
  reconcileLpPosition,
  supportsCoinGeckoLiquidityEvents,
} from '@/lib/lp-reconciler';
import type { NormalizedLpEvent } from '@/lib/types';

const TEST_WALLET = 'Du3Ysj1wKbxPKkuPPnvzQLQh8oMSVifs3jGZjJWXFmHN';
const TEST_POOL = '58oQChx4yWmvKdwLLZzBi4ChoCc2fqCUWBkwMihLYQo2';
const OTHER_POOL = '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin';
const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

const TS_MAY_1_CUTOFF = Math.floor(Date.parse('2026-05-01T00:00:00Z') / 1000);
const TS_ONE_SEC_BEFORE = TS_MAY_1_CUTOFF - 1; // 2026-04-30T23:59:59Z
const TS_JUNE_15 = Math.floor(Date.parse('2026-06-15T12:00:00Z') / 1000);
const TS_AUG_1 = Math.floor(Date.parse('2026-08-01T00:00:00Z') / 1000);

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function createGateTestMockFetch(requestedUrls: string[]): typeof fetch {
  return vi.fn(async (input) => {
    const url = String(input);
    requestedUrls.push(url);

    if (url.includes('/liquidity_events')) {
      return jsonResponse({
        data: [
          {
            attributes: {
              tx_hash: 'cg-tx-1',
              block_timestamp: TS_JUNE_15,
              kind: 'add',
              token_a_symbol: 'SOL',
              token_a_amount: '10',
              token_b_symbol: 'USDC',
              token_b_amount: '2000',
              volume_in_usd: '4000',
              maker_address: TEST_WALLET,
            },
          },
        ],
      });
    }

    if (url.includes('api.helius.xyz/v0/addresses/')) {
      return jsonResponse([
        {
          signature: 'helius-tx-add-1',
          timestamp: TS_ONE_SEC_BEFORE,
          type: 'ADD_LIQUIDITY',
          accountData: [{ account: TEST_POOL }],
          tokenTransfers: [
            {
              fromUserAccount: TEST_WALLET,
              toUserAccount: TEST_POOL,
              mint: WRAPPED_SOL_MINT,
              tokenAmount: 5,
            },
            {
              fromUserAccount: TEST_WALLET,
              toUserAccount: TEST_POOL,
              mint: USDC_MINT,
              tokenAmount: 1000,
            },
          ],
        },
      ]);
    }

    if (url.includes('/coins/solana/market_chart/range')) {
      return jsonResponse({
        prices: [[TS_ONE_SEC_BEFORE * 1000, 200]],
      });
    }

    if (url.includes('/coins/usd-coin/market_chart/range')) {
      return jsonResponse({
        prices: [[TS_ONE_SEC_BEFORE * 1000, 1]],
      });
    }

    return jsonResponse({ error: 'unexpected url' }, 404);
  }) as typeof fetch;
}

describe('Phase 3 — Strict DEX/Date Gate (Zero HTTP 400 Guarantee)', () => {
  beforeEach(() => {
    closeDb();
  });

  afterEach(() => {
    closeDb();
  });

  it('enforces exact DEX set and 2026-05-01T00:00:00Z cutoff in supportsCoinGeckoLiquidityEvents', () => {
    expect(CG_LIQUIDITY_EVENTS_MIN_TS).toBe(1777593600);
    expect(supportsCoinGeckoLiquidityEvents('meteora-damm-v2', TS_MAY_1_CUTOFF)).toBe(true);
    expect(supportsCoinGeckoLiquidityEvents('PumpSwap', TS_JUNE_15)).toBe(true);
    expect(supportsCoinGeckoLiquidityEvents('meteora-damm-v2', TS_ONE_SEC_BEFORE)).toBe(false);
    expect(supportsCoinGeckoLiquidityEvents('raydium', TS_AUG_1)).toBe(false);
    expect(supportsCoinGeckoLiquidityEvents('orca', TS_AUG_1)).toBe(false);
    expect(supportsCoinGeckoLiquidityEvents('meteora-dlmm-v1', TS_AUG_1)).toBe(false);
  });

  it('routes meteora-damm-v2 (>= 2026-05-01) and pumpswap (>= 2026-05-01) to /liquidity_events', async () => {
    for (const [dexId, ts] of [
      ['meteora-damm-v2', TS_MAY_1_CUTOFF],
      ['pumpswap', TS_JUNE_15],
    ] as const) {
      closeDb();
      const urls: string[] = [];
      const mockFetch = createGateTestMockFetch(urls);

      const events = await reconcileLpPosition(
        { walletAddress: TEST_WALLET, poolAddress: TEST_POOL, dexId, firstDepositTs: ts },
        {
          apiKey: undefined,
          coingeckoApiKey: 'test-cg-key',
          heliusApiKey: 'test-helius-key',
          fetchFn: mockFetch,
          dbPath: ':memory:',
          nowSec: TS_AUG_1,
        } as never,
      );

      expect(urls.some((u) => u.includes('/liquidity_events'))).toBe(true);
      expect(urls.some((u) => u.includes('api.helius.xyz'))).toBe(false);
      expect(events).toHaveLength(1);
      expect(events[0].pricingSource).toBe('coingecko_liquidity_events');
    }
  });

  it('never calls /liquidity_events for pre-May 2026, raydium, orca, or meteora-dlmm-v1 pools', async () => {
    const blockedCases: Array<[string, number]> = [
      ['meteora-damm-v2', TS_ONE_SEC_BEFORE],
      ['raydium', TS_AUG_1],
      ['orca', TS_AUG_1],
      ['meteora-dlmm-v1', TS_AUG_1],
    ];

    for (const [dexId, firstDepositTs] of blockedCases) {
      closeDb();
      const urls: string[] = [];
      const mockFetch = createGateTestMockFetch(urls);

      const events = await reconcileLpPosition(
        { walletAddress: TEST_WALLET, poolAddress: TEST_POOL, dexId, firstDepositTs },
        {
          coingeckoApiKey: 'test-cg-key',
          heliusApiKey: 'test-helius-key',
          fetchFn: mockFetch,
          dbPath: ':memory:',
          nowSec: TS_AUG_1,
        },
      );

      expect(urls.some((u) => u.includes('/liquidity_events'))).toBe(false);
      expect(urls.some((u) => u.includes('api.helius.xyz'))).toBe(true);
      expect(events).toHaveLength(1);
      expect(events[0].pricingSource).toBe('helius_rpc_plus_cg_history');
      // 5 SOL * $200 + 1000 USDC * $1 = $2,000
      expect(events[0].totalUsdValue).toBeCloseTo(2000, 4);
    }
  });
});

describe('Phase 3 — Helius Enhanced Transactions Parser & Permanent Historical Cache', () => {
  beforeEach(() => {
    closeDb();
  });

  afterEach(() => {
    closeDb();
  });

  it('parses ADD_LIQUIDITY & REMOVE_LIQUIDITY for target pool, ignores unrelated txs, and caches historical prices permanently', async () => {
    const mockFetch: typeof fetch = vi.fn(async (input) => {
      const url = String(input);
      if (url.includes('api.helius.xyz')) {
        return jsonResponse([
          {
            signature: 'unrelated-swap-tx',
            timestamp: 1700000100,
            type: 'SWAP',
            accountData: [{ account: OTHER_POOL }],
            tokenTransfers: [
              { fromUserAccount: TEST_WALLET, toUserAccount: OTHER_POOL, mint: WRAPPED_SOL_MINT, tokenAmount: 2 },
            ],
          },
          {
            signature: 'remove-tx-2',
            timestamp: 1700003600,
            type: 'REMOVE_LIQUIDITY',
            accountData: [{ account: TEST_POOL }],
            tokenTransfers: [
              { fromUserAccount: TEST_POOL, toUserAccount: TEST_WALLET, mint: WRAPPED_SOL_MINT, tokenAmount: 2 },
              { fromUserAccount: TEST_POOL, toUserAccount: TEST_WALLET, mint: USDC_MINT, tokenAmount: 500 },
            ],
          },
          {
            signature: 'add-tx-1',
            timestamp: 1700000000,
            type: 'ADD_LIQUIDITY',
            instructions: [{ accounts: [TEST_POOL] }],
            tokenTransfers: [
              { fromUserAccount: TEST_WALLET, toUserAccount: TEST_POOL, mint: WRAPPED_SOL_MINT, tokenAmount: 4 },
              { fromUserAccount: TEST_WALLET, toUserAccount: TEST_POOL, mint: USDC_MINT, tokenAmount: 800 },
            ],
          },
        ]);
      }

      if (url.includes('/coins/solana/market_chart/range')) {
        return jsonResponse({ prices: [[1700000000 * 1000, 150]] });
      }
      if (url.includes('/coins/usd-coin/market_chart/range')) {
        return jsonResponse({ prices: [[1700000000 * 1000, 1]] });
      }
      return jsonResponse({ error: 'unexpected url' }, 404);
    }) as typeof fetch;

    const parsed = await parseHeliusLpTransactions(TEST_WALLET, TEST_POOL, {
      apiKey: 'test-helius-key',
      fetchFn: mockFetch,
    });

    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toMatchObject({
      txHash: 'add-tx-1',
      kind: 'add',
      tokenASymbol: 'SOL',
      tokenAAmount: 4,
      tokenBSymbol: 'USDC',
      tokenBAmount: 800,
    });
    expect(parsed[1]).toMatchObject({
      txHash: 'remove-tx-2',
      kind: 'remove',
      tokenASymbol: 'SOL',
      tokenAAmount: 2,
      tokenBSymbol: 'USDC',
      tokenBAmount: 500,
    });

    // Reconcile once (fetches historical prices), then reconcile again 1 year later (hits permanent ttl=0 cache)
    await reconcileLpPosition(
      { walletAddress: TEST_WALLET, poolAddress: TEST_POOL, dexId: 'raydium', firstDepositTs: 1700000000 },
      {
        coingeckoApiKey: 'test-cg-key',
        heliusApiKey: 'test-helius-key',
        fetchFn: mockFetch,
        dbPath: ':memory:',
        nowSec: 1700005000,
      },
    );

    const cgCallsAfterFirst = (mockFetch as ReturnType<typeof vi.fn>).mock.calls.filter((c) =>
      String(c[0]).includes('market_chart/range'),
    ).length;

    await reconcileLpPosition(
      { walletAddress: TEST_WALLET, poolAddress: TEST_POOL, dexId: 'raydium', firstDepositTs: 1700000000 },
      {
        coingeckoApiKey: 'test-cg-key',
        heliusApiKey: 'test-helius-key',
        fetchFn: mockFetch,
        dbPath: ':memory:',
        nowSec: 1700005000 + 365 * 24 * 3600,
      },
    );

    const cgCallsAfterSecond = (mockFetch as ReturnType<typeof vi.fn>).mock.calls.filter((c) =>
      String(c[0]).includes('market_chart/range'),
    ).length;

    // Historical prices are cached with ttl_seconds = 0, so zero new CoinGecko historical calls
    expect(cgCallsAfterSecond).toBe(cgCallsAfterFirst);
  });
});

describe('Phase 3 — FIFO vs Weighted Average Cost-Basis Math', () => {
  it('computes distinct, exact realized/remaining/unrealized figures for FIFO vs Weighted Average', () => {
    // Lot 1: 10 SOL + 1000 USDC -> sqrt(10*1000) = 100 LP units, cost = $2,000 ($20/unit)
    // Lot 2: 10 SOL + 1000 USDC -> sqrt(10*1000) = 100 LP units, cost = $4,000 ($40/unit)
    // Remove: 10 SOL + 1000 USDC -> 100 LP units removed, proceeds = $3,500
    const events: NormalizedLpEvent[] = [
      {
        txHash: 'add-1',
        timestamp: 1000,
        kind: 'add',
        tokenASymbol: 'SOL',
        tokenAAmount: 10,
        tokenBSymbol: 'USDC',
        tokenBAmount: 1000,
        totalUsdValue: 2000,
        pricingSource: 'helius_rpc_plus_cg_history',
      },
      {
        txHash: 'add-2',
        timestamp: 2000,
        kind: 'add',
        tokenASymbol: 'SOL',
        tokenAAmount: 10,
        tokenBSymbol: 'USDC',
        tokenBAmount: 1000,
        totalUsdValue: 4000,
        pricingSource: 'helius_rpc_plus_cg_history',
      },
      {
        txHash: 'rem-1',
        timestamp: 3000,
        kind: 'remove',
        tokenASymbol: 'SOL',
        tokenAAmount: 10,
        tokenBSymbol: 'USDC',
        tokenBAmount: 1000,
        totalUsdValue: 3500,
        pricingSource: 'helius_rpc_plus_cg_history',
      },
    ];

    const fifo = calculateLpCostBasis(events, 'fifo', 4500);
    // FIFO consumes Lot 1 ($2,000): realizedPnL = 3500 - 2000 = 1500; remaining = $4,000; unrealized = 4500 - 4000 = 500
    expect(fifo.totalAddedUsd).toBe(6000);
    expect(fifo.totalRemovedUsd).toBe(3500);
    expect(fifo.realizedPnlUsd).toBeCloseTo(1500, 6);
    expect(fifo.remainingCostBasisUsd).toBeCloseTo(4000, 6);
    expect(fifo.unrealizedPnlUsd).toBeCloseTo(500, 6);

    const weighted = calculateLpCostBasis(events, 'weighted_avg', 4500);
    // Weighted Avg consumes 50% of $6,000 = $3,000: realizedPnL = 3500 - 3000 = 500; remaining = $3,000; unrealized = 4500 - 3000 = 1500
    expect(weighted.realizedPnlUsd).toBeCloseTo(500, 6);
    expect(weighted.remainingCostBasisUsd).toBeCloseTo(3000, 6);
    expect(weighted.unrealizedPnlUsd).toBeCloseTo(1500, 6);
  });
});

describe('Phase 3 — GET /api/lp-basis Route Integration', () => {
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

  it('returns 400 on missing/invalid wallet, pool, dex, or method', async () => {
    const missingParams = await GET(new Request('http://localhost/api/lp-basis?wallet=' + TEST_WALLET));
    expect(missingParams.status).toBe(400);

    const invalidWallet = await GET(
      new Request(`http://localhost/api/lp-basis?wallet=bad&pool=${TEST_POOL}&dex=raydium`),
    );
    expect(invalidWallet.status).toBe(400);

    const invalidMethod = await GET(
      new Request(
        `http://localhost/api/lp-basis?wallet=${TEST_WALLET}&pool=${TEST_POOL}&dex=raydium&method=lifo`,
      ),
    );
    expect(invalidMethod.status).toBe(400);
  });

  it('returns 200 with coingecko_liquidity_events for post-May 2026 pumpswap pool', async () => {
    process.env.COINGECKO_API_KEY = 'test-cg-key';
    process.env.HELIUS_API_KEY = 'test-helius-key';

    const urls: string[] = [];
    globalThis.fetch = createGateTestMockFetch(urls);

    const req = new Request(
      `http://localhost/api/lp-basis?wallet=${TEST_WALLET}&pool=${TEST_POOL}&dex=pumpswap&firstDepositTs=${TS_JUNE_15}&method=fifo`,
    );
    const res = await GET(req);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.pricingSource).toBe('coingecko_liquidity_events');
    expect(body.totalAddedUsd).toBe(4000);
    expect(urls.some((u) => u.includes('/liquidity_events'))).toBe(true);
  });

  it('returns 200 with helius_rpc_plus_cg_history for raydium pool with zero /liquidity_events calls', async () => {
    process.env.COINGECKO_API_KEY = 'test-cg-key';
    process.env.HELIUS_API_KEY = 'test-helius-key';

    const urls: string[] = [];
    globalThis.fetch = createGateTestMockFetch(urls);

    const req = new Request(
      `http://localhost/api/lp-basis?wallet=${TEST_WALLET}&pool=${TEST_POOL}&dex=raydium&firstDepositTs=${TS_AUG_1}&method=weighted_avg&currentValueUsd=2400`,
    );
    const res = await GET(req);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.pricingSource).toBe('helius_rpc_plus_cg_history');
    expect(body.method).toBe('weighted_avg');
    expect(body.totalAddedUsd).toBeCloseTo(2000, 4);
    expect(body.unrealizedPnlUsd).toBeCloseTo(400, 4);
    expect(urls.some((u) => u.includes('/liquidity_events'))).toBe(false);
  });
});
