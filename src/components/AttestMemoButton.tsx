'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Connection } from '@solana/web3.js';
import { useSolanaWallet } from '@/components/WalletProvider';
import { downloadFile } from '@/lib/export';
import { buildFairbookMemoTx, createFairbookMemoCert } from '@/lib/memo';
import { buildAuditProofPackage } from '@/lib/merkle';
import type { LpCostBasisSummary, TreasuryApiResponse } from '@/lib/types';

interface AttestMemoButtonProps {
  report: TreasuryApiResponse;
  lpSummaries?: LpCostBasisSummary[];
}

export function AttestMemoButton({ report, lpSummaries = [] }: AttestMemoButtonProps) {
  const { connected, publicKey, signAndSendTransaction } = useSolanaWallet();
  const [submitting, setSubmitting] = useState(false);
  const [txSig, setTxSig] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleAttest() {
    if (!connected || !publicKey) {
      setErrorMsg(
        'Connect Phantom, Solflare, or Backpack in the header to sign a read-only spl-memo transaction.',
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setTxSig(null);

    try {
      const proofPkg = await buildAuditProofPackage(report, lpSummaries);
      const cert = createFairbookMemoCert({
        periodId: proofPkg.periodId,
        merkleRoot: proofPkg.merkleRoot,
        spotUsd: proofPkg.spotUsd,
        larvUsd: proofPkg.larvUsd,
        policyHash: proofPkg.policyHash,
      });

      const tx = buildFairbookMemoTx(publicKey, cert);
      const rpcUrl =
        process.env.NEXT_PUBLIC_SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
      const connection = new Connection(rpcUrl, 'confirmed');
      const sig = await signAndSendTransaction(tx, connection);

      downloadFile(
        JSON.stringify(proofPkg, null, 2),
        'fairbook-audit-proof.json',
        'application/json',
      );
      setTxSig(sig);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Memo attestation failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleAttest}
        disabled={submitting}
        title="Signs a read-only Solana spl-memo transaction (~0.000005 SOL fee). Zero token approvals or transfers."
        className="rounded-full bg-[#146fd6] px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#0f5bb5] disabled:opacity-50"
      >
        {submitting ? 'Attesting...' : 'Attest on Solana Mainnet'}
      </button>

      <Link
        href="/app/verifier"
        className="rounded-full border border-[#2a8ffa]/30 bg-[#f5f8ff] px-3.5 py-1.5 text-xs font-semibold text-[#0f68cc] dark:text-[#2a8ffa] transition-colors hover:bg-[#146fd6] hover:text-white dark:border-[#2a8ffa]/40 dark:bg-[#171717] text-[#0f68cc] dark:text-[#2a8ffa] dark:hover:bg-[#146fd6] dark:hover:text-white"
      >
        Preview in Verifier
      </Link>

      {txSig && (
        <div className="flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-50 px-3 py-1 text-xs text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200">
          <span>Confirmed:</span>
          <a
            href={`https://solscan.io/tx/${txSig}`}
            target="_blank"
            rel="noreferrer"
            className="font-mono text-[#0f68cc] dark:text-[#2a8ffa] hover:underline text-[#0f68cc] dark:text-[#2a8ffa]"
          >
            Solscan
          </a>
          <span>·</span>
          <Link
            href={`/app/verifier/${txSig}`}
            className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
          >
            Verify Proof
          </Link>
        </div>
      )}

      {errorMsg && <span className="text-xs text-amber-600 dark:text-amber-300">{errorMsg}</span>}
    </div>
  );
}
