'use client';

import { useEffect, useState } from 'react';
import { VerifierSkeleton } from '@/components/PageSkeletons';
import { buildDemoAuditProofAndCert } from '@/lib/demo-proof';
import {
  verifySaltedMerkleProof,
  type FairbookAuditProofPackage,
  type MerkleVerificationResult,
} from '@/lib/merkle';
import type { FairbookMemoCert } from '@/lib/types';

interface VerifyApiResponse {
  txSig: string;
  isDemo: boolean;
  confirmed: boolean;
  signerPubkey: string;
  blockTime: number | null;
  slot: number | null;
  cert: FairbookMemoCert;
  solscanUrl: string | null;
}

interface AuditVerifierProps {
  txSig: string;
}

function fmtUsd(n: number): string {
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function AuditVerifier({ txSig }: AuditVerifierProps) {
  const [onchain, setOnchain] = useState<VerifyApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  const [cleanProof, setCleanProof] = useState<FairbookAuditProofPackage | null>(null);
  const [activeProof, setActiveProof] = useState<FairbookAuditProofPackage | null>(null);
  const [tampered, setTampered] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [verification, setVerification] = useState<MerkleVerificationResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setApiError(null);
      try {
        const res = await fetch(`/api/verify/${encodeURIComponent(txSig)}`);
        const data = await res.json();
        if (!res.ok) {
          if (!cancelled) {
            setApiError(data.error ?? `Verification lookup failed (${res.status}).`);
            setLoading(false);
          }
          return;
        }
        if (!cancelled) {
          setOnchain(data as VerifyApiResponse);
          if (txSig === 'demo') {
            const { proof } = await buildDemoAuditProofAndCert();
            if (!cancelled) {
              setCleanProof(proof);
              setActiveProof(proof);
              setTampered(false);
            }
          }
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setApiError('Failed to fetch onchain attestation.');
          setLoading(false);
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [txSig]);

  useEffect(() => {
    let cancelled = false;
    async function recompute() {
      if (!onchain || !activeProof) {
        setVerification(null);
        return;
      }
      const res = await verifySaltedMerkleProof(
        activeProof.leaves.map((l) => ({ nonce: l.nonce, data: l.data })),
        onchain.cert.merkle_root,
      );
      if (!cancelled) {
        setVerification(res);
      }
    }
    recompute();
    return () => {
      cancelled = true;
    };
  }, [onchain, activeProof]);

  function handleProofFileText(rawText: string) {
    setParseError(null);
    try {
      const parsed = JSON.parse(rawText) as FairbookAuditProofPackage;
      if (!Array.isArray(parsed.leaves) || typeof parsed.merkleRoot !== 'string') {
        setParseError('Invalid file: expected Fairbook salted proof JSON with leaves and merkleRoot.');
        return;
      }
      setCleanProof(parsed);
      setActiveProof(parsed);
      setTampered(false);
    } catch {
      setParseError('Could not parse uploaded file as JSON.');
    }
  }

  function handleFileInput(file: File | undefined) {
    if (!file) return;
    file.text().then(handleProofFileText).catch(() => setParseError('Failed to read file.'));
  }

  function handleSimulateTamper() {
    if (!cleanProof || cleanProof.leaves.length === 0) return;
    const cloned = structuredClone(cleanProof);
    const firstLeaf = cloned.leaves[0];
    if (firstLeaf && typeof firstLeaf.data === 'object' && firstLeaf.data !== null) {
      const rec = firstLeaf.data as Record<string, unknown>;
      const currentSpot = typeof rec.spotUsd === 'number' ? rec.spotUsd : 0;
      rec.spotUsd = Math.round((currentSpot + 0.01) * 100) / 100;
    }
    setActiveProof(cloned);
    setTampered(true);
  }

  function handleResetCleanProof() {
    if (!cleanProof) return;
    setActiveProof(cleanProof);
    setTampered(false);
  }

  const pageHeading = (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
        Audit Proof Verifier
      </h1>
      <p className="mt-1 text-sm text-slate-600 dark:text-neutral-300">
        Verify salted Merkle audit packages in your browser against onchain Solana Memo attestations.
      </p>
    </div>
  );

  if (loading) {
    return (
      <div className="space-y-6">
        {pageHeading}
        <VerifierSkeleton />
      </div>
    );
  }

  if (apiError || !onchain) {
    return (
      <div className="space-y-6">
        {pageHeading}
        <div className="rounded-xl border border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-6 text-sm text-rose-800 dark:text-rose-200">
          {apiError ?? 'Attestation not found.'}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {pageHeading}
      {onchain.isDemo && (
        <div className="rounded-xl border border-[#2a8ffa]/25 dark:border-[#2a8ffa]/30 bg-[#f5f8ff] dark:bg-[#2a8ffa]/10 px-4 py-3 text-xs text-[#0f68cc] dark:text-neutral-100">
          <strong>Demo Verification Mode:</strong> Loaded deterministic offline Solana Memo
          certificate and matching salted <code>fairbook-audit-proof.json</code>. Try clicking{' '}
          <strong>Simulate 1-Byte Tamper</strong> below.
        </div>
      )}

      {/* Verification Status Banner */}
      {verification && (
        <div
          className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5 ${
            verification.verified
              ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10'
              : 'border-rose-500/50 bg-rose-50 dark:bg-rose-500/15'
          }`}
        >
          <div>
            <div
              className={`text-lg font-bold ${
                verification.verified ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'
              }`}
            >
              {verification.verified
                ? 'VERIFIED (Merkle Root Match)'
                : 'TAMPER DETECTED (Merkle Root Mismatch)'}
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-neutral-200">
              {verification.verified
                ? `All ${verification.leafCount} salted leaves recomputed via browser Web Crypto SHA-256 match the onchain Solana Memo root.`
                : 'A single $0.01 mutation changed the salted leaf digest and invalidated the onchain Merkle root.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {!tampered ? (
              <button
                type="button"
                onClick={handleSimulateTamper}
                className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Simulate 1-Byte Tamper (+$0.01)
              </button>
            ) : (
              <button
                type="button"
                onClick={handleResetCleanProof}
                className="rounded-lg bg-[#146fd6] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0f5bb5]"
              >
                Reset Clean Proof
              </button>
            )}
          </div>
        </div>
      )}

      {/* Onchain Certificate Card */}
      <div className="rounded-xl border border-slate-200/80 dark:border-[#333333] bg-white shadow-sm dark:bg-[#1f1f1f] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-[#333333] pb-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Onchain Solana Memo Certificate</h2>
          {onchain.solscanUrl ? (
            <a
              href={onchain.solscanUrl}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-medium text-[#0f68cc] dark:text-[#2a8ffa] hover:underline"
            >
              View on Solscan &rarr;
            </a>
          ) : (
            <span className="rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] text-slate-600 dark:text-neutral-200">
              DEMO TX
            </span>
          )}
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="uppercase tracking-wider text-slate-500 dark:text-neutral-300">Signer Pubkey</dt>
            <dd className="mt-1 break-all font-mono text-slate-900 dark:text-slate-100">{onchain.signerPubkey}</dd>
          </div>
          <div>
            <dt className="uppercase tracking-wider text-slate-500 dark:text-neutral-300">Block Time (UTC)</dt>
            <dd className="mt-1 text-slate-900 dark:text-slate-100">
              {onchain.blockTime
                ? new Date(onchain.blockTime * 1000).toISOString()
                : 'Pending'}
            </dd>
          </div>
          <div>
            <dt className="uppercase tracking-wider text-slate-500 dark:text-neutral-300">Period ID</dt>
            <dd className="mt-1 text-slate-900 dark:text-slate-100">{onchain.cert.period_id}</dd>
          </div>
          <div>
            <dt className="uppercase tracking-wider text-slate-500 dark:text-neutral-300">Onchain Spot / LARV</dt>
            <dd className="mt-1 font-semibold text-emerald-700 dark:text-emerald-300">
              {fmtUsd(onchain.cert.spot_usd)} &rarr; {fmtUsd(onchain.cert.larv_usd)}
            </dd>
          </div>
          <div>
            <dt className="uppercase tracking-wider text-slate-500 dark:text-neutral-300">Policy Hash</dt>
            <dd className="mt-1 font-mono text-emerald-700 dark:text-emerald-300">{onchain.cert.policy_hash}</dd>
          </div>
          <div>
            <dt className="uppercase tracking-wider text-slate-500 dark:text-neutral-300">Onchain Merkle Root</dt>
            <dd className="mt-1 break-all font-mono text-[#0f68cc] dark:text-[#2a8ffa]">{onchain.cert.merkle_root}</dd>
          </div>
        </dl>

        {verification && (
          <div className="mt-4 rounded-lg border border-slate-200/80 dark:border-[#333333] bg-[#f5f8ff] dark:bg-slate-950/70 p-3 font-mono text-xs">
            <div className="text-slate-500 dark:text-neutral-300">Recomputed Browser Web Crypto Root:</div>
            <div
              className={`mt-1 break-all ${
                verification.verified ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-400'
              }`}
            >
              {verification.recomputedRoot}
            </div>
          </div>
        )}
      </div>

      {/* Drag & Drop Proof Uploader */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          handleFileInput(e.dataTransfer.files?.[0]);
        }}
        className={`rounded-xl border-2 border-dashed p-6 text-center transition ${
          dragActive
            ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-500/10'
            : 'border-slate-200 dark:border-[#333333] bg-white shadow-sm dark:bg-[#1f1f1f]/70'
        }`}
      >
        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
          Drop <code>fairbook-audit-proof.json</code> here to verify offline in your browser
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-neutral-300">
          Zero server upload required — all SHA-256 salted Merkle computations run locally via Web
          Crypto.
        </p>
        <label className="mt-3 inline-block cursor-pointer rounded-lg border border-slate-200 dark:border-[#333333] bg-[#f5f8ff] dark:bg-[#171717] px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-slate-500">
          Select Proof JSON File
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => handleFileInput(e.target.files?.[0])}
            className="hidden"
          />
        </label>
        {parseError && <p className="mt-2 text-xs text-rose-400">{parseError}</p>}
      </div>
    </div>
  );
}
