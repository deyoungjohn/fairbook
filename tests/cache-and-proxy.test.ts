import { PublicKey } from '@solana/web3.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import daoWatchlist from '@/data/dao-watchlist.json';
import tokenizedEquities from '@/data/tokenized-equities.json';
import { GET } from '@/app/api/treasury/[address]/route';
import {
  fetchHistoricalPriceUsd,
  fetchPoolAnomalousRatio,
  fetchSolanaTokensMulti,
} from '@/lib/coingecko';
import { closeDb, getCached, getDb, setCached } from '@/lib/db';
import { fetchWalletHoldings, TOKEN_2022_PROGRAM_ID, WRAPPED_SOL_MINT } from '@/lib/helius';

const TEST_WALLET = 'Du3Ysj1wKbxPKkuPPnvzQLQh8oMSVifs3jGZjJWXFmHN';
const TSLAX_MINT = 'XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB';
const DUST_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const SOL_POOL = '58oQChx4yWmvKdwLLZzBi4ChoCc2fqCUWBkwMihLYQo2';
const TSLAX_POOL = '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Phase 1 — Static Registries', () => {
  it('validates all dao-watchlist addresses and tokenized-equities mints as Solana PublicKeys', () => {
    expect(daoWatchlist.length).toBeGreaterThanOrEqual(12);
    for (const entry of daoWatchlist) {
      expect(() => new PublicKey(entry.address)).not.toThrow();
    }

    expect(tokenizedEquities.length).toBeGreaterThanOrEqual(5);
    for (const entry of tokenizedEquities) {
      expect(() => new PublicKey(entry.mint)).not.toThrow();
    }
  });
});

describe('Phase 1 — SQLite Cache Layer (db.ts)', () => {
  beforeEach(() => {
    closeDb();
    process.env.FAIRBOOK_DB_PATH = ':memory:';
  });

  afterEach(() => {
    closeDb();
    delete process.env.FAIRBOOK_DB_PATH;
  });

  it('handles miss -> set -> hit and TTL expiration', () => {
    const db = getDb(':memory:');
    expect(db).toBeDefined();

    expect(getCached('missing-key', 1000, ':memory:')).toBeNull();

    setCached('price:sol', { usd: 185.5 }, 600, 1000, ':memory:');
    expect(getCached<{ usd: number }>('price:sol', 1200, ':memory:')).toEqual({ usd: 185.5 });
    expect(getCached<{ usd: number }>('price:sol', 1600, ':memory:')).toBeNull();
  });

  it('never expires entries with ttl_seconds = 0 (immutable historical data)', () => {
    setCached('history:sol:1700000000', { usd: 58.12 }, 0, 1700000000, ':memory:');
    const tenYearsLater = 1700000000 + 10 * 365 * 24 * 3600;
    expect(getCached<{ usd: number }>('history:sol:1700000000', tenYearsLater, ':memory:')).toEqual({
      usd: 58.12,
    });
  });
});

describe('Phase 1 — CoinGecko Analyst Client (coingecko.ts)', () => {
  beforeEach(() => {
    closeDb();
  });

  afterEach(() => {
    closeDb();
  });

  it('chunks 65 mints into 3 API calls (30 + 30 + 5) and caches subsequent lookups', async () => {
    const mints = Array.from({ length: 65 }, (_, i) => `MintAddress${String(i).padStart(3, '0')}`);
    const chunkSizes: number[] = [];

    const mockFetch: typeof fetch = vi.fn(async (input) => {
      const url = String(input);
      const marker = '/tokens/multi/';
      const idx = url.indexOf(marker);
      const rawAddresses = decodeURIComponent(url.slice(idx + marker.length));
      const list = rawAddresses.split(',');
      chunkSizes.push(list.length);

      return jsonResponse({
        data: list.map((addr) => ({
          id: `solana_${addr}`,
          attributes: {
            address: addr,
            symbol: 'TKN',
            name: 'Token',
            price_usd: '1.25',
            volume_usd: { h24: '50000' },
            coingecko_coin_id: null,
          },
        })),
      });
    });

    const first = await fetchSolanaTokensMulti(mints, {
      apiKey: 'test-cg-key',
      fetchFn: mockFetch,
      dbPath: ':memory:',
      nowSec: 2000,
    });

    expect(chunkSizes).toEqual([30, 30, 5]);
    expect(Object.keys(first)).toHaveLength(65);
    expect(first[mints[0]].priceUsd).toBe(1.25);
    expect(mockFetch).toHaveBeenCalledTimes(3);

    // Second call within TTL hits SQLite cache with 0 additional fetch calls
    const second = await fetchSolanaTokensMulti(mints, {
      apiKey: 'test-cg-key',
      fetchFn: mockFetch,
      dbPath: ':memory:',
      nowSec: 2100,
    });
    expect(Object.keys(second)).toHaveLength(65);
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it('computes anomalousCount / totalCount and handles zero-trade edge case', async () => {
    const mockFetch: typeof fetch = vi.fn(async (input) => {
      const url = String(input);
      if (url.includes(SOL_POOL)) {
        return jsonResponse({
          data: [
            { id: '1', attributes: { is_anomalous: true } },
            { id: '2', attributes: { is_anomalous: false } },
            { id: '3', attributes: { is_anomalous: true } },
            { id: '4', attributes: { is_anomalous: false } },
          ],
        });
      }
      return jsonResponse({ data: [] });
    });

    const ratio = await fetchPoolAnomalousRatio(SOL_POOL, {
      apiKey: 'test-cg-key',
      fetchFn: mockFetch,
      dbPath: ':memory:',
      nowSec: 3000,
    });
    expect(ratio).toBeCloseTo(0.5, 6);

    const zeroRatio = await fetchPoolAnomalousRatio('EmptyPool1111111111111111111111111111111111', {
      apiKey: 'test-cg-key',
      fetchFn: mockFetch,
      dbPath: ':memory:',
      nowSec: 3000,
    });
    expect(zeroRatio).toBe(0);
  });

  it('caches historical prices permanently (ttl_seconds = 0)', async () => {
    const mockFetch: typeof fetch = vi.fn(async () =>
      jsonResponse({
        prices: [
          [1700002000 * 1000, 59.1],
          [1700002800 * 1000, 60.25],
        ],
      }),
    );

    const price1 = await fetchHistoricalPriceUsd('solana', 1700002810, {
      apiKey: 'test-cg-key',
      fetchFn: mockFetch,
      dbPath: ':memory:',
      nowSec: 5000,
    });
    expect(price1).toBe(60.25);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const price2 = await fetchHistoricalPriceUsd('solana', 1700002810, {
      apiKey: 'test-cg-key',
      fetchFn: mockFetch,
      dbPath: ':memory:',
      nowSec: 5000 + 365 * 24 * 3600,
    });
    expect(price2).toBe(60.25);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});

describe('Phase 1 — Helius DAS Scanner (helius.ts)', () => {
  it('parses native SOL, SPL, and Token-2022 holdings and tags tokenized equities', async () => {
    const mockFetch: typeof fetch = vi.fn(async () =>
      jsonResponse({
        jsonrpc: '2.0',
        id: 'fairbook-das-1',
        result: {
          nativeBalance: { lamports: 10_000_000_000 }, // 10 SOL
          items: [
            {
              id: DUST_MINT,
              interface: 'FungibleToken',
              content: { metadata: { name: 'USD Coin', symbol: 'USDC' } },
              token_info: {
                symbol: 'USDC',
                balance: 50_000_000, // 50 USDC
                decimals: 6,
                token_program: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
              },
            },
            {
              id: TSLAX_MINT,
              interface: 'FungibleToken',
              content: { metadata: { name: 'Tesla xStock', symbol: 'TSLAx' } },
              token_info: {
                symbol: 'TSLAx',
                balance: 2_000_000_000, // 2 TSLAx (8 decimals)
                decimals: 8,
                token_program: TOKEN_2022_PROGRAM_ID,
              },
            },
            {
              id: 'ZeroBalMint111111111111111111111111111111111',
              interface: 'FungibleToken',
              token_info: {
                symbol: 'ZERO',
                balance: 0,
                decimals: 6,
              },
            },
          ],
        },
      }),
    );

    const holdings = await fetchWalletHoldings(TEST_WALLET, {
      apiKey: 'test-helius-key',
      fetchFn: mockFetch,
    });

    expect(holdings).toHaveLength(3);

    const sol = holdings.find((h) => h.mint === WRAPPED_SOL_MINT);
    expect(sol).toMatchObject({
      symbol: 'SOL',
      uiAmount: 10,
      tokenProgram: 'spl-token',
      isTokenizedEquity: false,
    });

    const usdc = holdings.find((h) => h.mint === DUST_MINT);
    expect(usdc).toMatchObject({
      symbol: 'USDC',
      uiAmount: 50,
      tokenProgram: 'spl-token',
      isTokenizedEquity: false,
    });

    const tslax = holdings.find((h) => h.mint === TSLAX_MINT);
    expect(tslax).toMatchObject({
      symbol: 'TSLAx',
      uiAmount: 20,
      tokenProgram: 'token-2022',
      isTokenizedEquity: true,
    });
  });
});

describe('Phase 1 — GET /api/treasury/[address]', () => {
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

  it('returns 400 for an invalid Solana address', async () => {
    const req = new Request('http://localhost/api/treasury/not-a-valid-pubkey');
    const res = await GET(req, { params: Promise.resolve({ address: 'not-a-valid-pubkey' }) });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/invalid/i);
  });

  it('returns 503 when server API keys are missing', async () => {
    delete process.env.HELIUS_API_KEY;
    delete process.env.COINGECKO_API_KEY;

    const req = new Request(`http://localhost/api/treasury/${TEST_WALLET}`);
    const res = await GET(req, { params: Promise.resolve({ address: TEST_WALLET }) });
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.error).toMatch(/API key is not configured/i);
  });

  it('returns enriched holdings and skips pool depth queries for dust holdings (<= $100)', async () => {
    process.env.HELIUS_API_KEY = 'test-helius-key';
    process.env.COINGECKO_API_KEY = 'test-cg-key';

    const requestedUrls: string[] = [];

    globalThis.fetch = vi.fn(async (input) => {
      const url = String(input);
      requestedUrls.push(url);

      if (url.includes('helius-rpc.com')) {
        return jsonResponse({
          jsonrpc: '2.0',
          id: '1',
          result: {
            nativeBalance: { lamports: 5_000_000_000 }, // 5 SOL -> $1000
            items: [
              {
                id: DUST_MINT,
                interface: 'FungibleToken',
                token_info: {
                  symbol: 'USDC',
                  balance: 50_000_000, // 50 USDC -> $50 (dust <= $100)
                  decimals: 6,
                },
              },
              {
                id: TSLAX_MINT,
                interface: 'FungibleToken',
                token_info: {
                  symbol: 'TSLAx',
                  balance: 100_000_000, // 1 TSLAx -> $350 (> $100)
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
                address: DUST_MINT,
                symbol: 'USDC',
                price_usd: '1',
                volume_usd: { h24: '100000000' },
                coingecko_coin_id: 'usd-coin',
              },
            },
            {
              attributes: {
                address: TSLAX_MINT,
                symbol: 'TSLAx',
                price_usd: '350',
                volume_usd: { h24: '1200000' },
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
                reserve_in_usd: '850000',
                volume_usd: { h24: '400000' },
                base_token_price_usd: '350',
              },
              relationships: { dex: { data: { id: 'raydium' } } },
            },
          ],
        });
      }

      if (url.includes(`/pools/${SOL_POOL}/trades`)) {
        return jsonResponse({
          data: [
            { attributes: { is_anomalous: false } },
            { attributes: { is_anomalous: false } },
          ],
        });
      }

      if (url.includes(`/pools/${TSLAX_POOL}/trades`)) {
        return jsonResponse({
          data: [
            { attributes: { is_anomalous: true } },
            { attributes: { is_anomalous: false } },
          ],
        });
      }

      return jsonResponse({ error: 'unexpected url' }, 404);
    }) as typeof fetch;

    const req = new Request(`http://localhost/api/treasury/${TEST_WALLET}`);
    const res = await GET(req, { params: Promise.resolve({ address: TEST_WALLET }) });
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.address).toBe(TEST_WALLET);
    expect(body.totalSpotUsd).toBeCloseTo(1400, 4);
    expect(body.holdings).toHaveLength(3);

    // Dust holding (USDC $50) must NOT trigger a /tokens/{mint}/pools call
    expect(requestedUrls.some((u) => u.includes(`/tokens/${DUST_MINT}/pools`))).toBe(false);

    const tslax = body.holdings.find((h: { mint: string }) => h.mint === TSLAX_MINT);
    expect(tslax.isTokenizedEquity).toBe(true);
    expect(tslax.usableDepthUsd).toBe(850000);
    expect(tslax.anomalousTradeRatio).toBeCloseTo(0.5, 6);
  });
});
