import type {
  CostBasisMethod,
  LpCostBasisSummary,
  LpPricingSource,
  NormalizedLpEvent,
} from '@/lib/types';

function computeLpUnitProxy(ev: NormalizedLpEvent): number {
  const a = Math.max(ev.tokenAAmount, 0);
  const b = Math.max(ev.tokenBAmount, 0);
  if (a > 0 && b > 0) {
    return Math.sqrt(a * b);
  }
  if (a + b > 0) {
    return a + b;
  }
  return Math.max(ev.totalUsdValue, 0);
}

interface DepositLot {
  remainingUnits: number;
  remainingUsdBasis: number;
}

export function calculateLpCostBasis(
  events: NormalizedLpEvent[],
  method: CostBasisMethod = 'fifo',
  currentPositionValueUsd?: number,
  pricingSourceOverride?: LpPricingSource,
): LpCostBasisSummary {
  const sorted = [...events].sort((a, b) => a.timestamp - b.timestamp);
  const pricingSource: LpPricingSource =
    pricingSourceOverride ?? sorted[0]?.pricingSource ?? 'helius_rpc_plus_cg_history';

  let totalAddedUsd = 0;
  let totalRemovedUsd = 0;
  let realizedCostBasisUsd = 0;
  const lots: DepositLot[] = [];

  for (const ev of sorted) {
    const units = computeLpUnitProxy(ev);
    const usd = Math.max(ev.totalUsdValue, 0);

    if (ev.kind === 'add') {
      totalAddedUsd += usd;
      if (units > 0 || usd > 0) {
        lots.push({
          remainingUnits: units > 0 ? units : 1,
          remainingUsdBasis: usd,
        });
      }
      continue;
    }

    totalRemovedUsd += usd;
    if (lots.length === 0) {
      continue;
    }

    const totalRemainingUnits = lots.reduce((sum, lot) => sum + lot.remainingUnits, 0);
    if (totalRemainingUnits <= 0) {
      continue;
    }

    const unitsToConsume = Math.min(units > 0 ? units : totalRemainingUnits, totalRemainingUnits);

    if (method === 'fifo') {
      let left = unitsToConsume;
      for (const lot of lots) {
        if (left <= 0) break;
        if (lot.remainingUnits <= 0) continue;

        const take = Math.min(left, lot.remainingUnits);
        const fraction = take / lot.remainingUnits;
        const consumedBasis = lot.remainingUsdBasis * fraction;

        lot.remainingUnits -= take;
        lot.remainingUsdBasis -= consumedBasis;
        realizedCostBasisUsd += consumedBasis;
        left -= take;
      }
    } else {
      const totalRemainingBasis = lots.reduce((sum, lot) => sum + lot.remainingUsdBasis, 0);
      const fraction = unitsToConsume / totalRemainingUnits;
      const consumedBasis = totalRemainingBasis * fraction;
      realizedCostBasisUsd += consumedBasis;

      for (const lot of lots) {
        lot.remainingUnits *= 1 - fraction;
        lot.remainingUsdBasis *= 1 - fraction;
      }
    }
  }

  const remainingCostBasisUsd = lots.reduce(
    (sum, lot) => sum + Math.max(lot.remainingUsdBasis, 0),
    0,
  );
  const realizedPnlUsd = totalRemovedUsd - realizedCostBasisUsd;
  const unrealizedPnlUsd =
    currentPositionValueUsd !== undefined
      ? currentPositionValueUsd - remainingCostBasisUsd
      : null;

  const scopeNote =
    pricingSource === 'coingecko_liquidity_events'
      ? 'CG Liquidity Events (eligible meteora-damm-v2 / pumpswap position on or after 2026-05-01 UTC).'
      : 'Helius RPC + CG History (CoinGecko /liquidity_events is limited to meteora-damm-v2 & pumpswap from 2026-05-01 UTC).';

  return {
    method,
    events: sorted,
    pricingSource,
    totalAddedUsd,
    totalRemovedUsd,
    remainingCostBasisUsd,
    realizedPnlUsd,
    unrealizedPnlUsd,
    eventCount: sorted.length,
    scopeNote,
  };
}
