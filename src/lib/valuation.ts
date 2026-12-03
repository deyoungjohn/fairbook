import { isUsEquityMarketClosed } from '@/lib/market-hours';
import type {
  EnrichedHolding,
  LarvWaterfallBreakdown,
  TreasuryValuationSummary,
  ValuationPolicy,
  ValuedHolding,
} from '@/lib/types';

export const DEFAULT_VALUATION_POLICY: ValuationPolicy = {
  dustSpotUsdThreshold: 100,
  dustDepthUsdThreshold: 5_000,
  illiquidDepthUsdThreshold: 10_000,
  illiquidHaircutFloor: 0.85,
  lockedDefaultHaircut: 0.35,
  anomalousRatioThreshold: 0.05,
  spotToDepthThreshold: 0.20,
  spotToVolumeThreshold: 0.10,
  offHoursEquitySpreadHaircut: 0.03,
  maxHaircut: 0.95,
};

export interface ClassifyHoldingOptions {
  valuationDate?: Date;
  markedLocked?: boolean;
  whitelisted?: boolean;
  policy?: Partial<ValuationPolicy>;
}

export interface ValueTreasuryOptions {
  valuationDate?: Date;
  lockedMints?: string[];
  whitelistedMints?: string[];
  policy?: Partial<ValuationPolicy>;
}

type ClassificationStage =
  | 'dust_quarantine'
  | 'locked'
  | 'illiquid_floor'
  | 'off_hours_equity'
  | 'thin_or_anomalous'
  | 'active_principal';

interface InternalClassificationResult {
  valued: ValuedHolding;
  stage: ClassificationStage;
  offHoursDeductionUsd: number;
  thinDepthDeductionUsd: number;
  anomalousDeductionUsd: number;
}

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256HexSync(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  const rotr = (x: number, n: number): number => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((n) => n.toString(16).padStart(8, '0'))
    .join('');
}

function canonicalSortValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalSortValue);
  }
  if (value !== null && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      sorted[key] = canonicalSortValue((value as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return value;
}

export function resolvePolicy(overrides?: Partial<ValuationPolicy>): ValuationPolicy {
  return {
    ...DEFAULT_VALUATION_POLICY,
    ...overrides,
  };
}

/**
 * Canonical sorted-key JSON SHA-256 hash of ValuationPolicy, truncated to 16 lowercase hex chars.
 */
export function computePolicyHash(policy: ValuationPolicy): string {
  const canonical = JSON.stringify(canonicalSortValue(policy));
  return sha256HexSync(canonical).slice(0, 16);
}

function classifyHoldingInternal(
  holding: EnrichedHolding,
  options: ClassifyHoldingOptions = {},
): InternalClassificationResult {
  const policy = resolvePolicy(options.policy);
  const valuationDate = options.valuationDate ?? new Date();
  const markedLocked = options.markedLocked ?? false;
  const whitelisted = options.whitelisted ?? false;
  const isAnomalous = holding.anomalousTradeRatio > policy.anomalousRatioThreshold;

  // Priority 1: Spam / Dust Quarantine
  if (
    !whitelisted &&
    holding.spotUsd < policy.dustSpotUsdThreshold &&
    holding.usableDepthUsd < policy.dustDepthUsdThreshold
  ) {
    return {
      stage: 'dust_quarantine',
      offHoursDeductionUsd: 0,
      thinDepthDeductionUsd: 0,
      anomalousDeductionUsd: 0,
      valued: {
        ...holding,
        asc820Level: 3,
        larvUsd: 0,
        haircutPct: 1,
        isDustQuarantined: true,
        isAnomalous,
        markedLockedInUi: false,
        classificationNote:
          'Quarantined spam/dust holding (spot < $100 and pool depth < $5,000; excluded from main NAV)',
      },
    };
  }

  // Priority 2: Locked / Vesting Override (UI Toggle)
  if (markedLocked) {
    const haircutPct = policy.lockedDefaultHaircut;
    const larvUsd = holding.spotUsd * (1 - haircutPct);
    return {
      stage: 'locked',
      offHoursDeductionUsd: 0,
      thinDepthDeductionUsd: 0,
      anomalousDeductionUsd: 0,
      valued: {
        ...holding,
        asc820Level: 3,
        larvUsd,
        haircutPct,
        isDustQuarantined: false,
        isAnomalous,
        markedLockedInUi: true,
        classificationNote: 'Contractually locked/vesting (ASU 2023-08 sale-restriction disclosure)',
      },
    };
  }

  // Priority 3: Illiquid Long-Tail Floor
  if (holding.priceUsd === null || holding.usableDepthUsd < policy.illiquidDepthUsdThreshold) {
    const isUnpriced = holding.priceUsd === null;
    const haircutPct = isUnpriced ? 1 : policy.illiquidHaircutFloor;
    const larvUsd = isUnpriced ? 0 : holding.spotUsd * (1 - haircutPct);
    return {
      stage: 'illiquid_floor',
      offHoursDeductionUsd: 0,
      thinDepthDeductionUsd: 0,
      anomalousDeductionUsd: 0,
      valued: {
        ...holding,
        asc820Level: 3,
        larvUsd,
        haircutPct,
        isDustQuarantined: false,
        isAnomalous,
        markedLockedInUi: false,
        classificationNote: isUnpriced
          ? 'Unpriced illiquid asset (ASC 820 Level 3; 0 realizable value)'
          : 'Illiquid long-tail floor (usable pool depth < $10,000; ASC 820 Level 3)',
      },
    };
  }

  const effectiveDepthUsd = Math.max(holding.usableDepthUsd, 1);

  // Priority 4: Weekend / After-Hours Tokenized Equity Rule
  if (holding.isTokenizedEquity && isUsEquityMarketClosed(valuationDate)) {
    const rawOffHours = policy.offHoursEquitySpreadHaircut;
    const rawDepth = holding.spotUsd / (2 * effectiveDepthUsd);
    const rawAnom = 0.5 * holding.anomalousTradeRatio;
    const rawTotal = rawOffHours + rawDepth + rawAnom;
    const haircutPct = Math.min(policy.maxHaircut, rawTotal);
    const larvUsd = holding.spotUsd * (1 - haircutPct);
    const deduction = holding.spotUsd - larvUsd;

    const offHoursDeductionUsd = rawTotal > 0 ? deduction * (rawOffHours / rawTotal) : deduction;
    const thinDepthDeductionUsd = rawTotal > 0 ? deduction * (rawDepth / rawTotal) : 0;
    const anomalousDeductionUsd = rawTotal > 0 ? deduction * (rawAnom / rawTotal) : 0;

    return {
      stage: 'off_hours_equity',
      offHoursDeductionUsd,
      thinDepthDeductionUsd,
      anomalousDeductionUsd,
      valued: {
        ...holding,
        asc820Level: 2,
        larvUsd,
        haircutPct,
        isDustQuarantined: false,
        isAnomalous,
        markedLockedInUi: false,
        classificationNote:
          'Off-hours US equity downgrade (Level 1 -> Level 2; weekend/after-hours spread widening)',
      },
    };
  }

  // Priority 5: Thin Depth or Anomalous Print Rule
  const cleanVol24hUsd = holding.volume24hUsd * (1 - holding.anomalousTradeRatio);
  const isThinDepth = holding.spotUsd / holding.usableDepthUsd > policy.spotToDepthThreshold;
  const isThinVolume =
    cleanVol24hUsd > 0 && holding.spotUsd / cleanVol24hUsd > policy.spotToVolumeThreshold;

  if (isAnomalous || isThinDepth || isThinVolume) {
    const rawDepth = holding.spotUsd / (2 * effectiveDepthUsd);
    const rawAnom = 0.5 * holding.anomalousTradeRatio;
    const rawTotal = rawDepth + rawAnom;
    const haircutPct = Math.min(policy.maxHaircut, rawTotal);
    const larvUsd = holding.spotUsd * (1 - haircutPct);
    const deduction = holding.spotUsd - larvUsd;

    const thinDepthDeductionUsd = rawTotal > 0 ? deduction * (rawDepth / rawTotal) : deduction;
    const anomalousDeductionUsd = rawTotal > 0 ? deduction * (rawAnom / rawTotal) : 0;

    const reasons: string[] = [];
    if (isAnomalous) reasons.push('anomalous wash-trade ratio > 5%');
    if (isThinDepth) reasons.push('position > 20% of pool depth');
    if (isThinVolume) reasons.push('position > 10% of clean 24h volume');

    return {
      stage: 'thin_or_anomalous',
      offHoursDeductionUsd: 0,
      thinDepthDeductionUsd,
      anomalousDeductionUsd,
      valued: {
        ...holding,
        asc820Level: 2,
        larvUsd,
        haircutPct,
        isDustQuarantined: false,
        isAnomalous,
        markedLockedInUi: false,
        classificationNote: `ASC 820 Level 2 haircut (${reasons.join('; ')})`,
      },
    };
  }

  // Priority 6: Active Principal Market
  return {
    stage: 'active_principal',
    offHoursDeductionUsd: 0,
    thinDepthDeductionUsd: 0,
    anomalousDeductionUsd: 0,
    valued: {
      ...holding,
      asc820Level: 1,
      larvUsd: holding.spotUsd,
      haircutPct: 0,
      isDustQuarantined: false,
      isAnomalous: false,
      markedLockedInUi: false,
      classificationNote: 'Active principal market (ASC 820 Level 1)',
    },
  };
}

export function classifyAndValueHolding(
  holding: EnrichedHolding,
  options: ClassifyHoldingOptions = {},
): ValuedHolding {
  return classifyHoldingInternal(holding, options).valued;
}

export function valueTreasuryHoldings(
  holdings: EnrichedHolding[],
  options: ValueTreasuryOptions = {},
): {
  valuedHoldings: ValuedHolding[];
  quarantinedDust: ValuedHolding[];
  valuation: TreasuryValuationSummary;
} {
  const policy = resolvePolicy(options.policy);
  const policyHash = computePolicyHash(policy);
  const lockedSet = new Set(options.lockedMints ?? []);
  const whitelistSet = new Set(options.whitelistedMints ?? []);

  const valuedHoldings: ValuedHolding[] = [];
  const quarantinedDust: ValuedHolding[] = [];

  let grossSpotUsd = 0;
  let dustQuarantineDeductionUsd = 0;
  let anomalousDeductionUsd = 0;
  let thinDepthDeductionUsd = 0;
  let offHoursEquityDeductionUsd = 0;
  let lockedDeductionUsd = 0;
  let illiquidFloorDeductionUsd = 0;

  let totalSpotUsd = 0;
  let totalLarvUsd = 0;
  let level1Usd = 0;
  let level2Usd = 0;
  let level3Usd = 0;
  let anomalousCount = 0;
  let offHoursDowngradeCount = 0;

  for (const holding of holdings) {
    grossSpotUsd += holding.spotUsd;

    const result = classifyHoldingInternal(holding, {
      valuationDate: options.valuationDate,
      markedLocked: lockedSet.has(holding.mint),
      whitelisted: whitelistSet.has(holding.mint),
      policy,
    });

    const v = result.valued;
    if (v.isDustQuarantined) {
      quarantinedDust.push(v);
      dustQuarantineDeductionUsd += v.spotUsd;
      continue;
    }

    valuedHoldings.push(v);
    totalSpotUsd += v.spotUsd;
    totalLarvUsd += v.larvUsd;

    if (v.asc820Level === 1) level1Usd += v.larvUsd;
    else if (v.asc820Level === 2) level2Usd += v.larvUsd;
    else level3Usd += v.larvUsd;

    if (v.isAnomalous) anomalousCount += 1;
    if (result.stage === 'off_hours_equity') offHoursDowngradeCount += 1;

    const deduction = v.spotUsd - v.larvUsd;
    if (result.stage === 'locked') {
      lockedDeductionUsd += deduction;
    } else if (result.stage === 'illiquid_floor') {
      illiquidFloorDeductionUsd += deduction;
    } else if (result.stage === 'off_hours_equity' || result.stage === 'thin_or_anomalous') {
      offHoursEquityDeductionUsd += result.offHoursDeductionUsd;
      thinDepthDeductionUsd += result.thinDepthDeductionUsd;
      anomalousDeductionUsd += result.anomalousDeductionUsd;
    }
  }

  const totalHaircutUsd = totalSpotUsd - totalLarvUsd;
  const totalHaircutPct = totalSpotUsd > 0 ? totalHaircutUsd / totalSpotUsd : 0;
  const realizableRatio = totalSpotUsd > 0 ? totalLarvUsd / totalSpotUsd : 1;

  const level1Pct = totalLarvUsd > 0 ? (level1Usd / totalLarvUsd) * 100 : 0;
  const level2Pct = totalLarvUsd > 0 ? (level2Usd / totalLarvUsd) * 100 : 0;
  const level3Pct = totalLarvUsd > 0 ? (level3Usd / totalLarvUsd) * 100 : 0;

  const waterfall: LarvWaterfallBreakdown = {
    grossSpotUsd,
    dustQuarantineDeductionUsd,
    anomalousDeductionUsd,
    thinDepthDeductionUsd,
    offHoursEquityDeductionUsd,
    lockedDeductionUsd,
    illiquidFloorDeductionUsd,
    finalLarvUsd: totalLarvUsd,
  };

  return {
    valuedHoldings,
    quarantinedDust,
    valuation: {
      totalSpotUsd,
      quarantinedDustSpotUsd: dustQuarantineDeductionUsd,
      totalLarvUsd,
      totalHaircutUsd,
      totalHaircutPct,
      realizableRatio,
      level1Usd,
      level2Usd,
      level3Usd,
      level1Pct,
      level2Pct,
      level3Pct,
      anomalousCount,
      offHoursDowngradeCount,
      policyHash,
      policy,
      waterfall,
    },
  };
}
