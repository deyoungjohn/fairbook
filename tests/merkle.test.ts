import { Keypair } from '@solana/web3.js';
import { describe, expect, it } from 'vitest';
import { GET } from '@/app/api/verify/[txSig]/route';
import { buildDemoAuditProofAndCert } from '@/lib/demo-proof';
import {
  buildFairbookMemoTx,
  createFairbookMemoCert,
  extractFairbookMemoFromTransaction,
  MEMO_PROGRAM_ID,
  parseFairbookMemoString,
} from '@/lib/memo';
import {
  buildSaltedMerkleTree,
  canonicalStringify,
  verifySaltedMerkleProof,
} from '@/lib/merkle';

describe('Phase 5 — Salted Merkle Tree Engine (merkle.ts)', () => {
  it('canonicalStringify is key-order independent for nested objects', () => {
    const a = { b: 2, a: { y: true, x: [1, { d: 4, c: 3 }] } };
    const b = { a: { x: [1, { c: 3, d: 4 }], y: true }, b: 2 };
    expect(canonicalStringify(a)).toBe(canonicalStringify(b));
  });

  it('produces deterministic root for fixed nonces and distinct roots for random nonces', async () => {
    const leaves = [{ symbol: 'SOL', spotUsd: 1000 }, { symbol: 'USDC', spotUsd: 500 }];
    const fixedNonces = ['a'.repeat(64), 'b'.repeat(64)];

    const tree1 = await buildSaltedMerkleTree(leaves, fixedNonces);
    const tree2 = await buildSaltedMerkleTree(leaves, fixedNonces);
    expect(tree1.root).toBe(tree2.root);
    expect(tree1.root).toMatch(/^[0-9a-f]{64}$/);

    const randomTree = await buildSaltedMerkleTree(leaves);
    expect(randomTree.root).not.toBe(tree1.root);
  });

  it('verifies clean proof and immediately detects a 1-byte (+$0.01) tamper', async () => {
    const leaves = [
      { symbol: 'SOL', spotUsd: 1000.0 },
      { symbol: 'USDC', spotUsd: 500.0 },
      { symbol: 'TSLAx', spotUsd: 350.0 },
    ];
    const tree = await buildSaltedMerkleTree(leaves);

    const clean = await verifySaltedMerkleProof(
      tree.leaves.map((l) => ({ nonce: l.nonce, data: l.data })),
      tree.root,
    );
    expect(clean.verified).toBe(true);
    expect(clean.recomputedRoot).toBe(tree.root);

    // 1-Byte Tamper: mutate spotUsd by +$0.01
    const tamperedLeaves = tree.leaves.map((l, idx) =>
      idx === 0
        ? { nonce: l.nonce, data: { ...(l.data as Record<string, unknown>), spotUsd: 1000.01 } }
        : { nonce: l.nonce, data: l.data },
    );
    const tampered = await verifySaltedMerkleProof(tamperedLeaves, tree.root);
    expect(tampered.verified).toBe(false);
    expect(tampered.recomputedRoot).not.toBe(tree.root);
  });

  it('handles empty, single-leaf, even-leaf, and odd-leaf (3, 5) trees cleanly', async () => {
    for (const count of [0, 1, 2, 3, 5]) {
      const data = Array.from({ length: count }, (_, i) => ({ index: i, val: i * 10 }));
      const tree = await buildSaltedMerkleTree(data);
      const check = await verifySaltedMerkleProof(
        tree.leaves.map((l) => ({ nonce: l.nonce, data: l.data })),
        tree.root,
      );
      expect(check.verified).toBe(true);
      expect(check.leafCount).toBe(count);
    }
  });
});

describe('Phase 5 — Solana Memo Builder & Parser (memo.ts)', () => {
  it('createFairbookMemoCert stays strictly under 260 bytes and builds a read-only spl-memo tx', () => {
    const signer = Keypair.generate().publicKey;
    const cert = createFairbookMemoCert({
      periodId: '2026-06-10T15:00:00.000Z',
      merkleRoot: 'f'.repeat(64),
      spotUsd: 2_086_540,
      larvUsd: 1_990_000,
      policyHash: '0123456789abcdef',
    });

    const byteLen = new TextEncoder().encode(JSON.stringify(cert)).length;
    expect(byteLen).toBeLessThan(260);

    const tx = buildFairbookMemoTx(signer, cert);
    expect(tx.instructions).toHaveLength(1);
    const ix = tx.instructions[0];
    expect(ix.programId.equals(MEMO_PROGRAM_ID)).toBe(true);
    expect(ix.keys).toEqual([{ pubkey: signer, isSigner: true, isWritable: false }]);
    expect(parseFairbookMemoString(ix.data.toString('utf8'))).toEqual(cert);
  });

  it('parseFairbookMemoString rejects malformed or non-Fairbook JSON', () => {
    expect(parseFairbookMemoString('not json')).toBeNull();
    expect(parseFairbookMemoString(JSON.stringify({ v: 2, app: 'fairbook' }))).toBeNull();
    expect(parseFairbookMemoString(JSON.stringify({ v: 1, app: 'other' }))).toBeNull();
  });

  it('extractFairbookMemoFromTransaction parses both parsed spl-memo instructions and logMessages fallback', () => {
    const signer = Keypair.generate().publicKey.toBase58();
    const cert = createFairbookMemoCert({
      periodId: '2026-06-10T15:00Z',
      merkleRoot: 'a'.repeat(64),
      spotUsd: 1000,
      larvUsd: 950,
      policyHash: 'abcdef0123456789',
    });
    const memoJson = JSON.stringify(cert);

    const fromParsedIx = extractFairbookMemoFromTransaction({
      blockTime: 1781103600,
      slot: 123456,
      transaction: {
        message: {
          accountKeys: [{ pubkey: signer, signer: true }],
          instructions: [{ program: 'spl-memo', parsed: memoJson }],
        },
      },
    });
    expect(fromParsedIx).toMatchObject({
      cert,
      signerPubkey: signer,
      blockTime: 1781103600,
      slot: 123456,
    });

    const fromLogFallback = extractFairbookMemoFromTransaction({
      blockTime: 1781103605,
      slot: 123457,
      transaction: {
        message: {
          accountKeys: [signer],
          instructions: [],
        },
      },
      meta: {
        logMessages: [`Program log: Memo (len ${memoJson.length}): ${JSON.stringify(memoJson)}`],
      },
    });
    expect(fromLogFallback).toMatchObject({
      cert,
      signerPubkey: signer,
      blockTime: 1781103605,
      slot: 123457,
    });
  });
});

describe('Phase 5 — GET /api/verify/[txSig]', () => {
  it('returns 200 for /api/verify/demo with cert matching demo proof package', async () => {
    const { proof } = await buildDemoAuditProofAndCert();
    const res = await GET(new Request('http://localhost/api/verify/demo'), {
      params: Promise.resolve({ txSig: 'demo' }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.isDemo).toBe(true);
    expect(body.cert.merkle_root).toBe(proof.merkleRoot);

    const verified = await verifySaltedMerkleProof(
      proof.leaves.map((l) => ({ nonce: l.nonce, data: l.data })),
      body.cert.merkle_root,
    );
    expect(verified.verified).toBe(true);
  });

  it('returns 400 for an invalid transaction signature format', async () => {
    const res = await GET(new Request('http://localhost/api/verify/bad-sig'), {
      params: Promise.resolve({ txSig: 'bad-sig' }),
    });
    expect(res.status).toBe(400);
  });
});
