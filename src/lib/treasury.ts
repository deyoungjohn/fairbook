import tokenizedEquities from '@/data/tokenized-equities.json';
import {
  fetchPoolAnomalousRatio,
  fetchSolanaTokensMulti,
  fetchTokenPools,
  type CoinGeckoClientOptions,
} from '@/lib/coingecko';
import {
  fetchWalletHoldings,
  validateSolanaAddress,
  type HeliusClientOptions,
} from '@/lib/helius';
import type {
  EnrichedHolding,
  PoolDepthSummary,
  TokenizedEquityEntry,
  TreasuryApiResponse,
  ValuationPolicy,
} from '@/lib/types';
import { valueTreasuryHoldings } from '@/lib/valuation';

export const DUST_POOL_QUERY_THRESHOLD_USD = 100;

const EQUITY_BY_MINT = new Map<string, TokenizedEquityEntry>(
  (tokenizedEquities as TokenizedEquityEntry[]).map((entry) => [entry.mint, entry]),
);

export interface TreasuryEnrichmentOptions {
  valuationTimestamp?: string;
  lockedMints?: string[];
  whitelistedMints?: string[];
  policy?: Partial<ValuationPolicy>;
  fetchFn?: typeof fetch;
  dbPath?: string;
  nowSec?: number;
  coingeckoApiKey?: string;
  heliusApiKey?: string;
}

export async function buildTreasuryReport(
  address: string,
  options: TreasuryEnrichmentOptions = {},
): Promise<TreasuryApiResponse> {
  const pubkey = validateSolanaAddress(address);
  const normalizedAddress = pubkey.toBase58();
  const nowDate = new Date();
  const fetchedAt = nowDate.toISOString();
  const valuationTimestamp = options.valuationTimestamp ?? fetchedAt;

  let cacheHits = 0;
  let cacheMisses = 0;
  const providerWarnings: string[] = [];

  const heliusOptions: HeliusClientOptions = {
    apiKey: options.heliusApiKey,
    fetchFn: options.fetchFn,
  };

  const cgOptions: CoinGeckoClientOptions = {
    apiKey: options.coingeckoApiKey,
    fetchFn: options.fetchFn,
    dbPath: options.dbPath,
    nowSec: options.nowSec,
    onCacheEvent: (hit) => {
      if (hit) {
        cacheHits += 1;
      } else {
        cacheMisses += 1;
      }
    },
  };

  const rawHoldings = await fetchWalletHoldings(normalizedAddress, heliusOptions);
  const mints = rawHoldings.map((h) => h.mint);
  const tokenMarketMap = await fetchSolanaTokensMulti(mints, cgOptions);

  const enrichedHoldings: EnrichedHolding[] = [];

  for (const holding of rawHoldings) {
    const market = tokenMarketMap[holding.mint];
    const equityMeta = EQUITY_BY_MINT.get(holding.mint);
    const priceUsd = market?.priceUsd ?? null;
    const spotUsd = priceUsd !== null ? holding.uiAmount * priceUsd : 0;
    const volume24hUsd = market?.volume24hUsd ?? 0;
    const coingeckoId = market?.coingeckoId ?? equityMeta?.coingeckoId ?? null;

    let topPool: PoolDepthSummary | null = null;
    let usableDepthUsd = 0;
    let anomalousTradeRatio = 0;

    // Credit discipline: query pool depth & anomalous trades ONLY for non-dust holdings (> $100 spot)
    if (spotUsd > DUST_POOL_QUERY_THRESHOLD_USD) {
      try {
        const pools = await fetchTokenPools(holding.mint, cgOptions);
        if (pools.length > 0) {
          const bestPool = pools[0];
          usableDepthUsd = bestPool.reserveUsd;

          try {
            anomalousTradeRatio = await fetchPoolAnomalousRatio(bestPool.poolAddress, cgOptions);
          } catch {
            providerWarnings.push(
              `Unable to fetch anomalous trade ratio for pool ${bestPool.poolAddress} (${holding.symbol}).`,
            );
          }

          topPool = {
            ...bestPool,
            anomalousTradeRatio,
          };
        }
      } catch {
        providerWarnings.push(`Unable to fetch pool depth for ${holding.symbol} (${holding.mint}).`);
      }
    }

    enrichedHoldings.push({
      ...holding,
      priceUsd,
      spotUsd,
      volume24hUsd,
      usableDepthUsd,
      anomalousTradeRatio,
      topPool,
      coingeckoId,
    });
  }

  enrichedHoldings.sort((a, b) => b.spotUsd - a.spotUsd);
  const totalSpotUsd = enrichedHoldings.reduce((sum, h) => sum + h.spotUsd, 0);

  const { valuedHoldings, quarantinedDust, valuation } = valueTreasuryHoldings(enrichedHoldings, {
    valuationDate: new Date(valuationTimestamp),
    lockedMints: options.lockedMints,
    whitelistedMints: options.whitelistedMints,
    policy: options.policy,
  });

  return {
    address: normalizedAddress,
    fetchedAt,
    valuationTimestamp,
    holdings: enrichedHoldings,
    totalSpotUsd,
    valuedHoldings,
    quarantinedDust,
    valuation,
    policyHash: valuation.policyHash,
    meta: {
      cacheHits,
      cacheMisses,
      providerWarnings,
    },
  };
}
