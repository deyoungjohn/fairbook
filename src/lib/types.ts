export type TokenProgramType = 'spl-token' | 'token-2022';

export interface TokenizedEquityEntry {
  mint: string;
  symbol: string;
  name: string;
  issuer: string;
  underlyingTicker: string;
  coingeckoId: string;
}

export interface DaoWatchlistEntry {
  address: string;
  label: string;
  category: string;
  notes: string;
}

export interface TokenHoldingRaw {
  mint: string;
  symbol: string;
  name: string;
  decimals: number;
  uiAmount: number;
  tokenProgram: TokenProgramType;
  isTokenizedEquity: boolean;
}

export interface PoolDepthSummary {
  poolAddress: string;
  dexId: string;
  reserveUsd: number;
  volume24hUsd: number;
  priceUsd: number;
  anomalousTradeRatio: number;
}

export interface EnrichedHolding extends TokenHoldingRaw {
  priceUsd: number | null;
  spotUsd: number;
  volume24hUsd: number;
  usableDepthUsd: number;
  anomalousTradeRatio: number;
  topPool: PoolDepthSummary | null;
  coingeckoId: string | null;
}

export interface TreasuryApiMeta {
  cacheHits: number;
  cacheMisses: number;
  providerWarnings: string[];
}

export type Asc820Level = 1 | 2 | 3;

export interface ValuationPolicy {
  dustSpotUsdThreshold: number;
  dustDepthUsdThreshold: number;
  illiquidDepthUsdThreshold: number;
  illiquidHaircutFloor: number;
  lockedDefaultHaircut: number;
  anomalousRatioThreshold: number;
  spotToDepthThreshold: number;
  spotToVolumeThreshold: number;
  offHoursEquitySpreadHaircut: number;
  maxHaircut: number;
}

export interface ValuedHolding extends EnrichedHolding {
  asc820Level: Asc820Level;
  larvUsd: number;
  haircutPct: number;
  isDustQuarantined: boolean;
  isAnomalous: boolean;
  markedLockedInUi: boolean;
  classificationNote: string;
}

export interface LarvWaterfallBreakdown {
  grossSpotUsd: number;
  dustQuarantineDeductionUsd: number;
  anomalousDeductionUsd: number;
  thinDepthDeductionUsd: number;
  offHoursEquityDeductionUsd: number;
  lockedDeductionUsd: number;
  illiquidFloorDeductionUsd: number;
  finalLarvUsd: number;
}

export interface TreasuryValuationSummary {
  totalSpotUsd: number;
  quarantinedDustSpotUsd: number;
  totalLarvUsd: number;
  totalHaircutUsd: number;
  totalHaircutPct: number;
  realizableRatio: number;
  level1Usd: number;
  level2Usd: number;
  level3Usd: number;
  level1Pct: number;
  level2Pct: number;
  level3Pct: number;
  anomalousCount: number;
  offHoursDowngradeCount: number;
  policyHash: string;
  policy: ValuationPolicy;
  waterfall: LarvWaterfallBreakdown;
}

export interface TreasuryApiResponse {
  address: string;
  fetchedAt: string;
  valuationTimestamp: string;
  holdings: EnrichedHolding[];
  totalSpotUsd: number;
  valuedHoldings: ValuedHolding[];
  quarantinedDust: ValuedHolding[];
  valuation: TreasuryValuationSummary;
  policyHash: string;
  meta: TreasuryApiMeta;
}

export type LpPricingSource = 'coingecko_liquidity_events' | 'helius_rpc_plus_cg_history';

export type CostBasisMethod = 'fifo' | 'weighted_avg';

export interface LpPositionInput {
  walletAddress: string;
  poolAddress: string;
  dexId: string;
  firstDepositTs: number;
}

export interface NormalizedLpEvent {
  txHash: string;
  timestamp: number;
  kind: 'add' | 'remove';
  tokenASymbol: string;
  tokenAAmount: number;
  tokenBSymbol: string;
  tokenBAmount: number;
  totalUsdValue: number;
  pricingSource: LpPricingSource;
}

export interface LpCostBasisSummary {
  method: CostBasisMethod;
  events: NormalizedLpEvent[];
  pricingSource: LpPricingSource;
  totalAddedUsd: number;
  totalRemovedUsd: number;
  remainingCostBasisUsd: number;
  realizedPnlUsd: number;
  unrealizedPnlUsd: number | null;
  eventCount: number;
  scopeNote: string;
}

export interface FairbookMemoCert {
  v: 1;
  app: 'fairbook';
  period_id: string;
  merkle_root: string;
  spot_usd: number;
  larv_usd: number;
  policy_hash: string;
}

export type LeaderboardDataSource = 'sqlite_live' | 'seeded_demo';
export type CorporateBenchmarkSource = 'coingecko_live' | 'seeded_benchmark';

export interface LeaderboardDaoRow {
  address: string;
  label: string;
  category: string;
  spotUsd: number;
  larvUsd: number;
  haircutUsd: number;
  haircutPct: number;
  realizableRatio: number;
  level1Pct: number;
  level2Pct: number;
  level3Pct: number;
  anomalousFlags: number;
  offHoursDowngrades: number;
  updatedAt: string;
  dataSource: LeaderboardDataSource;
}

export interface LeaderboardAggregates {
  treasuryCount: number;
  totalSpotUsd: number;
  totalLarvUsd: number;
  totalHaircutUsd: number;
  aggregateHaircutPct: number;
  aggregateRealizableRatio: number;
  totalAnomalousFlags: number;
}

export interface CorporateTreasuryBenchmark {
  name: string;
  symbol: string;
  country: string;
  coinId: 'solana' | 'bitcoin';
  totalHoldings: number;
  totalEntryValueUsd: number;
  totalCurrentValueUsd: number;
  percentageOfTotalSupply: number;
}

export interface LeaderboardApiResponse {
  daos: LeaderboardDaoRow[];
  aggregates: LeaderboardAggregates;
  corporateBenchmarks: CorporateTreasuryBenchmark[];
  dataSource: LeaderboardDataSource;
  corporateSource: CorporateBenchmarkSource;
  updatedAt: string;
  warnings: string[];
}
