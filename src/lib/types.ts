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

export interface TreasuryApiResponse {
  address: string;
  fetchedAt: string;
  valuationTimestamp: string;
  holdings: EnrichedHolding[];
  totalSpotUsd: number;
  meta: TreasuryApiMeta;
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

export type LpPricingSource = 'coingecko_liquidity_events' | 'helius_rpc_plus_cg_history';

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

export interface FairbookMemoCert {
  v: 1;
  app: 'fairbook';
  period_id: string;
  merkle_root: string;
  spot_usd: number;
  larv_usd: number;
  policy_hash: string;
}
