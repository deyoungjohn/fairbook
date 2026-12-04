import { ACCOUNTING_DISCLAIMER } from '@/lib/export';
import type {
  LpCostBasisSummary,
  TreasuryApiResponse,
  TreasuryValuationSummary,
  ValuationPolicy,
  ValuedHolding,
} from '@/lib/types';

export interface SaltedMerkleLeaf {
  index: number;
  nonce: string;
  data: unknown;
  canonicalJson: string;
  hash: string;
}

export interface SaltedMerkleTree {
  root: string;
  leaves: SaltedMerkleLeaf[];
  layers: string[][];
}

export interface MerkleVerificationResult {
  verified: boolean;
  recomputedRoot: string;
  expectedRoot: string;
  leafCount: number;
}

export interface FairbookAuditProofPackage {
  schemaVersion: 1;
  app: 'fairbook';
  address: string;
  fetchedAt: string;
  valuationTimestamp: string;
  periodId: string;
  policyHash: string;
  policy: ValuationPolicy;
  spotUsd: number;
  larvUsd: number;
  merkleRoot: string;
  leaves: SaltedMerkleLeaf[];
  summary: TreasuryValuationSummary;
  valuedHoldings: ValuedHolding[];
  quarantinedDust: ValuedHolding[];
  lpSummaries: LpCostBasisSummary[];
  disclaimer: string;
}

function canonicalSort(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalSort);
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const v = (value as Record<string, unknown>)[key];
      if (v !== undefined) {
        out[key] = canonicalSort(v);
      }
    }
    return out;
  }
  return value;
}

export function canonicalStringify(value: unknown): string {
  return JSON.stringify(canonicalSort(value));
}

async function getWebCrypto(): Promise<Crypto> {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    return globalThis.crypto;
  }
  const nodeCrypto = 'node:crypto';
  const mod = (await import(/* webpackIgnore: true */ nodeCrypto)) as {
    webcrypto: Crypto;
  };
  return mod.webcrypto;
}

export function generateSaltHex(bytes = 32): string {
  const buf = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(buf);
  return Array.from(buf)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function generateSaltHexAsync(bytes = 32): Promise<string> {
  const buf = new Uint8Array(bytes);
  const webCrypto = await getWebCrypto();
  webCrypto.getRandomValues(buf);
  return Array.from(buf)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const webCrypto = await getWebCrypto();
  const digest = await webCrypto.subtle.digest('SHA-256', new Uint8Array(encoded));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function computeMerkleLayers(leafHashes: string[]): Promise<string[][]> {
  if (leafHashes.length === 0) {
    const emptyRoot = await sha256Hex('fairbook:empty');
    return [[emptyRoot]];
  }

  const layers: string[][] = [leafHashes];
  let current = leafHashes;

  while (current.length > 1) {
    const next: string[] = [];
    for (let i = 0; i < current.length; i += 2) {
      const left = current[i];
      const right = current[i + 1] ?? current[i];
      next.push(await sha256Hex(`${left}:${right}`));
    }
    layers.push(next);
    current = next;
  }

  return layers;
}

export async function buildSaltedMerkleTree(
  leavesData: unknown[],
  nonces?: string[],
): Promise<SaltedMerkleTree> {
  if (nonces && nonces.length !== leavesData.length) {
    throw new Error(
      `Expected ${leavesData.length} nonces to match leaves length, received ${nonces.length}.`,
    );
  }

  const leaves: SaltedMerkleLeaf[] = [];
  for (let i = 0; i < leavesData.length; i++) {
    const data = leavesData[i];
    const nonce = nonces ? nonces[i] : await generateSaltHexAsync(32);
    const canonicalJson = canonicalStringify(data);
    const hash = await sha256Hex(`${nonce}:${canonicalJson}`);
    leaves.push({
      index: i,
      nonce,
      data,
      canonicalJson,
      hash,
    });
  }

  const layers = await computeMerkleLayers(leaves.map((l) => l.hash));
  const root = layers[layers.length - 1][0];

  return { root, leaves, layers };
}

export async function verifySaltedMerkleProof(
  proofLeaves: Array<{ nonce: string; data: unknown }>,
  expectedRoot: string,
): Promise<MerkleVerificationResult> {
  const leafHashes = await Promise.all(
    proofLeaves.map((leaf) => sha256Hex(`${leaf.nonce}:${canonicalStringify(leaf.data)}`)),
  );
  const layers = await computeMerkleLayers(leafHashes);
  const recomputedRoot = layers[layers.length - 1][0];

  return {
    verified: recomputedRoot.toLowerCase() === expectedRoot.toLowerCase(),
    recomputedRoot,
    expectedRoot: expectedRoot.toLowerCase(),
    leafCount: proofLeaves.length,
  };
}

export async function buildAuditProofPackage(
  report: TreasuryApiResponse,
  lpSummaries: LpCostBasisSummary[] = [],
  nonces?: string[],
): Promise<FairbookAuditProofPackage> {
  const rawLeaves: unknown[] = [
    ...report.valuedHoldings.map((h) => ({ kind: 'holding', ...h })),
    ...report.quarantinedDust.map((h) => ({ kind: 'dust', ...h })),
    ...lpSummaries.map((lp) => ({ kind: 'lp_basis', ...lp })),
  ];

  const tree = await buildSaltedMerkleTree(rawLeaves, nonces);

  return {
    schemaVersion: 1,
    app: 'fairbook',
    address: report.address,
    fetchedAt: report.fetchedAt,
    valuationTimestamp: report.valuationTimestamp,
    periodId: report.valuationTimestamp,
    policyHash: report.policyHash,
    policy: report.valuation.policy,
    spotUsd: Math.round(report.valuation.totalSpotUsd * 100) / 100,
    larvUsd: Math.round(report.valuation.totalLarvUsd * 100) / 100,
    merkleRoot: tree.root,
    leaves: tree.leaves,
    summary: report.valuation,
    valuedHoldings: report.valuedHoldings,
    quarantinedDust: report.quarantinedDust,
    lpSummaries,
    disclaimer: ACCOUNTING_DISCLAIMER,
  };
}
