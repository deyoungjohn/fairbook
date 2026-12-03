import { PublicKey, Transaction, TransactionInstruction } from '@solana/web3.js';
import type { FairbookMemoCert } from '@/lib/types';

export const MEMO_PROGRAM_ID = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');
export const MAX_MEMO_BYTES = 566;
export const MAX_FAIRBOOK_CERT_BYTES = 260;

const HEX_64_RE = /^[0-9a-f]{64}$/i;
const HEX_16_RE = /^[0-9a-f]{16}$/i;

export interface CreateFairbookMemoCertInput {
  periodId: string;
  merkleRoot: string;
  spotUsd: number;
  larvUsd: number;
  policyHash: string;
}

export function createFairbookMemoCert(input: CreateFairbookMemoCertInput): FairbookMemoCert {
  if (!input.periodId || input.periodId.trim() === '') {
    throw new Error('periodId is required for FairbookMemoCert.');
  }
  if (!HEX_64_RE.test(input.merkleRoot)) {
    throw new Error('merkleRoot must be a 64-character hex SHA-256 digest.');
  }
  if (!HEX_16_RE.test(input.policyHash)) {
    throw new Error('policyHash must be a 16-character hex digest.');
  }

  const cert: FairbookMemoCert = {
    v: 1,
    app: 'fairbook',
    period_id: input.periodId,
    merkle_root: input.merkleRoot.toLowerCase(),
    spot_usd: Math.round(input.spotUsd),
    larv_usd: Math.round(input.larvUsd),
    policy_hash: input.policyHash.toLowerCase(),
  };

  const byteLen = new TextEncoder().encode(JSON.stringify(cert)).length;
  if (byteLen >= MAX_FAIRBOOK_CERT_BYTES) {
    throw new Error(
      `FairbookMemoCert payload (${byteLen} bytes) exceeds ${MAX_FAIRBOOK_CERT_BYTES}-byte limit.`,
    );
  }

  return cert;
}

export function buildFairbookMemoInstruction(
  signer: PublicKey,
  cert: FairbookMemoCert,
): TransactionInstruction {
  const serialized = JSON.stringify(cert);
  const bytes = new TextEncoder().encode(serialized);
  if (bytes.length > MAX_MEMO_BYTES) {
    throw new Error(`Memo payload (${bytes.length} bytes) exceeds ${MAX_MEMO_BYTES}-byte limit.`);
  }

  return new TransactionInstruction({
    programId: MEMO_PROGRAM_ID,
    keys: [{ pubkey: signer, isSigner: true, isWritable: false }],
    data: Buffer.from(bytes),
  });
}

export function buildFairbookMemoTx(signer: PublicKey, cert: FairbookMemoCert): Transaction {
  return new Transaction().add(buildFairbookMemoInstruction(signer, cert));
}

export function parseFairbookMemoString(rawMemo: string): FairbookMemoCert | null {
  try {
    const trimmed = rawMemo.trim();
    if (!trimmed.startsWith('{')) {
      return null;
    }
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    if (
      parsed.v !== 1 ||
      parsed.app !== 'fairbook' ||
      typeof parsed.period_id !== 'string' ||
      parsed.period_id.length === 0 ||
      typeof parsed.merkle_root !== 'string' ||
      !HEX_64_RE.test(parsed.merkle_root) ||
      typeof parsed.policy_hash !== 'string' ||
      !HEX_16_RE.test(parsed.policy_hash) ||
      typeof parsed.spot_usd !== 'number' ||
      !Number.isFinite(parsed.spot_usd) ||
      typeof parsed.larv_usd !== 'number' ||
      !Number.isFinite(parsed.larv_usd)
    ) {
      return null;
    }

    return {
      v: 1,
      app: 'fairbook',
      period_id: parsed.period_id,
      merkle_root: parsed.merkle_root.toLowerCase(),
      spot_usd: parsed.spot_usd,
      larv_usd: parsed.larv_usd,
      policy_hash: parsed.policy_hash.toLowerCase(),
    };
  } catch {
    return null;
  }
}

export interface ExtractedFairbookMemo {
  cert: FairbookMemoCert;
  signerPubkey: string;
  blockTime: number | null;
  slot: number | null;
}

interface ParsedTxLike {
  blockTime?: number | null;
  slot?: number | null;
  transaction?: {
    message?: {
      accountKeys?: Array<string | { pubkey?: string | { toBase58?: () => string }; signer?: boolean }>;
      instructions?: Array<{
        program?: string;
        programId?: string | { toBase58?: () => string };
        parsed?: unknown;
      }>;
    };
  };
  meta?: {
    logMessages?: string[] | null;
  } | null;
}

function getKeyBase58(
  key: string | { pubkey?: string | { toBase58?: () => string } } | undefined,
): string | null {
  if (!key) return null;
  if (typeof key === 'string') return key;
  if (typeof key.pubkey === 'string') return key.pubkey;
  if (key.pubkey && typeof key.pubkey.toBase58 === 'function') {
    return key.pubkey.toBase58();
  }
  return null;
}

export function extractFairbookMemoFromTransaction(tx: unknown): ExtractedFairbookMemo | null {
  if (!tx || typeof tx !== 'object') {
    return null;
  }
  const parsedTx = tx as ParsedTxLike;
  const accountKeys = parsedTx.transaction?.message?.accountKeys ?? [];
  const signerPubkey = getKeyBase58(accountKeys[0]) ?? '';
  if (!signerPubkey) {
    return null;
  }

  const instructions = parsedTx.transaction?.message?.instructions ?? [];
  for (const ix of instructions) {
    const programIdStr =
      typeof ix.programId === 'string'
        ? ix.programId
        : ix.programId && typeof ix.programId.toBase58 === 'function'
          ? ix.programId.toBase58()
          : '';
    const isMemo = ix.program === 'spl-memo' || programIdStr === MEMO_PROGRAM_ID.toBase58();
    if (!isMemo) continue;

    if (typeof ix.parsed === 'string') {
      const cert = parseFairbookMemoString(ix.parsed);
      if (cert) {
        return {
          cert,
          signerPubkey,
          blockTime: parsedTx.blockTime ?? null,
          slot: parsedTx.slot ?? null,
        };
      }
    }
  }

  // Fallback: parse Memo logMessages ("Program log: Memo (len N): ...")
  const logs = parsedTx.meta?.logMessages ?? [];
  for (const line of logs) {
    const match = line.match(/Program log: Memo \(len \d+\):\s*(.+)$/);
    if (!match) continue;
    let candidate = match[1].trim();
    if (candidate.startsWith('"') && candidate.endsWith('"')) {
      try {
        const unquoted = JSON.parse(candidate);
        if (typeof unquoted === 'string') {
          candidate = unquoted;
        }
      } catch {
        // Ignore unquoting failure and try raw candidate
      }
    }
    const cert = parseFairbookMemoString(candidate);
    if (cert) {
      return {
        cert,
        signerPubkey,
        blockTime: parsedTx.blockTime ?? null,
        slot: parsedTx.slot ?? null,
      };
    }
  }

  return null;
}
