'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PublicKey } from '@solana/web3.js';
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
      router.push(`/treasury/${pk.toBase58()}`);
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
      {/* Hero Wallet Search Strip */}
      <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-[#0f172a] via-[#0f1522] to-[#0b0f17] p-6 sm:p-8">
        <div className="max-w-3xl">
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Solana DAO Spot-vs.-LARV Treasury Leaderboard
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            Audit-grade FASB ASU 2023-08 / ASC 820 fair-value classification, Alameda-proof
            Liquidity-Adjusted Realizable Value (LARV) haircuts, and Solana Memo NAV proofs.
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
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950/90 px-4 py-2.5 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500"
          >
            Audit Treasury
          </button>
        </form>
        {searchError && <p className="mt-2 text-xs text-rose-400">{searchError}</p>}

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400">Sample DAOs:</span>
          {featuredSamples.map((dao) => (
            <Link
              key={dao.address}
              href={`/treasury/${dao.address}`}
              className="rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5 font-medium text-slate-200 hover:border-emerald-500/50 hover:text-emerald-300"
            >
              {dao.label}
            </Link>
          ))}
          <Link
            href="/verify/demo"
            className="ml-auto rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 font-medium text-sky-300 hover:bg-sky-500/20"
          >
            1-Byte Tamper Verifier (Demo) &rarr;
          </Link>
        </div>
      </section>

      {/* Headline Insight Banner */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
              {initialData.dataSource === 'sqlite_live'
                ? 'Live SQLite Cache'
                : 'Seeded Demo Snapshot'}
            </span>
            <span className="text-xs text-slate-400">
              Updated {new Date(initialData.updatedAt).toISOString().slice(0, 16).replace('T', ' ')} UTC
            </span>
          </div>
          <p className="text-sm font-medium text-slate-100 sm:text-base">
            Across <strong>{agg.treasuryCount}</strong> public Solana treasuries,{' '}
            <strong className="font-mono text-white">{fmtMillions(agg.totalSpotUsd)}</strong> in
            headline Spot NAV shrinks to{' '}
            <strong className="font-mono text-emerald-300">{fmtMillions(agg.totalLarvUsd)}</strong>{' '}
            in Liquidity-Adjusted Realizable Value (
            <strong className="font-mono text-rose-300">
              {(agg.aggregateHaircutPct * 100).toFixed(1)}% haircut
            </strong>
            ).
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyInsightCard}
          className="rounded-lg border border-emerald-400/40 bg-slate-950/80 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-slate-900"
        >
          {copiedInsight ? 'Copied Insight Card!' : 'Copy Insight Card'}
        </button>
      </section>

      {/* Tabs + Sort Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-800 bg-[#0f1522] p-1 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('daos')}
            className={`rounded-lg px-4 py-2 font-semibold transition ${
              activeTab === 'daos'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Solana DAO Treasuries ({initialData.daos.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('corporate')}
            className={`rounded-lg px-4 py-2 font-semibold transition ${
              activeTab === 'corporate'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Corporate Public Treasuries Benchmark (CoinGecko)
          </button>
        </div>

        {activeTab === 'daos' && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-400">Sort by:</span>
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
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  sortKey === key
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-slate-900 text-slate-400 hover:text-slate-200'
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
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0f1522] p-5">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                <th className="pb-3 pr-4">Treasury</th>
                <th className="pb-3 pr-4 text-right">Spot NAV</th>
                <th className="pb-3 pr-4 text-right">Realizable LARV</th>
                <th className="pb-3 pr-4 text-right">Haircut</th>
                <th className="pb-3 pr-4">Realizable Ratio</th>
                <th className="pb-3 pr-4">ASC 820 L1 / L2 / L3</th>
                <th className="pb-3 pr-4 text-center">Anomalous</th>
                <th className="pb-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {sortedDaos.map((dao) => {
                const ratioPct = dao.realizableRatio * 100;
                const ratioBarColor =
                  ratioPct >= 90
                    ? 'bg-emerald-500'
                    : ratioPct >= 75
                      ? 'bg-amber-500'
                      : 'bg-rose-500';

                return (
                  <tr key={dao.address} className="hover:bg-slate-900/40">
                    <td className="py-3.5 pr-4">
                      <div className="font-semibold text-white">{dao.label}</div>
                      <div className="mt-1 flex items-center gap-2 text-xs">
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                          {dao.category}
                        </span>
                        <code className="font-mono text-[11px] text-slate-400">
                          {dao.address.slice(0, 6)}...{dao.address.slice(-4)}
                        </code>
                      </div>
                    </td>
                    <td className="py-3.5 pr-4 text-right font-mono text-xs tabular-nums text-slate-200">
                      {fmtCompactUsd(dao.spotUsd)}
                    </td>
                    <td className="py-3.5 pr-4 text-right font-mono text-xs font-semibold tabular-nums text-emerald-400">
                      {fmtCompactUsd(dao.larvUsd)}
                    </td>
                    <td className="py-3.5 pr-4 text-right font-mono text-xs tabular-nums text-rose-300">
                      -{(dao.haircutPct * 100).toFixed(1)}%
                    </td>
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-800">
                          <div
                            style={{ width: `${Math.min(100, Math.max(0, ratioPct))}%` }}
                            className={`h-full ${ratioBarColor}`}
                          />
                        </div>
                        <span className="font-mono text-xs tabular-nums text-slate-200">
                          {ratioPct.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 pr-4">
                      <div
                        className="flex h-2.5 w-28 overflow-hidden rounded-full bg-slate-800"
                        title={`L1 ${dao.level1Pct.toFixed(0)}% / L2 ${dao.level2Pct.toFixed(0)}% / L3 ${dao.level3Pct.toFixed(0)}%`}
                      >
                        <div style={{ width: `${dao.level1Pct}%` }} className="bg-emerald-500" />
                        <div style={{ width: `${dao.level2Pct}%` }} className="bg-amber-500" />
                        <div style={{ width: `${dao.level3Pct}%` }} className="bg-rose-500" />
                      </div>
                      <div className="mt-1 font-mono text-[10px] tabular-nums text-slate-400">
                        {dao.level1Pct.toFixed(0)} / {dao.level2Pct.toFixed(0)} /{' '}
                        {dao.level3Pct.toFixed(0)}
                      </div>
                    </td>
                    <td className="py-3.5 pr-4 text-center">
                      {dao.anomalousFlags > 0 ? (
                        <span className="inline-flex rounded-full bg-rose-500/15 px-2 py-0.5 text-xs font-medium text-rose-300 ring-1 ring-rose-500/30">
                          {dao.anomalousFlags} flag{dao.anomalousFlags > 1 ? 's' : ''}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500">0</span>
                      )}
                    </td>
                    <td className="py-3.5 text-right">
                      <Link
                        href={`/treasury/${dao.address}`}
                        className="inline-flex rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-500/50 hover:text-emerald-300"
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
            <div className="rounded-xl border border-slate-800 bg-[#0f1522] p-5">
              <div className="text-xs uppercase tracking-wider text-slate-400">
                Solana DAO Aggregate Realizable Ratio
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-emerald-400">
                {(agg.aggregateRealizableRatio * 100).toFixed(2)}%
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Long-tail governance tokens, thin DEX depth, and off-hours RWA spreads drive an
                average {(agg.aggregateHaircutPct * 100).toFixed(1)}% liquidity haircut vs. Spot NAV.
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0f1522] p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider text-slate-400">
                  CoinGecko Public Treasuries Benchmark
                </span>
                <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                  {initialData.corporateSource === 'coingecko_live'
                    ? 'CoinGecko Live'
                    : 'Seeded Benchmark'}
                </span>
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-sky-300">
                {initialData.corporateBenchmarks.length} Public Companies
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Corporate SOL &amp; BTC treasuries hold Level 1 exchange-listed assets under FASB
                ASU 2023-08 without long-tail DEX slippage haircuts.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0f1522] p-5">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                  <th className="pb-3 pr-4">Company</th>
                  <th className="pb-3 pr-4">Ticker</th>
                  <th className="pb-3 pr-4">Country</th>
                  <th className="pb-3 pr-4">Asset</th>
                  <th className="pb-3 pr-4 text-right">Total Holdings</th>
                  <th className="pb-3 pr-4 text-right">Current Value (USD)</th>
                  <th className="pb-3 text-right">% Supply</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {initialData.corporateBenchmarks.map((corp) => (
                  <tr key={`${corp.coinId}-${corp.symbol}-${corp.name}`} className="hover:bg-slate-900/40">
                    <td className="py-3 pr-4 font-semibold text-white">{corp.name}</td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-300">{corp.symbol}</td>
                    <td className="py-3 pr-4 text-xs text-slate-400">{corp.country}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium uppercase ${
                          corp.coinId === 'solana'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {corp.coinId}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-slate-200">
                      {corp.totalHoldings.toLocaleString('en-US')}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs font-semibold tabular-nums text-sky-300">
                      {fmtCompactUsd(corp.totalCurrentValueUsd)}
                    </td>
                    <td className="py-3 text-right font-mono text-xs tabular-nums text-slate-300">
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
