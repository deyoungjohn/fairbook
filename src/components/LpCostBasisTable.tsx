'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import { DateTimeWheelPicker } from '@/components/DateTimeWheelPicker';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
import { DEMO_LP_FIXTURES } from '@/lib/demo-treasury';
import { calculateLpCostBasis } from '@/lib/lp-cost-basis';
import type { CostBasisMethod, LpCostBasisSummary, LpPricingSource, NormalizedLpEvent } from '@/lib/types';

interface LpCostBasisTableProps {
  walletAddress: string;
  method: CostBasisMethod;
  onMethodChange: (method: CostBasisMethod) => void;
  onSummaryChange?: (summary: LpCostBasisSummary) => void;
}

const SCOPE_TOOLTIP =
  "CoinGecko's Solana /liquidity_events endpoint covers meteora-damm-v2 and pumpswap pools from May 1, 2026 UTC onward. Raydium, Orca, Meteora DLMM v1, and pre-May 2026 pools automatically fall back to Helius Enhanced Transactions + CoinGecko historical pricing.";

const DEX_OPTIONS = [
  { value: 'meteora-damm-v2', label: 'meteora-damm-v2' },
  { value: 'pumpswap', label: 'pumpswap' },
  { value: 'raydium', label: 'raydium' },
  { value: 'orca', label: 'orca' },
  { value: 'meteora-dlmm-v1', label: 'meteora-dlmm-v1' },
];

function PricingSourcePill({ source }: { source: LpPricingSource }) {
  const isCgEvents = source === 'coingecko_liquidity_events';
  return (
    <span
      title={SCOPE_TOOLTIP}
      className={`inline-flex whitespace-nowrap items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${
        isCgEvents
          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-emerald-500/30'
          : 'bg-slate-200/70 text-slate-700 ring-slate-300 dark:bg-white/10 dark:text-neutral-200 dark:ring-white/15'
      }`}
    >
      {isCgEvents ? 'CoinGecko' : 'Helius RPC'}
    </span>
  );
}

function fmtUsd(n: number): string {
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function LpCostBasisTable({
  walletAddress,
  method,
  onMethodChange,
  onSummaryChange,
}: LpCostBasisTableProps) {
  const [selectedDemoIdx, setSelectedDemoIdx] = useState<number>(0);
  const [events, setEvents] = useState<NormalizedLpEvent[]>(DEMO_LP_FIXTURES[0].events);
  const [pricingSource, setPricingSource] = useState<LpPricingSource>(
    DEMO_LP_FIXTURES[0].events[0].pricingSource,
  );
  const [currentValueUsd, setCurrentValueUsd] = useState<number | undefined>(
    DEMO_LP_FIXTURES[0].currentValueUsd,
  );

  // Form state for live GET /api/lp-basis queries
  const [poolAddress, setPoolAddress] = useState(DEMO_LP_FIXTURES[0].input.poolAddress);
  const [dexId, setDexId] = useState(DEMO_LP_FIXTURES[0].input.dexId);
  const [firstDepositDate, setFirstDepositDate] = useState('2026-06-01');
  const [currentValueInput, setCurrentValueInput] = useState(
    String(DEMO_LP_FIXTURES[0].currentValueUsd),
  );
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Smooth expandable row state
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

  const summary = useMemo(
    () => calculateLpCostBasis(events, method, currentValueUsd, pricingSource),
    [events, method, currentValueUsd, pricingSource],
  );

  useEffect(() => {
    onSummaryChange?.(summary);
  }, [summary, onSummaryChange]);

  function loadDemoFixture(idx: number) {
    const fixture = DEMO_LP_FIXTURES[idx];
    setSelectedDemoIdx(idx);
    setEvents(fixture.events);
    setPricingSource(fixture.events[0].pricingSource);
    setCurrentValueUsd(fixture.currentValueUsd);
    setPoolAddress(fixture.input.poolAddress);
    setDexId(fixture.input.dexId);
    setFirstDepositDate(new Date(fixture.input.firstDepositTs * 1000).toISOString().slice(0, 10));
    setCurrentValueInput(String(fixture.currentValueUsd));
    setErrorMsg(null);
  }

  async function handleReconcileSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
      const tsSec = firstDepositDate
        ? Math.floor(Date.parse(`${firstDepositDate}T00:00:00Z`) / 1000)
        : 0;
      const params = new URLSearchParams({
        wallet: walletAddress,
        pool: poolAddress.trim(),
        dex: dexId,
        firstDepositTs: String(Number.isFinite(tsSec) ? tsSec : 0),
        method,
      });
      if (currentValueInput.trim() !== '') {
        params.set('currentValueUsd', currentValueInput.trim());
      }

      const res = await fetch(`/api/lp-basis?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? `Request failed (${res.status})`);
        return;
      }

      setEvents(data.events ?? []);
      setPricingSource(data.pricingSource);
      setCurrentValueUsd(
        currentValueInput.trim() !== '' ? Number(currentValueInput.trim()) : undefined,
      );
    } catch {
      setErrorMsg('Network error querying /api/lp-basis.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-[#2e2e2e] dark:bg-[#1f1f1f]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4 dark:border-[#2e2e2e]">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              DEX-Gated LP Cost-Basis Reconciler
            </h2>
            <PricingSourcePill source={summary.pricingSource} />
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-neutral-300">{summary.scopeNote}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200/80 bg-[#f5f8ff] p-1 text-xs dark:border-[#333333] dark:bg-black">
            <button
              type="button"
              onClick={() => onMethodChange('fifo')}
              className={`rounded-md px-3 py-1.5 font-medium transition ${
                method === 'fifo'
                  ? 'bg-[#146fd6] text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-neutral-300 dark:hover:text-white'
              }`}
            >
              FIFO
            </button>
            <button
              type="button"
              onClick={() => onMethodChange('weighted_avg')}
              className={`rounded-md px-3 py-1.5 font-medium transition ${
                method === 'weighted_avg'
                  ? 'bg-[#146fd6] text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-neutral-300 dark:hover:text-white'
              }`}
            >
              Weighted Average
            </button>
          </div>
        </div>
      </div>

      {/* Quick Demo Toggle Buttons */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-slate-600 dark:text-neutral-300">Demo LP Positions:</span>
        {DEMO_LP_FIXTURES.map((fixture, idx) => (
          <button
            key={fixture.label}
            type="button"
            onClick={() => loadDemoFixture(idx)}
            className={`rounded-lg border px-3 py-1.5 font-medium transition ${
              selectedDemoIdx === idx
                ? 'border-emerald-500/40 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                : 'border-slate-200 bg-[#f5f8ff] text-slate-700 hover:border-slate-500 dark:border-[#333333] dark:bg-[#171717] dark:text-neutral-200'
            }`}
          >
            {fixture.label}
          </button>
        ))}
      </div>

      {/* Live Reconcile Form with Liquid Glass Select & DateTimeWheelPicker */}
      <form
        onSubmit={handleReconcileSubmit}
        className="grid grid-cols-1 items-end gap-3 rounded-xl border border-slate-200/80 bg-[#f5f8ff] p-4 sm:grid-cols-5 dark:border-[#2e2e2e] dark:bg-[#171717]"
      >
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
            Pool Address
          </label>
          <input
            type="text"
            value={poolAddress}
            onChange={(e) => setPoolAddress(e.target.value)}
            className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 focus:border-[#146fd6] focus:outline-none dark:border-[#383838] dark:bg-[#1f1f1f] dark:text-slate-100"
            required
          />
        </div>

        <div>
          <GlassSelect
            label="DEX"
            value={dexId}
            onValueChange={(next) => {
              if (next) setDexId(next);
            }}
            options={DEX_OPTIONS}
            tempo="quick"
            className="!w-full"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
            First Deposit
          </label>
          <DateTimeWheelPicker
            value={firstDepositDate}
            onChange={setFirstDepositDate}
            includeTime={false}
            label="First Deposit (UTC)"
            className="mt-1.5 w-full"
          />
        </div>

        <div className="flex items-end gap-2">
          <div className="flex-1">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
              Current USD
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={currentValueInput}
              onChange={(e) => setCurrentValueInput(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#146fd6] focus:outline-none dark:border-[#383838] dark:bg-[#1f1f1f] dark:text-slate-100"
            />
          </div>
          <GlassButton
            type="submit"
            material="tinted"
            size="sm"
            tempo="quick"
            disabled={loading}
            className="bg-[#146fd6] text-white"
          >
            {loading ? 'Loading...' : 'Reconcile'}
          </GlassButton>
        </div>
      </form>

      {errorMsg && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
          {errorMsg}
        </div>
      )}

      {/* LP KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-slate-200/80 bg-[#f5f8ff] p-3.5 dark:border-[#2e2e2e] dark:bg-[#171717]">
          <div className="text-[11px] uppercase tracking-wider text-slate-600 dark:text-neutral-300">
            Total Added
          </div>
          <div className="mt-1 text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
            {fmtUsd(summary.totalAddedUsd)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-[#f5f8ff] p-3.5 dark:border-[#2e2e2e] dark:bg-[#171717]">
          <div className="text-[11px] uppercase tracking-wider text-slate-600 dark:text-neutral-300">
            Total Removed
          </div>
          <div className="mt-1 text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
            {fmtUsd(summary.totalRemovedUsd)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-[#f5f8ff] p-3.5 dark:border-[#2e2e2e] dark:bg-[#171717]">
          <div className="text-[11px] uppercase tracking-wider text-slate-600 dark:text-neutral-300">
            Remaining Basis
          </div>
          <div className="mt-1 text-sm font-semibold tabular-nums text-[#0f68cc] dark:text-[#2a8ffa]">
            {fmtUsd(summary.remainingCostBasisUsd)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-[#f5f8ff] p-3.5 dark:border-[#2e2e2e] dark:bg-[#171717]">
          <div className="text-[11px] uppercase tracking-wider text-slate-600 dark:text-neutral-300">
            Realized PnL
          </div>
          <div
            className={`mt-1 text-sm font-semibold tabular-nums ${
              summary.realizedPnlUsd >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {fmtUsd(summary.realizedPnlUsd)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-[#f5f8ff] p-3.5 dark:border-[#2e2e2e] dark:bg-[#171717]">
          <div className="text-[11px] uppercase tracking-wider text-slate-600 dark:text-neutral-300">
            Unrealized PnL
          </div>
          <div
            className={`mt-1 text-sm font-semibold tabular-nums ${
              (summary.unrealizedPnlUsd ?? 0) >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {summary.unrealizedPnlUsd !== null ? fmtUsd(summary.unrealizedPnlUsd) : 'N/A'}
          </div>
        </div>
      </div>

      {/* Chronological Event Table — 4 Single-Name Columns + Smooth Expandable Chevron */}
      <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-[#2e2e2e]">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200/80 text-xs uppercase tracking-wider text-slate-600 dark:border-[#2e2e2e] dark:text-neutral-300">
              <th className="w-12 py-3.5 pl-5 pr-2 font-semibold" aria-label="Expand details" />
              <th className="px-4 py-3.5 font-semibold">Date</th>
              <th className="px-4 py-3.5 text-center font-semibold">Kind</th>
              <th className="px-4 py-3.5 text-center font-semibold">Value</th>
              <th className="py-3.5 pl-4 pr-5 text-center font-semibold">Source</th>
            </tr>
          </thead>
          <tbody>
            {summary.events.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="py-8 text-center text-xs text-slate-600 dark:text-neutral-300"
                >
                  No LP events found for this pool and wallet.
                </td>
              </tr>
            ) : (
              summary.events.map((ev) => {
                const isOpen = open.has(ev.txHash);
                const isMounted = everOpened.has(ev.txHash);
                const isoStr = new Date(ev.timestamp * 1000).toISOString().replace('.000Z', 'Z');

                return (
                  <Fragment key={ev.txHash}>
                    <tr
                      onClick={(e) => {
                        if (
                          (e.target as HTMLElement).closest(
                            'a,button,input,select,textarea,[role=button]',
                          )
                        ) {
                          return;
                        }
                        toggleRow(ev.txHash);
                      }}
                      className={`cursor-pointer transition-colors hover:bg-[#f5f8ff]/80 dark:hover:bg-[#262626] ${
                        isOpen
                          ? 'bg-[#f5f8ff]/50 dark:bg-[#242424]'
                          : 'border-b border-slate-200/80 dark:border-[#2e2e2e]'
                      }`}
                    >
                      <td className="py-3.5 pl-5 pr-2">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-label={isOpen ? 'Collapse LP event' : 'Expand LP event'}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleRow(ev.txHash);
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

                      <td className="px-4 py-3.5 text-xs tabular-nums text-slate-800 dark:text-neutral-200">
                        {isoStr.slice(0, 10)} · {isoStr.slice(11, 16)} UTC
                      </td>

                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium uppercase ${
                            ev.kind === 'add'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {ev.kind}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-center text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                        {fmtUsd(ev.totalUsdValue)}
                      </td>

                      <td className="py-3.5 pl-4 pr-5 text-center">
                        <PricingSourcePill source={ev.pricingSource} />
                      </td>
                    </tr>

                    <tr
                      className={
                        isOpen ? 'border-b border-slate-200/80 dark:border-[#2e2e2e]' : ''
                      }
                    >
                      <td colSpan={5} className="p-0">
                        <div
                          className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[var(--ease)] motion-reduce:transition-none ${
                            isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                          }`}
                        >
                          <div className="min-h-0 overflow-hidden">
                            {isMounted && (
                              <div className="px-5 pb-4 pt-2">
                                <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200/80 bg-[#f5f8ff] p-4 sm:grid-cols-3 dark:border-[#2e2e2e] dark:bg-[#171717]">
                                  <div>
                                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                                      Token A
                                    </div>
                                    <div className="mt-1 text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                                      {ev.tokenAAmount.toLocaleString('en-US', {
                                        maximumFractionDigits: 4,
                                      })}{' '}
                                      {ev.tokenASymbol}
                                    </div>
                                  </div>
                                  <div>
                                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                                      Token B
                                    </div>
                                    <div className="mt-1 text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                                      {ev.tokenBAmount.toLocaleString('en-US', {
                                        maximumFractionDigits: 4,
                                      })}{' '}
                                      {ev.tokenBSymbol}
                                    </div>
                                  </div>
                                  <div>
                                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                                      Transaction
                                    </div>
                                    <a
                                      href={`https://solscan.io/tx/${ev.txHash}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="mt-1 inline-block font-mono text-xs text-[#0f68cc] hover:underline dark:text-[#2a8ffa]"
                                    >
                                      {ev.txHash.slice(0, 14)}... &rarr;
                                    </a>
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
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
