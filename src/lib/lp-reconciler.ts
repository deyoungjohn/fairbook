import { calculateLpCostBasis } from '@/lib/lp-cost-basis';
import {
  fetchHistoricalPriceUsd,
  fetchPoolLiquidityEvents,
  type CoinGeckoClientOptions,
} from '@/lib/coingecko';
import {
  parseHeliusLpTransactions,
  validateSolanaAddress,
  type HeliusClientOptions,
} from '@/lib/helius';
import type {
  CostBasisMethod,
  LpCostBasisSummary,
  LpPositionInput,
  LpPricingSource,
  NormalizedLpEvent,
} from '@/lib/types';

export const CG_LIQUIDITY_EVENTS_DEXES = new Set<string>(['meteora-damm-v2', 'pumpswap']);
export const CG_LIQUIDITY_EVENTS_MIN_TS = Math.floor(Date.parse('2026-05-01T00:00:00Z') / 1000);

export interface ReconcileLpOptions {
  fetchFn?: typeof fetch;
  dbPath?: string;
  nowSec?: number;
  coingeckoApiKey?: string;
  heliusApiKey?: string;
}

export function supportsCoinGeckoLiquidityEvents(
  dexId: string,
  firstDepositTs: number,
): boolean {
  const normalizedDex = dexId.trim().toLowerCase();
  return (
    CG_LIQUIDITY_EVENTS_DEXES.has(normalizedDex) &&
    Number.isFinite(firstDepositTs) &&
    firstDepositTs >= CG_LIQUIDITY_EVENTS_MIN_TS
  );
}

/**
 * Reconcile LP deposit/withdrawal history using CoinGecko `/liquidity_events` ONLY when
 * `dexId` is `meteora-damm-v2` or `pumpswap` AND `firstDepositTs >= 2026-05-01T00:00:00Z`.
 * All other DEXes (Raydium, Orca, Meteora DLMM v1) and pre-May 2026 pools route through
 * Helius Enhanced Transactions + CoinGecko permanent-cached historical pricing.
 */
export async function reconcileLpPosition(
  pos: LpPositionInput,
  options: ReconcileLpOptions = {},
): Promise<NormalizedLpEvent[]> {
  const walletAddress = validateSolanaAddress(pos.walletAddress).toBase58();
  const poolAddress = validateSolanaAddress(pos.poolAddress).toBase58();

  const cgOptions: CoinGeckoClientOptions = {
    apiKey: options.coingeckoApiKey,
    fetchFn: options.fetchFn,
    dbPath: options.dbPath,
    nowSec: options.nowSec,
  };

  if (supportsCoinGeckoLiquidityEvents(pos.dexId, pos.firstDepositTs)) {
    const rawEvents = await fetchPoolLiquidityEvents(poolAddress, cgOptions);
    const filtered = rawEvents.filter((ev) => {
      const maker = ev.maker_address ?? ev.tx_from_address;
      if (!maker) return true;
      return maker === walletAddress;
    });

    const normalized: NormalizedLpEvent[] = filtered.map((ev) => ({
      txHash: ev.tx_hash,
      timestamp: Number(ev.block_timestamp),
      kind: ev.kind,
      tokenASymbol: ev.token_a_symbol,
      tokenAAmount: Number(ev.token_a_amount),
      tokenBSymbol: ev.token_b_symbol,
      tokenBAmount: Number(ev.token_b_amount),
      totalUsdValue: Number(ev.volume_in_usd),
      pricingSource: 'coingecko_liquidity_events',
    }));

    normalized.sort((a, b) => a.timestamp - b.timestamp);
    return normalized;
  }

  // Fallback for Raydium, Orca, Meteora DLMM v1, or any pre-2026-05-01 LP activity
  const heliusOptions: HeliusClientOptions = {
    apiKey: options.heliusApiKey,
    fetchFn: options.fetchFn,
  };

  const rpcEvents = await parseHeliusLpTransactions(walletAddress, poolAddress, heliusOptions);

  const enriched = await Promise.all(
    rpcEvents.map(async (ev): Promise<NormalizedLpEvent> => {
      const [priceA, priceB] = await Promise.all([
        ev.tokenACgId ? fetchHistoricalPriceUsd(ev.tokenACgId, ev.timestamp, cgOptions) : null,
        ev.tokenBCgId ? fetchHistoricalPriceUsd(ev.tokenBCgId, ev.timestamp, cgOptions) : null,
      ]);

      const totalUsdValue =
        ev.tokenAAmount * (priceA ?? 0) + ev.tokenBAmount * (priceB ?? 0);

      return {
        txHash: ev.txHash,
        timestamp: ev.timestamp,
        kind: ev.kind,
        tokenASymbol: ev.tokenASymbol,
        tokenAAmount: ev.tokenAAmount,
        tokenBSymbol: ev.tokenBSymbol,
        tokenBAmount: ev.tokenBAmount,
        totalUsdValue,
        pricingSource: 'helius_rpc_plus_cg_history',
      };
    }),
  );

  enriched.sort((a, b) => a.timestamp - b.timestamp);
  return enriched;
}

export { calculateLpCostBasis };

export async function reconcileAndCalculateLpBasis(
  pos: LpPositionInput,
  method: CostBasisMethod = 'fifo',
  currentPositionValueUsd?: number,
  options: ReconcileLpOptions = {},
): Promise<LpCostBasisSummary> {
  const events = await reconcileLpPosition(pos, options);
  const expectedSource: LpPricingSource = supportsCoinGeckoLiquidityEvents(
    pos.dexId,
    pos.firstDepositTs,
  )
    ? 'coingecko_liquidity_events'
    : 'helius_rpc_plus_cg_history';

  return calculateLpCostBasis(events, method, currentPositionValueUsd, expectedSource);
}
