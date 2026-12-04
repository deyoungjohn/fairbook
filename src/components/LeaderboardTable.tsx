'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PublicKey } from '@solana/web3.js';
import { getDaoIconPath } from '@/lib/icons';
import type { LeaderboardApiResponse } from '@/lib/types';

interface LeaderboardTableProps {
  initialData: LeaderboardApiResponse;
}

type SortKey = 'spotUsd' | 'larvUsd' | 'haircutPct' | 'realizableRatio' | 'anomalousFlags';

function fmtCompactUsd(n: number): string {
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}

function fmtMillions(n: number): string {
  return `$${(n / 1_000_000).toFixed(1)}M`;
}

export function LeaderboardTable({ initialData }: LeaderboardTableProps) {
  const router = useRouter();
  const [searchInput, setSearchInput] = useState('');
  const [searchError, setSearchError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'daos' | 'corporate'>('daos');
  const [sortKey, setSortKey] = useState<SortKey>('spotUsd');
  const [sortDesc, setSortDesc] = useState(true);
  const [copiedInsight, setCopiedInsight] = useState(false);

  const featuredSamples = useMemo(() => initialData.daos.slice(0, 3), [initialData.daos]);

  const sortedDaos = useMemo(() => {
    const copy = [...initialData.daos];
    copy.sort((a, b) => {
      const diff = a[sortKey] - b[sortKey];
      return sortDesc ? -diff : diff;
    });
    return copy;
  }, [initialData.daos, sortKey, sortDesc]);

  const agg = initialData.aggregates;
  const topHaircutDao = useMemo(() => {
    return [...initialData.daos].sort((a, b) => b.haircutPct - a.haircutPct)[0];
  }, [initialData.daos]);

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDesc((d) => !d);
    } else {
      setSortKey(key);
      setSortDesc(true);
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = searchInput.trim();
    if (!trimmed) {
      setSearchError('Enter a Solana treasury or Squads multisig public key.');
      return;
    }
    try {
      const pk = new PublicKey(trimmed);
      setSearchError(null);
      router.push(`/app/workstation/${pk.toBase58()}`);
    } catch {
      setSearchError('Invalid Solana base58 public key.');
    }
  }

  async function handleCopyInsightCard() {
    const haircutPctStr = (agg.aggregateHaircutPct * 100).toFixed(1);
    const topCallout = topHaircutDao
      ? ` Largest haircut: ${topHaircutDao.label} (-${(topHaircutDao.haircutPct * 100).toFixed(1)}%).`
      : '';
    const text = `Fairbook Solana DAO Treasury Report: Across ${agg.treasuryCount} public Solana treasuries, ${fmtMillions(agg.totalSpotUsd)} in headline Spot NAV shrinks to ${fmtMillions(agg.totalLarvUsd)} in Liquidity-Adjusted Realizable Value (${haircutPctStr}% haircut).${topCallout} Audited under ASC 820 + CoinGecko Analyst data.`;

    try {
      await navigator.clipboard.writeText(text);
      setCopiedInsight(true);
      setTimeout(() => setCopiedInsight(false), 2500);
    } catch {
      setCopiedInsight(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Wallet Search & Workspace Header */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-[#0a0a0a] sm:p-8">
        <div className="max-w-3xl">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Solana DAO{' '}
            <span className="font-serif italic font-normal text-[#2a8ffa]">
              Spot-vs.-LARV
            </span>{' '}
            Leaderboard
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Audit-grade FASB ASU 2023-08 / ASC 820 fair-value classification, Liquidity-Adjusted
            Realizable Value (LARV) haircuts, and Solana Memo NAV proofs.
          </p>
        </div>

        <form onSubmit={handleSearchSubmit} className="mt-5 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              if (searchError) setSearchError(null);
            }}
            placeholder="Paste any Solana treasury or Squads multisig address"
            aria-label="Solana treasury address"
            className="flex-1 rounded-full border border-slate-200 bg-[#f9f9f9] px-5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2a8ffa] focus:outline-none dark:border-neutral-800 dark:bg-black dark:text-slate-100 dark:placeholder:text-slate-500"
          />
          <button
            type="submit"
            className="rounded-full bg-[#2a8ffa] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1b7ef0]"
          >
            Audit Treasury
          </button>
        </form>
        {searchError && <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{searchError}</p>}

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 dark:text-slate-400">Sample DAOs:</span>
          {featuredSamples.map((dao) => {
            const icon = getDaoIconPath(dao.label);
            return (
              <Link
                key={dao.address}
                href={`/app/workstation/${dao.address}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#f5f8ff] px-3 py-1.5 font-medium text-slate-700 transition-colors hover:border-[#2a8ffa] hover:text-[#2a8ffa] dark:border-neutral-800 dark:bg-[#111111] dark:text-slate-200 dark:hover:border-[#2a8ffa] dark:hover:text-[#2a8ffa]"
              >
                {icon && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={icon} alt="" className="h-4 w-4 rounded-full object-contain" />
                )}
                <span>{dao.label}</span>
              </Link>
            );
          })}
          <Link
            href="/app/verifier"
            className="ml-auto rounded-full border border-[#2a8ffa]/30 bg-[#f5f8ff] px-3.5 py-1.5 font-semibold text-[#2a8ffa] transition-colors hover:bg-[#2a8ffa] hover:text-white dark:border-[#2a8ffa]/40 dark:bg-[#111111] text-[#2a8ffa] dark:hover:bg-[#2a8ffa] dark:hover:text-white"
          >
            1-Byte Tamper Verifier &rarr;
          </Link>
        </div>
      </section>

      {/* Headline Insight Banner */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-[#2a8ffa] to-[#1b7ef0] px-6 py-5 text-white shadow-md shadow-[#2a8ffa]/15">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white">
              {initialData.dataSource === 'sqlite_live'
                ? 'Live SQLite Cache'
                : 'Seeded Demo Snapshot'}
            </span>
            <span className="text-xs text-white/80">
              Updated {new Date(initialData.updatedAt).toISOString().slice(0, 16).replace('T', ' ')} UTC
            </span>
          </div>
          <p className="text-sm font-medium text-white sm:text-base">
            Across <strong>{agg.treasuryCount}</strong> public Solana treasuries,{' '}
            <strong className="tabular-nums">{fmtMillions(agg.totalSpotUsd)}</strong> in
            headline Spot NAV shrinks to{' '}
            <strong className="tabular-nums">{fmtMillions(agg.totalLarvUsd)}</strong> in
            Liquidity-Adjusted Realizable Value (
            <strong className="tabular-nums underline decoration-white/60 underline-offset-4">
              {(agg.aggregateHaircutPct * 100).toFixed(1)}% haircut
            </strong>
            ).
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyInsightCard}
          className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#2a8ffa] shadow-sm transition-colors hover:bg-slate-50"
        >
          {copiedInsight ? 'Copied Insight Card!' : 'Copy Insight Card'}
        </button>
      </section>

      {/* Tabs + Sort Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-slate-200 bg-white p-1 text-xs dark:border-neutral-800 dark:bg-[#0a0a0a]">
          <button
            type="button"
            onClick={() => setActiveTab('daos')}
            className={`rounded-full px-4 py-1.5 font-semibold transition-colors ${
              activeTab === 'daos'
                ? 'bg-[#2a8ffa] text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Solana DAO Treasuries ({initialData.daos.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('corporate')}
            className={`rounded-full px-4 py-1.5 font-semibold transition-colors ${
              activeTab === 'corporate'
                ? 'bg-[#2a8ffa] text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Corporate Public Treasuries (CoinGecko)
          </button>
        </div>

        {activeTab === 'daos' && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-500 dark:text-slate-400">Sort by:</span>
            {(
              [
                ['spotUsd', 'Spot NAV'],
                ['larvUsd', 'LARV'],
                ['haircutPct', 'Haircut %'],
                ['realizableRatio', 'Realizable Ratio'],
                ['anomalousFlags', 'Anomalous'],
              ] as Array<[SortKey, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => handleSort(key)}
                className={`rounded-full px-3 py-1 font-medium transition-colors ${
                  sortKey === key
                    ? 'bg-[#f5f8ff] text-[#2a8ffa] ring-1 ring-[#2a8ffa]/25 dark:bg-[#111111] text-[#2a8ffa] dark:ring-[#2a8ffa]/40'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200/80 hover:text-slate-900 dark:bg-[#0a0a0a] dark:text-slate-400 dark:ring-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {label} {sortKey === key ? (sortDesc ? '↓' : '↑') : ''}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tab 1: Solana DAO Treasuries Table */}
      {activeTab === 'daos' ? (
        <div className="overflow-x-auto rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-[#0a0a0a]">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 dark:border-neutral-800 dark:text-slate-400">
                <th className="pb-3 pr-4 font-semibold">Treasury</th>
                <th className="pb-3 pr-4 text-right font-semibold">Spot NAV</th>
                <th className="pb-3 pr-4 text-right font-semibold">Realizable LARV</th>
                <th className="pb-3 pr-4 text-right font-semibold">Haircut</th>
                <th className="pb-3 pr-4 font-semibold">Realizable Ratio</th>
                <th className="pb-3 pr-4 font-semibold">ASC 820 L1 / L2 / L3</th>
                <th className="pb-3 pr-4 text-center font-semibold">Anomalous</th>
                <th className="pb-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-neutral-800/70">
              {sortedDaos.map((dao) => {
                const ratioPct = dao.realizableRatio * 100;
                const ratioBarColor =
                  ratioPct >= 90
                    ? 'bg-emerald-500'
                    : ratioPct >= 75
                      ? 'bg-amber-500'
                      : 'bg-rose-500';

                return (
                  <tr
                    key={dao.address}
                    className="transition-colors hover:bg-[#f5f8ff]/60 dark:hover:bg-slate-900/50"
                  >
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-2.5">
                        {getDaoIconPath(dao.label) && (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={getDaoIconPath(dao.label)!}
                            alt={dao.label}
                            className="h-6 w-6 shrink-0 rounded-full object-contain"
                          />
                        )}
                        <div className="font-semibold text-slate-900 dark:text-white">{dao.label}</div>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs">
                        <span className="rounded-full bg-[#f5f8ff] px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-[#111111] dark:text-slate-300">
                          {dao.category}
                        </span>
                        <code className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                          {dao.address.slice(0, 6)}...{dao.address.slice(-4)}
                        </code>
                      </div>
                    </td>
                    <td className="py-3.5 pr-4 text-right text-xs tabular-nums text-slate-700 dark:text-slate-200">
                      {fmtCompactUsd(dao.spotUsd)}
                    </td>
                    <td className="py-3.5 pr-4 text-right text-xs font-semibold tabular-nums text-[#2a8ffa]">
                      {fmtCompactUsd(dao.larvUsd)}
                    </td>
                    <td className="py-3.5 pr-4 text-right text-xs tabular-nums text-rose-600 dark:text-rose-400">
                      -{(dao.haircutPct * 100).toFixed(1)}%
                    </td>
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                          <div
                            style={{ width: `${Math.min(100, Math.max(0, ratioPct))}%` }}
                            className={`h-full ${ratioBarColor}`}
                          />
                        </div>
                        <span className="text-xs tabular-nums text-slate-700 dark:text-slate-200">
                          {ratioPct.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 pr-4">
                      <div
                        className="flex h-2.5 w-28 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
                        title={`L1 ${dao.level1Pct.toFixed(0)}% / L2 ${dao.level2Pct.toFixed(0)}% / L3 ${dao.level3Pct.toFixed(0)}%`}
                      >
                        <div style={{ width: `${dao.level1Pct}%` }} className="bg-emerald-500" />
                        <div style={{ width: `${dao.level2Pct}%` }} className="bg-amber-500" />
                        <div style={{ width: `${dao.level3Pct}%` }} className="bg-rose-500" />
                      </div>
                      <div className="mt-1 text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
                        {dao.level1Pct.toFixed(0)} / {dao.level2Pct.toFixed(0)} /{' '}
                        {dao.level3Pct.toFixed(0)}
                      </div>
                    </td>
                    <td className="py-3.5 pr-4 text-center">
                      {dao.anomalousFlags > 0 ? (
                        <span className="inline-flex rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30">
                          {dao.anomalousFlags} flag{dao.anomalousFlags > 1 ? 's' : ''}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400 dark:text-slate-500">0</span>
                      )}
                    </td>
                    <td className="py-3.5 text-right">
                      <Link
                        href={`/app/workstation/${dao.address}`}
                        className="inline-flex rounded-full border border-slate-200 bg-[#f9f9f9] px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#2a8ffa] hover:bg-[#2a8ffa] hover:text-white dark:border-neutral-800 dark:bg-[#111111] dark:text-slate-200 dark:hover:border-[#2a8ffa] dark:hover:bg-[#2a8ffa]"
                      >
                        Open Audit
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* Tab 2: Corporate Public Treasuries Benchmark */
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-[#0a0a0a]">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Solana DAO Aggregate Realizable Ratio
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-[#2a8ffa]">
                {(agg.aggregateRealizableRatio * 100).toFixed(2)}%
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Long-tail governance tokens, thin DEX depth, and off-hours RWA spreads drive an
                average {(agg.aggregateHaircutPct * 100).toFixed(1)}% liquidity haircut vs. Spot NAV.
              </p>
            </div>
            <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-[#0a0a0a]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  CoinGecko Public Treasuries Benchmark
                </span>
                <span className="rounded-full bg-[#f5f8ff] px-2.5 py-0.5 text-[10px] font-semibold text-[#2a8ffa] dark:bg-[#111111] text-[#2a8ffa]">
                  {initialData.corporateSource === 'coingecko_live'
                    ? 'CoinGecko Live'
                    : 'Seeded Benchmark'}
                </span>
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {initialData.corporateBenchmarks.length} Public Companies
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Corporate SOL &amp; BTC treasuries hold Level 1 exchange-listed assets under FASB
                ASU 2023-08 without long-tail DEX slippage haircuts.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-[#0a0a0a]">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 dark:border-neutral-800 dark:text-slate-400">
                  <th className="pb-3 pr-4 font-semibold">Company</th>
                  <th className="pb-3 pr-4 font-semibold">Ticker</th>
                  <th className="pb-3 pr-4 font-semibold">Country</th>
                  <th className="pb-3 pr-4 font-semibold">Asset</th>
                  <th className="pb-3 pr-4 text-right font-semibold">Total Holdings</th>
                  <th className="pb-3 pr-4 text-right font-semibold">Current Value (USD)</th>
                  <th className="pb-3 text-right font-semibold">% Supply</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-neutral-800/70">
                {initialData.corporateBenchmarks.map((corp) => (
                  <tr
                    key={`${corp.coinId}-${corp.symbol}-${corp.name}`}
                    className="transition-colors hover:bg-[#f5f8ff]/60 dark:hover:bg-slate-900/50"
                  >
                    <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-white">
                      {corp.name}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300">
                      {corp.symbol}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-500 dark:text-slate-400">
                      {corp.country}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium uppercase ${
                          corp.coinId === 'solana'
                            ? 'bg-[#f5f8ff] text-[#2a8ffa] dark:bg-[#111111] text-[#2a8ffa]'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                        }`}
                      >
                        {corp.coinId}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-right text-xs tabular-nums text-slate-700 dark:text-slate-200">
                      {corp.totalHoldings.toLocaleString('en-US')}
                    </td>
                    <td className="py-3 pr-4 text-right text-xs font-semibold tabular-nums text-[#2a8ffa]">
                      {fmtCompactUsd(corp.totalCurrentValueUsd)}
                    </td>
                    <td className="py-3 text-right text-xs tabular-nums text-slate-600 dark:text-slate-300">
                      {corp.percentageOfTotalSupply.toFixed(3)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
