'use client';

import { Fragment, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PublicKey } from '@solana/web3.js';
import { GlassButton } from '@/components/liquid-glass/glass-button';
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

  // Smooth expandable row state for both DAO and Corporate tables
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const [everOpened, setEverOpened] = useState<ReadonlySet<string>>(() => new Set());

  function toggleRow(id: string) {
    if (open.has(id)) {
      setOpen((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      return;
    }
    if (!everOpened.has(id)) {
      setEverOpened((prev) => new Set(prev).add(id));
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setOpen((prev) => new Set(prev).add(id));
        });
      });
    } else {
      setOpen((prev) => new Set(prev).add(id));
    }
  }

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
    <div className="space-y-5">
      {/* 4 B2B SaaS Executive KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#2e2e2e] dark:bg-[#1f1f1f]">
          <p className="text-xs font-medium text-slate-600 dark:text-neutral-300">
            Tracked Treasuries
          </p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {agg.treasuryCount} DAOs
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-neutral-400">
            {initialData.dataSource === 'sqlite_live' ? 'Live SQLite cache' : 'Seeded snapshot'} ·{' '}
            {new Date(initialData.updatedAt).toISOString().slice(0, 10)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#2e2e2e] dark:bg-[#1f1f1f]">
          <p className="text-xs font-medium text-slate-600 dark:text-neutral-300">
            Headline Sticker Value
          </p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {fmtMillions(agg.totalSpotUsd)}
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-neutral-400">
            Unadjusted spot price × balance
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#2e2e2e] dark:bg-[#1f1f1f]">
          <p className="text-xs font-medium text-slate-600 dark:text-neutral-300">
            Realizable Cash Value (LARV)
          </p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-[#0f68cc] dark:text-[#2a8ffa]">
            {fmtMillions(agg.totalLarvUsd)}
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-neutral-400">
            After DEX slippage &amp; lock discounts
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#2e2e2e] dark:bg-[#1f1f1f]">
          <p className="text-xs font-medium text-slate-600 dark:text-neutral-300">
            Average Liquidity Haircut
          </p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-rose-700 dark:text-rose-400">
            -{(agg.aggregateHaircutPct * 100).toFixed(1)}%
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-neutral-400">
            {(agg.aggregateRealizableRatio * 100).toFixed(1)}% spendable today
          </p>
        </div>
      </section>

      {/* Audit Any Solana Treasury Search Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#2e2e2e] dark:bg-[#1f1f1f]">
        <form onSubmit={handleSearchSubmit} className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              if (searchError) setSearchError(null);
            }}
            placeholder="Paste any Solana DAO treasury or Squads multisig address..."
            aria-label="Solana treasury address"
            className="flex-1 rounded-xl border border-slate-500 bg-[#f9f9f9] px-4 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-600 focus:border-[#146fd6] focus:outline-none dark:border-[#6b7280] dark:bg-[#171717] dark:text-white dark:placeholder:text-neutral-400"
          />
          <GlassButton
            type="submit"
            material="tinted"
            size="md"
            tempo="quick"
            className="bg-[#146fd6] text-white"
          >
            Run Audit
          </GlassButton>
        </form>
        {searchError && (
          <p className="mt-2 text-xs font-medium text-rose-700 dark:text-rose-400">{searchError}</p>
        )}

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-slate-600 dark:text-neutral-300">
              Inspect a real public DAO:
            </span>
            {featuredSamples.map((dao) => {
              const icon = getDaoIconPath(dao.label);
              return (
                <Link
                  key={dao.address}
                  href={`/app/workstation/${dao.address}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-[#f5f8ff] px-3 py-1.5 font-medium text-slate-800 transition-colors hover:border-[#146fd6] hover:text-[#0f68cc] dark:border-[#3a3a3a] dark:bg-[#171717] dark:text-neutral-100 dark:hover:border-[#2a8ffa] dark:hover:text-[#2a8ffa]"
                >
                  {icon && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={icon} alt="" className="h-4 w-4 rounded-full object-contain" />
                  )}
                  <span>{dao.label}</span>
                </Link>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <GlassButton
              type="button"
              size="sm"
              tempo="quick"
              onClick={handleCopyInsightCard}
              className="text-slate-800 dark:text-white"
            >
              {copiedInsight ? 'Copied Summary!' : 'Copy Summary'}
            </GlassButton>
            <GlassButton
              asChild
              material="tinted"
              size="sm"
              tempo="quick"
              className="bg-[#146fd6] text-white"
            >
              <Link href="/app/verifier">Audit Verifier</Link>
            </GlassButton>
          </div>
        </div>
      </section>

      {/* Tabs + Sort Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-300 bg-white p-1 text-xs dark:border-[#333333] dark:bg-[#1f1f1f]">
          <button
            type="button"
            onClick={() => setActiveTab('daos')}
            className={`rounded-lg px-4 py-1.5 font-semibold transition-colors ${
              activeTab === 'daos'
                ? 'bg-[#146fd6] text-white'
                : 'text-slate-700 hover:text-slate-900 dark:text-neutral-300 dark:hover:text-white'
            }`}
          >
            Solana DAO Treasuries ({initialData.daos.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('corporate')}
            className={`rounded-lg px-4 py-1.5 font-semibold transition-colors ${
              activeTab === 'corporate'
                ? 'bg-[#146fd6] text-white'
                : 'text-slate-700 hover:text-slate-900 dark:text-neutral-300 dark:hover:text-white'
            }`}
          >
            Public Company Benchmark
          </button>
        </div>

        {activeTab === 'daos' && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-600 dark:text-neutral-300">Sort by:</span>
            {(
              [
                ['spotUsd', 'Sticker'],
                ['larvUsd', 'LARV'],
                ['haircutPct', 'Haircut'],
                ['realizableRatio', 'Spendable'],
                ['anomalousFlags', 'Flags'],
              ] as Array<[SortKey, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => handleSort(key)}
                className={`rounded-lg px-3 py-1.5 font-medium transition-colors ${
                  sortKey === key
                    ? 'bg-[#146fd6] text-white'
                    : 'border border-slate-300 bg-white text-slate-700 hover:border-slate-500 dark:border-[#383838] dark:bg-[#1f1f1f] dark:text-neutral-200 dark:hover:border-[#6b7280]'
                }`}
              >
                {label} {sortKey === key ? (sortDesc ? '↓' : '↑') : ''}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tab 1: Solana DAO Treasuries — 5 Single-Name Centered Columns + Smooth Expandable Rows */}
      {activeTab === 'daos' ? (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-[#2e2e2e] dark:bg-[#1f1f1f]">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600 dark:border-[#333333] dark:text-neutral-300">
                <th className="w-12 py-4 pl-6 pr-2 font-semibold" aria-label="Expand details" />
                <th className="px-4 py-4 font-semibold">Treasury</th>
                <th className="px-4 py-4 text-center font-semibold">Sticker</th>
                <th className="px-4 py-4 text-center font-semibold">LARV</th>
                <th className="px-4 py-4 text-center font-semibold">Haircut</th>
                <th className="py-4 pl-4 pr-6 text-center font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {sortedDaos.map((dao) => {
                const isOpen = open.has(dao.address);
                const isMounted = everOpened.has(dao.address);
                const ratioPct = dao.realizableRatio * 100;
                const ratioBarColor =
                  ratioPct >= 90
                    ? 'bg-emerald-500'
                    : ratioPct >= 75
                      ? 'bg-amber-500'
                      : 'bg-rose-500';
                const iconPath = getDaoIconPath(dao.label);

                return (
                  <Fragment key={dao.address}>
                    <tr
                      onClick={(e) => {
                        if (
                          (e.target as HTMLElement).closest(
                            'a,button,input,select,textarea,[role=button]',
                          )
                        ) {
                          return;
                        }
                        toggleRow(dao.address);
                      }}
                      className={`cursor-pointer transition-colors hover:bg-[#f5f8ff]/80 dark:hover:bg-[#262626] ${
                        isOpen
                          ? 'bg-[#f5f8ff]/50 dark:bg-[#242424]'
                          : 'border-b border-slate-200/80 dark:border-[#2e2e2e]'
                      }`}
                    >
                      <td className="py-4 pl-6 pr-2">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-label={isOpen ? `Collapse ${dao.label}` : `Expand ${dao.label}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleRow(dao.address);
                          }}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a8ffa] dark:text-neutral-300 dark:hover:bg-white/10 dark:hover:text-white"
                        >
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className={`transition-transform duration-200 ease-[var(--ease)] motion-reduce:transition-none ${
                              isOpen ? 'rotate-90 text-[#0f68cc] dark:text-[#2a8ffa]' : ''
                            }`}
                            aria-hidden="true"
                          >
                            <path d="m9 18 6-6-6-6" />
                          </svg>
                        </button>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          {iconPath && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={iconPath}
                              alt={dao.label}
                              className="h-7 w-7 shrink-0 rounded-full object-contain"
                            />
                          )}
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {dao.label}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-600 dark:text-neutral-300">
                              {dao.category}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4 text-center text-sm tabular-nums text-slate-800 dark:text-neutral-200">
                        {fmtCompactUsd(dao.spotUsd)}
                      </td>

                      <td className="px-4 py-4 text-center text-sm font-semibold tabular-nums text-[#0f68cc] dark:text-[#2a8ffa]">
                        {fmtCompactUsd(dao.larvUsd)}
                      </td>

                      <td className="px-4 py-4 text-center text-sm font-medium tabular-nums text-rose-700 dark:text-rose-400">
                        -{(dao.haircutPct * 100).toFixed(1)}%
                      </td>

                      <td className="py-4 pl-4 pr-6 text-center">
                        <GlassButton
                          asChild
                          size="sm"
                          tempo="quick"
                          className="text-slate-800 dark:text-white"
                        >
                          <Link href={`/app/workstation/${dao.address}`}>Open Audit</Link>
                        </GlassButton>
                      </td>
                    </tr>

                    {/* Smooth CSS-Grid 0fr -> 1fr Expandable Detail Row */}
                    <tr
                      className={
                        isOpen ? 'border-b border-slate-200/80 dark:border-[#2e2e2e]' : ''
                      }
                    >
                      <td colSpan={6} className="p-0">
                        <div
                          className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[var(--ease)] motion-reduce:transition-none ${
                            isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                          }`}
                        >
                          <div className="min-h-0 overflow-hidden">
                            {isMounted && (
                              <div className="px-6 pb-5 pt-2">
                                <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200/80 bg-[#f5f8ff] p-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-[#2e2e2e] dark:bg-[#171717]">
                                  <div>
                                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                                      Spendable Ratio
                                    </div>
                                    <div className="mt-2 flex items-center gap-2.5">
                                      <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-200 dark:bg-[#2a2a2a]">
                                        <div
                                          style={{
                                            width: `${Math.min(100, Math.max(0, ratioPct))}%`,
                                          }}
                                          className={`h-full ${ratioBarColor}`}
                                        />
                                      </div>
                                      <span className="text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                                        {ratioPct.toFixed(1)}%
                                      </span>
                                    </div>
                                  </div>

                                  <div>
                                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                                      Reliability (ASC 820)
                                    </div>
                                    <div
                                      className="mt-2 flex h-2.5 w-32 overflow-hidden rounded-full bg-slate-200 dark:bg-[#2a2a2a]"
                                      title={`Level 1: ${dao.level1Pct.toFixed(0)}% / Level 2: ${dao.level2Pct.toFixed(0)}% / Level 3: ${dao.level3Pct.toFixed(0)}%`}
                                    >
                                      <div
                                        style={{ width: `${dao.level1Pct}%` }}
                                        className="bg-emerald-500"
                                      />
                                      <div
                                        style={{ width: `${dao.level2Pct}%` }}
                                        className="bg-amber-500"
                                      />
                                      <div
                                        style={{ width: `${dao.level3Pct}%` }}
                                        className="bg-rose-500"
                                      />
                                    </div>
                                    <div className="mt-1 text-xs tabular-nums text-slate-700 dark:text-neutral-300">
                                      L1 {dao.level1Pct.toFixed(0)}% · L2 {dao.level2Pct.toFixed(0)}
                                      % · L3 {dao.level3Pct.toFixed(0)}%
                                    </div>
                                  </div>

                                  <div>
                                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                                      Risk Flags
                                    </div>
                                    <div className="mt-2">
                                      {dao.anomalousFlags > 0 ? (
                                        <span className="inline-flex rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-300 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/40">
                                          {dao.anomalousFlags} flag
                                          {dao.anomalousFlags > 1 ? 's' : ''}
                                        </span>
                                      ) : (
                                        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/40">
                                          0 anomalies
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  <div>
                                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                                      Treasury Address
                                    </div>
                                    <code className="mt-2 block break-all font-mono text-[11px] text-slate-800 dark:text-neutral-200">
                                      {dao.address}
                                    </code>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* Tab 2: Corporate Public Treasuries Benchmark — 5 Single-Name Centered Columns + Expandable Chevron */
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-[#2e2e2e] dark:bg-[#1f1f1f]">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                Solana DAO Average Spendable Ratio
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-[#0f68cc] dark:text-[#2a8ffa]">
                {(agg.aggregateRealizableRatio * 100).toFixed(2)}%
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-neutral-300">
                Thin DEX liquidity and locked governance tokens create an average{' '}
                {(agg.aggregateHaircutPct * 100).toFixed(1)}% gap vs. sticker price.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-[#2e2e2e] dark:bg-[#1f1f1f]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                  CoinGecko Public Treasuries Benchmark
                </span>
                <span className="rounded-full bg-[#f5f8ff] px-2.5 py-0.5 text-[11px] font-semibold text-[#0f68cc] dark:bg-[#171717] dark:text-[#2a8ffa]">
                  {initialData.corporateSource === 'coingecko_live'
                    ? 'CoinGecko Live'
                    : 'Seeded Benchmark'}
                </span>
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {initialData.corporateBenchmarks.length} Public Companies
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-neutral-300">
                Public corporations hold liquid Level 1 SOL &amp; BTC without long-tail DEX slippage.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-[#2e2e2e] dark:bg-[#1f1f1f]">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600 dark:border-[#333333] dark:text-neutral-300">
                  <th className="w-12 py-4 pl-6 pr-2 font-semibold" aria-label="Expand details" />
                  <th className="px-4 py-4 font-semibold">Company</th>
                  <th className="px-4 py-4 text-center font-semibold">Asset</th>
                  <th className="px-4 py-4 text-center font-semibold">Holdings</th>
                  <th className="px-4 py-4 text-center font-semibold">Value</th>
                  <th className="py-4 pl-4 pr-6 text-center font-semibold">Supply</th>
                </tr>
              </thead>
              <tbody>
                {initialData.corporateBenchmarks.map((corp) => {
                  const rowKey = `corp:${corp.coinId}-${corp.symbol}-${corp.name}`;
                  const isOpen = open.has(rowKey);
                  const isMounted = everOpened.has(rowKey);

                  return (
                    <Fragment key={rowKey}>
                      <tr
                        onClick={(e) => {
                          if (
                            (e.target as HTMLElement).closest(
                              'a,button,input,select,textarea,[role=button]',
                            )
                          ) {
                            return;
                          }
                          toggleRow(rowKey);
                        }}
                        className={`cursor-pointer transition-colors hover:bg-[#f5f8ff]/80 dark:hover:bg-[#262626] ${
                          isOpen
                            ? 'bg-[#f5f8ff]/50 dark:bg-[#242424]'
                            : 'border-b border-slate-200/80 dark:border-[#2e2e2e]'
                        }`}
                      >
                        <td className="py-4 pl-6 pr-2">
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            aria-label={isOpen ? `Collapse ${corp.name}` : `Expand ${corp.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleRow(rowKey);
                            }}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a8ffa] dark:text-neutral-300 dark:hover:bg-white/10 dark:hover:text-white"
                          >
                            <svg
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className={`transition-transform duration-200 ease-[var(--ease)] motion-reduce:transition-none ${
                                isOpen ? 'rotate-90 text-[#0f68cc] dark:text-[#2a8ffa]' : ''
                              }`}
                              aria-hidden="true"
                            >
                              <path d="m9 18 6-6-6-6" />
                            </svg>
                          </button>
                        </td>

                        <td className="px-4 py-4">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {corp.name}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-600 dark:text-neutral-300">
                            {corp.symbol}
                          </div>
                        </td>

                        <td className="px-4 py-4 text-center">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                              corp.coinId === 'solana'
                                ? 'bg-[#f5f8ff] text-[#0f68cc] dark:bg-[#171717] dark:text-[#2a8ffa]'
                                : 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                            }`}
                          >
                            {corp.coinId}
                          </span>
                        </td>

                        <td className="px-4 py-4 text-center text-sm tabular-nums text-slate-800 dark:text-neutral-200">
                          {corp.totalHoldings.toLocaleString('en-US')}
                        </td>

                        <td className="px-4 py-4 text-center text-sm font-semibold tabular-nums text-[#0f68cc] dark:text-[#2a8ffa]">
                          {fmtCompactUsd(corp.totalCurrentValueUsd)}
                        </td>

                        <td className="py-4 pl-4 pr-6 text-center text-sm tabular-nums text-slate-700 dark:text-neutral-300">
                          {corp.percentageOfTotalSupply.toFixed(3)}%
                        </td>
                      </tr>

                      <tr
                        className={
                          isOpen ? 'border-b border-slate-200/80 dark:border-[#2e2e2e]' : ''
                        }
                      >
                        <td colSpan={6} className="p-0">
                          <div
                            className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[var(--ease)] motion-reduce:transition-none ${
                              isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                            }`}
                          >
                            <div className="min-h-0 overflow-hidden">
                              {isMounted && (
                                <div className="px-6 pb-5 pt-2">
                                  <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200/80 bg-[#f5f8ff] p-4 sm:grid-cols-3 dark:border-[#2e2e2e] dark:bg-[#171717]">
                                    <div>
                                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                                        Ticker
                                      </div>
                                      <div className="mt-1 text-xs font-semibold text-slate-900 dark:text-white">
                                        {corp.symbol}
                                      </div>
                                    </div>
                                    <div>
                                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                                        Country
                                      </div>
                                      <div className="mt-1 text-xs font-semibold text-slate-900 dark:text-white">
                                        {corp.country}
                                      </div>
                                    </div>
                                    <div>
                                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                                        ASC 820 Liquidity Profile
                                      </div>
                                      <div className="mt-1 text-xs text-slate-700 dark:text-neutral-200">
                                        Level 1 primary exchange asset (0% DEX haircut)
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
