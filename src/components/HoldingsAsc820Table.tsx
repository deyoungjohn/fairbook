'use client';

import { Fragment, useState } from 'react';
import { Switch } from '@/components/liquid-glass/controls/Switch';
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
    <span
      className={`inline-flex whitespace-nowrap items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${styles}`}
    >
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
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const [everOpened, setEverOpened] = useState<ReadonlySet<string>>(() => new Set());

  const rows = activeTab === 'active' ? valuedHoldings : quarantinedDust;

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

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-[#2e2e2e] dark:bg-[#1f1f1f]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-6 py-5 dark:border-[#2e2e2e]">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            ASC 820 Holdings Classification
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-neutral-300">
            Click any row to inspect liquidity depth, risk flags, and classification notes.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200/80 bg-[#f5f8ff] p-1 text-xs dark:border-[#333333] dark:bg-black">
          <button
            type="button"
            onClick={() => setActiveTab('active')}
            className={`rounded-md px-3 py-1.5 font-medium transition ${
              activeTab === 'active'
                ? 'bg-[#146fd6] text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-neutral-300 dark:hover:text-white'
            }`}
          >
            Active ({valuedHoldings.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('dust')}
            className={`rounded-md px-3 py-1.5 font-medium transition ${
              activeTab === 'dust'
                ? 'bg-[#146fd6] text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-neutral-300 dark:hover:text-white'
            }`}
          >
            Quarantined ({quarantinedDust.length})
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200/80 text-xs uppercase tracking-wider text-slate-600 dark:border-[#2e2e2e] dark:text-neutral-300">
              <th className="w-12 py-4 pl-6 pr-2 font-semibold" aria-label="Expand details" />
              <th className="px-4 py-4 font-semibold">Asset</th>
              <th className="px-4 py-4 text-center font-semibold">Spot</th>
              <th className="px-4 py-4 text-center font-semibold">Tier</th>
              <th className="px-4 py-4 text-center font-semibold">LARV</th>
              <th className="py-4 pl-4 pr-6 text-center font-semibold">Lockup</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="py-10 text-center text-xs text-slate-600 dark:text-neutral-300"
                >
                  No holdings in this bucket.
                </td>
              </tr>
            ) : (
              rows.map((h) => {
                const isOpen = open.has(h.mint);
                const isMounted = everOpened.has(h.mint);
                const isLocked = lockedMints.has(h.mint) || h.markedLockedInUi;
                const isOffHoursDowngrade = h.classificationNote
                  .toLowerCase()
                  .includes('off-hours');
                const iconPath = getTokenIconPath(h.symbol);

                return (
                  <Fragment key={h.mint}>
                    <tr
                      onClick={(e) => {
                        if (
                          (e.target as HTMLElement).closest(
                            'a,button,input,select,textarea,[role=button],[role=switch],label',
                          )
                        ) {
                          return;
                        }
                        toggleRow(h.mint);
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
                          aria-label={isOpen ? `Collapse ${h.symbol}` : `Expand ${h.symbol}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleRow(h.mint);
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
                        <div className="flex items-center gap-2.5">
                          {iconPath && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={iconPath}
                              alt={h.symbol}
                              className="h-6 w-6 shrink-0 rounded-full object-contain"
                            />
                          )}
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {h.symbol}
                              </span>
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-white/10 dark:text-neutral-200">
                                {h.tokenProgram === 'token-2022' ? 'Token-2022' : 'SPL'}
                              </span>
                            </div>
                            <div className="mt-0.5 text-xs text-slate-600 dark:text-neutral-300">
                              {h.name}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4 text-center text-sm tabular-nums text-slate-800 dark:text-neutral-200">
                        {fmtUsd(h.spotUsd)}
                      </td>

                      <td className="px-4 py-4 text-center">
                        <LevelPill level={h.asc820Level} />
                      </td>

                      <td className="px-4 py-4 text-center text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {fmtUsd(h.larvUsd)}
                      </td>

                      <td
                        className="py-4 pl-4 pr-6 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {h.isDustQuarantined ? (
                          <span className="text-xs text-slate-600 dark:text-neutral-300">
                            Quarantined
                          </span>
                        ) : (
                          <div className="inline-flex items-center justify-center">
                            <Switch
                              size="sm"
                              color="#2a8ffa"
                              labelSide="left"
                              label={isLocked ? 'Locked' : 'Liquid'}
                              checked={isLocked}
                              onChange={() => onToggleLocked(h.mint)}
                            />
                          </div>
                        )}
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
                                      Quantity
                                    </div>
                                    <div className="mt-1.5 text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                                      {h.uiAmount.toLocaleString('en-US', {
                                        maximumFractionDigits: 4,
                                      })}{' '}
                                      {h.symbol}
                                    </div>
                                  </div>

                                  <div>
                                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                                      Pool Depth
                                    </div>
                                    <div className="mt-1.5 text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                                      {fmtUsd(h.usableDepthUsd)}
                                    </div>
                                  </div>

                                  <div>
                                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                                      Haircut
                                    </div>
                                    <div className="mt-1.5 text-xs font-semibold tabular-nums text-rose-700 dark:text-rose-400">
                                      {(h.haircutPct * 100).toFixed(1)}%
                                    </div>
                                  </div>

                                  <div>
                                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                                      Flags
                                    </div>
                                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                                      {h.isAnomalous && (
                                        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 ring-1 ring-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
                                          Anomalous ({(h.anomalousTradeRatio * 100).toFixed(1)}%)
                                        </span>
                                      )}
                                      {isOffHoursDowngrade && (
                                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-amber-500/30 dark:text-amber-300">
                                          Off-Hours
                                        </span>
                                      )}
                                      {h.isTokenizedEquity && (
                                        <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-700 ring-1 ring-indigo-500/30 dark:text-indigo-300">
                                          Tokenized Equity
                                        </span>
                                      )}
                                      {!h.isAnomalous &&
                                        !isOffHoursDowngrade &&
                                        !h.isTokenizedEquity && (
                                          <span className="text-xs text-slate-600 dark:text-neutral-300">
                                            None
                                          </span>
                                        )}
                                    </div>
                                  </div>

                                  <div className="sm:col-span-2 lg:col-span-4 border-t border-slate-200/80 pt-3 dark:border-[#2e2e2e]">
                                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
                                      Classification Note
                                    </div>
                                    <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-neutral-200">
                                      {h.classificationNote}
                                    </p>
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
