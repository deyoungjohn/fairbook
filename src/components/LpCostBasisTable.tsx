'use client';

import { useEffect, useMemo, useState } from 'react';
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

function PricingSourcePill({ source }: { source: LpPricingSource }) {
  const isCgEvents = source === 'coingecko_liquidity_events';
  return (
    <span
      title={SCOPE_TOOLTIP}
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${
        isCgEvents
          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-emerald-500/30'
          : 'bg-slate-700/60 text-slate-700 dark:text-slate-200 ring-slate-600'
      }`}
    >
      {isCgEvents ? 'CG Liquidity Events' : 'Helius RPC + CG History'}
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
    <div className="space-y-5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white shadow-sm dark:bg-[#111827] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">DEX-Gated LP Cost-Basis Reconciler</h2>
            <PricingSourcePill source={summary.pricingSource} />
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{summary.scopeNote}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200/80 dark:border-slate-800 bg-[#f5f8ff] dark:bg-[#0b0f17] p-1 text-xs">
            <button
              type="button"
              onClick={() => onMethodChange('fifo')}
              className={`rounded-md px-3 py-1.5 font-medium transition ${
                method === 'fifo'
                  ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:text-slate-200'
              }`}
            >
              FIFO
            </button>
            <button
              type="button"
              onClick={() => onMethodChange('weighted_avg')}
              className={`rounded-md px-3 py-1.5 font-medium transition ${
                method === 'weighted_avg'
                  ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:text-slate-200'
              }`}
            >
              Weighted Average
            </button>
          </div>
        </div>
      </div>

      {/* Quick Demo Toggle Buttons */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-slate-500 dark:text-slate-400">Demo LP Positions:</span>
        {DEMO_LP_FIXTURES.map((fixture, idx) => (
          <button
            key={fixture.label}
            type="button"
            onClick={() => loadDemoFixture(idx)}
            className={`rounded-lg border px-3 py-1.5 font-medium transition ${
              selectedDemoIdx === idx
                ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 bg-[#f5f8ff] dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 hover:border-slate-600'
            }`}
          >
            {fixture.label}
          </button>
        ))}
      </div>

      {/* Live Reconcile Form */}
      <form
        onSubmit={handleReconcileSubmit}
        className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-[#f5f8ff] dark:bg-slate-950/60 p-4 sm:grid-cols-5"
      >
        <div className="sm:col-span-2">
          <label className="block text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Pool Address
          </label>
          <input
            type="text"
            value={poolAddress}
            onChange={(e) => setPoolAddress(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-[#f5f8ff] dark:bg-[#161f31] px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
            required
          />
        </div>
        <div>
          <label className="block text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">DEX</label>
          <select
            value={dexId}
            onChange={(e) => setDexId(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-[#f5f8ff] dark:bg-[#161f31] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
          >
            <option value="meteora-damm-v2">meteora-damm-v2</option>
            <option value="pumpswap">pumpswap</option>
            <option value="raydium">raydium</option>
            <option value="orca">orca</option>
            <option value="meteora-dlmm-v1">meteora-dlmm-v1</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
            First Deposit (UTC)
          </label>
          <input
            type="date"
            value={firstDepositDate}
            onChange={(e) => setFirstDepositDate(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-[#f5f8ff] dark:bg-[#161f31] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <label className="block text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Current USD
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={currentValueInput}
              onChange={(e) => setCurrentValueInput(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-[#f5f8ff] dark:bg-[#161f31] px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded-md bg-[#057bfc] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2467fd] disabled:opacity-50"
          >
            {loading ? 'Loading...' : 'Reconcile'}
          </button>
        </div>
      </form>

      {errorMsg && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
          {errorMsg}
        </div>
      )}

      {/* LP KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-[#f5f8ff] dark:bg-slate-950/60 p-3">
          <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Added</div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
            {fmtUsd(summary.totalAddedUsd)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-[#f5f8ff] dark:bg-slate-950/60 p-3">
          <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Removed</div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
            {fmtUsd(summary.totalRemovedUsd)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-[#f5f8ff] dark:bg-slate-950/60 p-3">
          <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">Remaining Basis</div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#057bfc] dark:text-[#60a5fa]">
            {fmtUsd(summary.remainingCostBasisUsd)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-[#f5f8ff] dark:bg-slate-950/60 p-3">
          <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">Realized PnL</div>
          <div
            className={`mt-1 font-mono text-sm font-semibold tabular-nums ${
              summary.realizedPnlUsd >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-400'
            }`}
          >
            {fmtUsd(summary.realizedPnlUsd)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-[#f5f8ff] dark:bg-slate-950/60 p-3">
          <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">Unrealized PnL</div>
          <div
            className={`mt-1 font-mono text-sm font-semibold tabular-nums ${
              (summary.unrealizedPnlUsd ?? 0) >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-400'
            }`}
          >
            {summary.unrealizedPnlUsd !== null ? fmtUsd(summary.unrealizedPnlUsd) : 'N/A'}
          </div>
        </div>
      </div>

      {/* Chronological Event Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200/80 dark:border-slate-800 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <th className="pb-3 pr-4">Timestamp (UTC)</th>
              <th className="pb-3 pr-4">Kind</th>
              <th className="pb-3 pr-4 text-right">Token A</th>
              <th className="pb-3 pr-4 text-right">Token B</th>
              <th className="pb-3 pr-4 text-right">USD Value</th>
              <th className="pb-3 pr-4">Source</th>
              <th className="pb-3 text-right">Transaction</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {summary.events.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  No LP events found for this pool and wallet.
                </td>
              </tr>
            ) : (
              summary.events.map((ev) => (
                <tr key={ev.txHash} className="hover:bg-[#f5f8ff]/60 dark:bg-slate-900/40">
                  <td className="py-2.5 pr-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                    {new Date(ev.timestamp * 1000).toISOString().replace('.000Z', 'Z')}
                  </td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`inline-flex rounded px-2 py-0.5 text-xs font-medium uppercase ${
                        ev.kind === 'add'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {ev.kind}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-200">
                    {ev.tokenAAmount.toLocaleString('en-US', { maximumFractionDigits: 4 })}{' '}
                    {ev.tokenASymbol}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-200">
                    {ev.tokenBAmount.toLocaleString('en-US', { maximumFractionDigits: 4 })}{' '}
                    {ev.tokenBSymbol}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                    {fmtUsd(ev.totalUsdValue)}
                  </td>
                  <td className="py-2.5 pr-4">
                    <PricingSourcePill source={ev.pricingSource} />
                  </td>
                  <td className="py-2.5 text-right font-mono text-xs">
                    <a
                      href={`https://solscan.io/tx/${ev.txHash}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#057bfc] dark:text-[#60a5fa] hover:underline"
                    >
                      {ev.txHash.slice(0, 8)}...
                    </a>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
