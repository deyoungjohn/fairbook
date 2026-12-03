import { withCacheMeta } from '@/lib/db';
import type { PoolDepthSummary } from '@/lib/types';

const COINGECKO_PRO_BASE_URL = 'https://pro-api.coingecko.com/api/v3';
const MULTI_CHUNK_SIZE = 30;

export const TTL_PRICES_SECONDS = 600; // 10 minutes
export const TTL_POOLS_SECONDS = 900; // 15 minutes
export const TTL_IMMUTABLE_SECONDS = 0; // Permanent immutable cache
export const TTL_PUBLIC_TREASURIES_SECONDS = 21600; // 6 hours

export class MissingProviderKeyError extends Error {
  readonly provider: string;
  constructor(provider: string, message?: string) {
    super(message ?? `${provider} API key is not configured.`);
    this.name = 'MissingProviderKeyError';
    this.provider = provider;
  }
}

export class CoinGeckoApiError extends Error {
  readonly status: number;
  readonly endpoint: string;
  constructor(status: number, endpoint: string, message?: string) {
    super(message ?? `CoinGecko API returned HTTP ${status} for ${endpoint}`);
    this.name = 'CoinGeckoApiError';
    this.status = status;
    this.endpoint = endpoint;
  }
}

export interface CoinGeckoClientOptions {
  apiKey?: string;
  fetchFn?: typeof fetch;
  dbPath?: string;
  nowSec?: number;
  maxRetries?: number;
  retryDelayMs?: number;
  onCacheEvent?: (hit: boolean) => void;
}

export interface SolanaTokenMarketData {
  mint: string;
  symbol: string | null;
  name: string | null;
  priceUsd: number | null;
  volume24hUsd: number;
  coingeckoId: string | null;
}

export interface CoinMarketItem {
  id: string;
  symbol: string;
  name: string;
  current_price: number | null;
  total_volume: number | null;
  market_cap: number | null;
}

export interface CoinGeckoLiquidityEventRaw {
  tx_hash: string;
  block_timestamp: number;
  kind: 'add' | 'remove';
  token_a_symbol: string;
  token_a_amount: string | number;
  token_b_symbol: string;
  token_b_amount: string | number;
  volume_in_usd: string | number;
  maker_address?: string;
  tx_from_address?: string;
}

function assertServerSide(): void {
  if (typeof window !== 'undefined') {
    throw new Error('src/lib/coingecko.ts is server-only and cannot run in the browser.');
  }
}

function getApiKey(override?: string): string {
  const key = override ?? process.env.COINGECKO_API_KEY;
  if (!key || key.trim() === '') {
    throw new MissingProviderKeyError(
      'CoinGecko',
      'Missing COINGECKO_API_KEY environment variable.',
    );
  }
  return key.trim();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function cgFetchJson<T>(
  pathWithQuery: string,
  options: CoinGeckoClientOptions = {},
): Promise<T> {
  assertServerSide();
  const apiKey = getApiKey(options.apiKey);
  const fetchFn = options.fetchFn ?? fetch;
  const maxRetries = options.maxRetries ?? 2;
  const baseDelayMs = options.retryDelayMs ?? 300;
  const url = `${COINGECKO_PRO_BASE_URL}${pathWithQuery}`;

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetchFn(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'x-cg-pro-api-key': apiKey,
        },
        cache: 'no-store',
      });

      if (response.ok) {
        return (await response.json()) as T;
      }

      if ((response.status === 429 || response.status >= 500) && attempt < maxRetries) {
        const retryAfterHeader = response.headers?.get?.('retry-after');
        const retryAfterMs = retryAfterHeader ? Number(retryAfterHeader) * 1000 : 0;
        const delayMs = Math.max(retryAfterMs, baseDelayMs * 2 ** attempt);
        if (delayMs > 0) {
          await sleep(delayMs);
        }
        continue;
      }

      throw new CoinGeckoApiError(response.status, pathWithQuery);
    } catch (err) {
      if (err instanceof CoinGeckoApiError) {
        throw err;
      }
      lastError = err;
      if (attempt < maxRetries) {
        await sleep(baseDelayMs * 2 ** attempt);
        continue;
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('CoinGecko request failed');
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function toFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

interface CgMultiTokenResponse {
  data?: Array<{
    id?: string;
    attributes?: {
      address?: string;
      name?: string;
      symbol?: string;
      price_usd?: string | number | null;
      volume_usd?: {
        h24?: string | number | null;
      };
      coingecko_coin_id?: string | null;
    };
  }>;
}

/**
 * Batch-fetch Solana token prices and 24h volumes in chunks of 30 mints.
 * Cached for 10 minutes (600s) in SQLite.
 */
export async function fetchSolanaTokensMulti(
  mints: string[],
  options: CoinGeckoClientOptions = {},
): Promise<Record<string, SolanaTokenMarketData>> {
  assertServerSide();
  const uniqueMints = Array.from(new Set(mints.map((m) => m.trim()).filter(Boolean)));
  if (uniqueMints.length === 0) {
    return {};
  }

  const chunks = chunkArray(uniqueMints, MULTI_CHUNK_SIZE);
  const results: Record<string, SolanaTokenMarketData> = {};

  for (const chunk of chunks) {
    const joined = chunk.join(',');
    const cacheKey = `cg:solana:tokens:multi:${joined}`;
    const { value, cacheHit } = await withCacheMeta<Record<string, SolanaTokenMarketData>>(
      cacheKey,
      TTL_PRICES_SECONDS,
      async () => {
        const encoded = encodeURIComponent(joined);
        const raw = await cgFetchJson<CgMultiTokenResponse>(
          `/onchain/networks/solana/tokens/multi/${encoded}`,
          options,
        );

        const mapped: Record<string, SolanaTokenMarketData> = {};
        for (const item of raw.data ?? []) {
          const attrs = item.attributes;
          const address = attrs?.address;
          if (!address) continue;
          mapped[address] = {
            mint: address,
            symbol: attrs.symbol ?? null,
            name: attrs.name ?? null,
            priceUsd: toFiniteNumber(attrs.price_usd),
            volume24hUsd: toFiniteNumber(attrs.volume_usd?.h24) ?? 0,
            coingeckoId: attrs.coingecko_coin_id ?? null,
          };
        }
        return mapped;
      },
      options.nowSec,
      options.dbPath,
    );

    options.onCacheEvent?.(cacheHit);
    Object.assign(results, value);
  }

  return results;
}

/**
 * Fetch CoinGecko `/coins/markets` data for canonical coin IDs.
 * Cached for 10 minutes (600s).
 */
export async function fetchCoinsMarkets(
  ids: string[],
  options: CoinGeckoClientOptions = {},
): Promise<CoinMarketItem[]> {
  assertServerSide();
  const uniqueIds = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean))).sort();
  if (uniqueIds.length === 0) {
    return [];
  }

  const cacheKey = `cg:coins:markets:${uniqueIds.join(',')}`;
  const { value, cacheHit } = await withCacheMeta<CoinMarketItem[]>(
    cacheKey,
    TTL_PRICES_SECONDS,
    async () => {
      const params = new URLSearchParams({
        vs_currency: 'usd',
        ids: uniqueIds.join(','),
        per_page: String(Math.min(250, uniqueIds.length)),
        page: '1',
      });
      return cgFetchJson<CoinMarketItem[]>(`/coins/markets?${params.toString()}`, options);
    },
    options.nowSec,
    options.dbPath,
  );

  options.onCacheEvent?.(cacheHit);
  return value;
}

interface CgTokenPoolsResponse {
  data?: Array<{
    id?: string;
    attributes?: {
      address?: string;
      reserve_in_usd?: string | number | null;
      volume_usd?: {
        h24?: string | number | null;
      };
      base_token_price_usd?: string | number | null;
      quote_token_price_usd?: string | number | null;
    };
    relationships?: {
      dex?: {
        data?: {
          id?: string;
        };
      };
    };
  }>;
}

/**
 * Discover top Solana liquidity pools for a given token mint.
 * Cached for 15 minutes (900s).
 */
export async function fetchTokenPools(
  mint: string,
  options: CoinGeckoClientOptions = {},
): Promise<PoolDepthSummary[]> {
  assertServerSide();
  const cacheKey = `cg:solana:token:pools:${mint}`;

  const { value, cacheHit } = await withCacheMeta<PoolDepthSummary[]>(
    cacheKey,
    TTL_POOLS_SECONDS,
    async () => {
      const raw = await cgFetchJson<CgTokenPoolsResponse>(
        `/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/pools`,
        options,
      );

      const pools: PoolDepthSummary[] = [];
      for (const item of raw.data ?? []) {
        const attrs = item.attributes;
        const poolAddress = attrs?.address ?? item.id?.replace(/^solana_/, '');
        if (!poolAddress) continue;

        const dexId = item.relationships?.dex?.data?.id ?? 'unknown';
        const reserveUsd = toFiniteNumber(attrs?.reserve_in_usd) ?? 0;
        const volume24hUsd = toFiniteNumber(attrs?.volume_usd?.h24) ?? 0;
        const priceUsd = toFiniteNumber(attrs?.base_token_price_usd) ?? 0;

        pools.push({
          poolAddress,
          dexId,
          reserveUsd,
          volume24hUsd,
          priceUsd,
          anomalousTradeRatio: 0,
        });
      }

      pools.sort((a, b) => b.reserveUsd - a.reserveUsd);
      return pools;
    },
    options.nowSec,
    options.dbPath,
  );

  options.onCacheEvent?.(cacheHit);
  return value;
}

interface CgPoolTradesResponse {
  data?: Array<{
    id?: string;
    attributes?: {
      is_anomalous?: boolean;
      anomalous?: boolean;
    };
  }>;
}

/**
 * Compute anomalous / wash-trade ratio (`anomalousCount / totalCount`) on a pool.
 * Cached for 15 minutes (900s). Returns 0 when there are no trades.
 */
export async function fetchPoolAnomalousRatio(
  poolAddress: string,
  options: CoinGeckoClientOptions = {},
): Promise<number> {
  assertServerSide();
  const cacheKey = `cg:solana:pool:anomalous:${poolAddress}`;

  const { value, cacheHit } = await withCacheMeta<number>(
    cacheKey,
    TTL_POOLS_SECONDS,
    async () => {
      const raw = await cgFetchJson<CgPoolTradesResponse>(
        `/onchain/networks/solana/pools/${encodeURIComponent(poolAddress)}/trades?include_anomalous=true`,
        options,
      );
      const trades = raw.data ?? [];
      if (trades.length === 0) {
        return 0;
      }

      let anomalousCount = 0;
      for (const trade of trades) {
        if (trade.attributes?.is_anomalous || trade.attributes?.anomalous) {
          anomalousCount += 1;
        }
      }
      return anomalousCount / trades.length;
    },
    options.nowSec,
    options.dbPath,
  );

  options.onCacheEvent?.(cacheHit);
  return value;
}

interface CgMarketChartRangeResponse {
  prices?: Array<[number, number]>;
}

/**
 * Fetch point-in-time historical USD price for a CoinGecko coin ID, bucketed to the nearest hour.
 * Cached permanently (ttl_seconds = 0) in SQLite.
 */
export async function fetchHistoricalPriceUsd(
  coinId: string,
  timestampSec: number,
  options: CoinGeckoClientOptions = {},
): Promise<number | null> {
  assertServerSide();
  const hourBucket = Math.round(timestampSec / 3600) * 3600;
  const cacheKey = `cg:history:price:${coinId}:${hourBucket}`;

  const { value, cacheHit } = await withCacheMeta<number | null>(
    cacheKey,
    TTL_IMMUTABLE_SECONDS,
    async () => {
      const from = hourBucket - 3600;
      const to = hourBucket + 3600;
      const params = new URLSearchParams({
        vs_currency: 'usd',
        from: String(from),
        to: String(to),
      });
      const raw = await cgFetchJson<CgMarketChartRangeResponse>(
        `/coins/${encodeURIComponent(coinId)}/market_chart/range?${params.toString()}`,
        options,
      );
      const points = raw.prices ?? [];
      if (points.length === 0) {
        return null;
      }

      const targetMs = hourBucket * 1000;
      let bestPrice = points[0][1];
      let bestDiff = Math.abs(points[0][0] - targetMs);
      for (const [tsMs, price] of points) {
        const diff = Math.abs(tsMs - targetMs);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestPrice = price;
        }
      }
      return bestPrice;
    },
    options.nowSec,
    options.dbPath,
  );

  options.onCacheEvent?.(cacheHit);
  return value;
}

export interface PublicTreasuryResponse {
  total_holdings?: number;
  total_value_usd?: number;
  market_cap_dominance?: number;
  companies?: Array<{
    name: string;
    symbol: string;
    country: string;
    total_holdings: number;
    total_entry_value_usd: number;
    total_current_value_usd: number;
    percentage_of_total_supply: number;
  }>;
}

/**
 * Fetch CoinGecko Public Treasuries corporate benchmark for `solana` or `bitcoin`.
 * Cached for 6 hours (21600s).
 */
export async function fetchPublicTreasuries(
  coinId: 'solana' | 'bitcoin',
  options: CoinGeckoClientOptions = {},
): Promise<PublicTreasuryResponse> {
  assertServerSide();
  const cacheKey = `cg:public_treasury:${coinId}`;

  const { value, cacheHit } = await withCacheMeta<PublicTreasuryResponse>(
    cacheKey,
    TTL_PUBLIC_TREASURIES_SECONDS,
    async () => cgFetchJson<PublicTreasuryResponse>(`/companies/public_treasury/${coinId}`, options),
    options.nowSec,
    options.dbPath,
  );

  options.onCacheEvent?.(cacheHit);
  return value;
}

interface CgLiquidityEventsResponse {
  data?: Array<{
    attributes?: CoinGeckoLiquidityEventRaw;
  }>;
}

/**
 * Fetch onchain pool liquidity events from CoinGecko Analyst API.
 *
 * CRITICAL SCOPE GATE:
 * Call ONLY via Phase 3's DEX/date gate (`dex_id` in `{'meteora-damm-v2', 'pumpswap'}`
 * AND `timestamp >= 2026-05-01T00:00:00Z`). Calling this endpoint on Raydium, Orca,
 * Meteora DLMM v1, or pre-May 2026 pools returns HTTP 400.
 */
export async function fetchPoolLiquidityEvents(
  poolAddress: string,
  options: CoinGeckoClientOptions = {},
): Promise<CoinGeckoLiquidityEventRaw[]> {
  assertServerSide();
  const cacheKey = `cg:solana:pool:liquidity_events:${poolAddress}`;

  const { value, cacheHit } = await withCacheMeta<CoinGeckoLiquidityEventRaw[]>(
    cacheKey,
    TTL_POOLS_SECONDS,
    async () => {
      const raw = await cgFetchJson<CgLiquidityEventsResponse>(
        `/onchain/networks/solana/pools/${encodeURIComponent(poolAddress)}/liquidity_events`,
        options,
      );
      return (raw.data ?? [])
        .map((item) => item.attributes)
        .filter((attrs): attrs is CoinGeckoLiquidityEventRaw => Boolean(attrs));
    },
    options.nowSec,
    options.dbPath,
  );

  options.onCacheEvent?.(cacheHit);
  return value;
}
