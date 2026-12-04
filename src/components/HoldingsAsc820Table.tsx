'use client';

import { useState } from 'react';
import { getTokenIconPath } from '@/lib/icons';
import type { Asc820Level, ValuedHolding } from '@/lib/types';

interface HoldingsAsc820TableProps {
  valuedHoldings: ValuedHolding[];
  quarantinedDust: ValuedHolding[];
  lockedMints: Set<string>;
  onToggleLocked: (mint: string) => void;
}

function fmtUsd(n: number): string {
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function LevelPill({ level }: { level: Asc820Level }) {
  const styles =
    level === 1
      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-emerald-500/30'
      : level === 2
        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 ring-amber-500/30'
        : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 ring-rose-500/30';

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${styles}`}>
      Level {level}
    </span>
  );
}

export function HoldingsAsc820Table({
  valuedHoldings,
  quarantinedDust,
  lockedMints,
  onToggleLocked,
}: HoldingsAsc820TableProps) {
  const [activeTab, setActiveTab] = useState<'active' | 'dust'>('active');
  const rows = activeTab === 'active' ? valuedHoldings : quarantinedDust;

  return (
    <div className="rounded-xl border border-slate-200/80 dark:border-neutral-800 bg-white shadow-sm dark:bg-[#0a0a0a] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-neutral-800 pb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">ASC 820 Holdings Classification</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Toggle contractual lockups for instant client-side Level 3 &amp; LARV recomputation.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200/80 dark:border-neutral-800 bg-[#f5f8ff] dark:bg-black p-1 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('active')}
            className={`rounded-md px-3 py-1.5 font-medium transition ${
              activeTab === 'active'
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:text-slate-200'
            }`}
          >
            Active Holdings ({valuedHoldings.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('dust')}
            className={`rounded-md px-3 py-1.5 font-medium transition ${
              activeTab === 'dust'
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:text-slate-200'
            }`}
          >
            Quarantined Spam / Dust ({quarantinedDust.length})
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200/80 dark:border-neutral-800 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <th className="pb-3 pr-4">Asset</th>
              <th className="pb-3 pr-4 text-right">Quantity</th>
              <th className="pb-3 pr-4 text-right">Spot NAV</th>
              <th className="pb-3 pr-4 text-right">Pool Depth</th>
              <th className="pb-3 pr-4">ASC 820</th>
              <th className="pb-3 pr-4">Risk Flags</th>
              <th className="pb-3 pr-4 text-right">Haircut</th>
              <th className="pb-3 pr-4 text-right">Realizable LARV</th>
              <th className="pb-3 text-right">Lock / Vesting</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-neutral-800/70">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  No holdings in this bucket.
                </td>
              </tr>
            ) : (
              rows.map((h) => {
                const isLocked = lockedMints.has(h.mint) || h.markedLockedInUi;
                const isOffHoursDowngrade = h.classificationNote
                  .toLowerCase()
                  .includes('off-hours');

                return (
                  <tr key={h.mint} className="hover:bg-[#f5f8ff]/60 dark:bg-[#111111]/40">
                    <td className="py-3 pr-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {getTokenIconPath(h.symbol) && (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={getTokenIconPath(h.symbol)!}
                            alt={h.symbol}
                            className="h-5 w-5 shrink-0 rounded-full object-contain"
                          />
                        )}
                        <span className="font-semibold text-slate-900 dark:text-white">{h.symbol}</span>
                        <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                          {h.tokenProgram === 'token-2022' ? 'Token-2022' : 'SPL'}
                        </span>
                        {h.isTokenizedEquity && (
                          <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-medium text-indigo-300 ring-1 ring-indigo-500/30">
                            Tokenized Equity
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{h.name}</div>
                      <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{h.classificationNote}</div>
                    </td>
                    <td className="py-3 pr-4 text-right text-xs tabular-nums text-slate-700 dark:text-slate-200">
                      {h.uiAmount.toLocaleString('en-US', { maximumFractionDigits: 4 })}
                    </td>
                    <td className="py-3 pr-4 text-right text-xs tabular-nums text-slate-700 dark:text-slate-200">
                      {fmtUsd(h.spotUsd)}
                    </td>
                    <td className="py-3 pr-4 text-right text-xs tabular-nums text-slate-600 dark:text-slate-300">
                      {fmtUsd(h.usableDepthUsd)}
                    </td>
                    <td className="py-3 pr-4">
                      <LevelPill level={h.asc820Level} />
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex flex-wrap gap-1">
                        {h.isAnomalous && (
                          <span className="rounded-full bg-rose-50 dark:bg-rose-500/15 px-2 py-0.5 text-[11px] font-medium text-rose-700 dark:text-rose-300 ring-1 ring-rose-500/30">
                            Anomalous ({(h.anomalousTradeRatio * 100).toFixed(1)}%)
                          </span>
                        )}
                        {isOffHoursDowngrade && (
                          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 ring-1 ring-amber-500/30">
                            Off-Hours
                          </span>
                        )}
                        {!h.isAnomalous && !isOffHoursDowngrade && (
                          <span className="text-xs text-slate-500">—</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-right text-xs tabular-nums text-rose-700 dark:text-rose-300">
                      {(h.haircutPct * 100).toFixed(1)}%
                    </td>
                    <td className="py-3 pr-4 text-right text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {fmtUsd(h.larvUsd)}
                    </td>
                    <td className="py-3 text-right">
                      {h.isDustQuarantined ? (
                        <span className="text-xs text-slate-500">Quarantined</span>
                      ) : (
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isLocked}
                          aria-label={`Mark ${h.symbol} as Locked/Vesting (Level 3)`}
                          onClick={() => onToggleLocked(h.mint)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 transition ${
                            isLocked
                              ? 'bg-rose-500/20 text-rose-800 dark:text-rose-200 ring-rose-500/40'
                              : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 ring-slate-700 hover:bg-slate-100 dark:bg-slate-800'
                          }`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${
                              isLocked ? 'bg-rose-400' : 'bg-slate-500'
                            }`}
                          />
                          {isLocked ? 'Locked (L3)' : 'Mark Locked'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
