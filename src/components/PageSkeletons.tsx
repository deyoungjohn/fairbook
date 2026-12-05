'use client';

function Bone({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-slate-200/80 dark:bg-white/[0.08] motion-reduce:animate-none ${className}`}
    />
  );
}

/**
 * Matches /app (Treasury Overview): page heading + 4 KPI cards + search bar + expandable DAO table.
 */
export function HomePageSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading treasury overview">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <Bone className="h-8 w-52" />
          <Bone className="h-4 w-96 max-w-full" />
        </div>
        <div className="flex items-center gap-2">
          <Bone className="h-9 w-36 rounded-full" />
          <Bone className="h-9 w-36 rounded-full" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#2e2e2e] dark:bg-[#1f1f1f]"
          >
            <Bone className="h-3.5 w-28" />
            <Bone className="mt-3 h-7 w-24" />
            <Bone className="mt-2 h-3 w-36" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#2e2e2e] dark:bg-[#1f1f1f]">
        <div className="flex flex-col gap-3 sm:flex-row">
          <Bone className="h-10 flex-1 rounded-xl" />
          <Bone className="h-10 w-28 rounded-xl" />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Bone className="h-6 w-32 rounded-full" />
          <Bone className="h-7 w-40 rounded-full" />
          <Bone className="h-7 w-40 rounded-full" />
          <Bone className="h-7 w-40 rounded-full" />
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#2e2e2e] dark:bg-[#1f1f1f]">
        <div className="mb-4 flex items-center justify-between gap-4 border-b border-slate-200 pb-3 dark:border-[#2e2e2e]">
          <Bone className="h-3.5 w-24" />
          <Bone className="h-3.5 w-20" />
          <Bone className="h-3.5 w-24" />
          <Bone className="h-3.5 w-16" />
          <Bone className="h-3.5 w-16" />
        </div>
        <div className="space-y-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between gap-4 py-1.5">
              <div className="flex items-center gap-3">
                <Bone className="h-4 w-4 rounded" />
                <Bone className="h-7 w-7 rounded-full" />
                <div className="space-y-1.5">
                  <Bone className="h-4 w-44" />
                  <Bone className="h-3 w-28" />
                </div>
              </div>
              <Bone className="h-4 w-16" />
              <Bone className="h-4 w-16" />
              <Bone className="h-4 w-12" />
              <Bone className="h-8 w-24 rounded-lg" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Matches /app/workstation & /app/workstation/[address]:
 * Header card + controls bar + 5 KPI cards + Waterfall chart card + ASC 820 holdings table.
 */
export function WorkstationSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading treasury workstation">
      {/* Header & Action Bar Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#2e2e2e] dark:bg-[#1f1f1f]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5">
              <Bone className="h-6 w-56" />
              <Bone className="h-5 w-40 rounded-full" />
            </div>
            <div className="flex items-center gap-3">
              <Bone className="h-5 w-64" />
              <Bone className="h-4 w-36" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Bone className="h-8 w-24 rounded-lg" />
            <Bone className="h-8 w-24 rounded-lg" />
            <Bone className="h-8 w-32 rounded-lg" />
            <Bone className="h-8 w-40 rounded-full" />
          </div>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3.5 dark:border-[#2e2e2e] dark:bg-[#1f1f1f]">
        <div className="flex flex-wrap items-center gap-4">
          <Bone className="h-8 w-52 rounded-lg" />
          <Bone className="h-7 w-40 rounded-full" />
        </div>
        <Bone className="h-8 w-72 rounded-lg" />
      </div>

      {/* 5 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#2e2e2e] dark:bg-[#1f1f1f]"
          >
            <Bone className="h-3 w-28" />
            <Bone className="mt-3 h-7 w-24" />
            <Bone className="mt-2 h-3 w-20" />
          </div>
        ))}
      </div>

      {/* Waterfall Chart Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#2e2e2e] dark:bg-[#1f1f1f]">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1.5">
            <Bone className="h-5 w-52" />
            <Bone className="h-3.5 w-80 max-w-full" />
          </div>
          <div className="flex items-center gap-3">
            <Bone className="h-3.5 w-28" />
            <Bone className="h-3.5 w-24" />
          </div>
        </div>
        <div className="mt-6 flex h-56 items-end justify-around gap-4 px-4 pb-2">
          <Bone className="h-48 w-12 rounded-t-md" />
          <Bone className="h-14 w-12 rounded-t-md" />
          <Bone className="h-8 w-12 rounded-t-md" />
          <Bone className="h-10 w-12 rounded-t-md" />
          <Bone className="h-6 w-12 rounded-t-md" />
          <Bone className="h-12 w-12 rounded-t-md" />
          <Bone className="h-40 w-12 rounded-t-md" />
        </div>
      </div>

      {/* ASC 820 Holdings Table Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#2e2e2e] dark:bg-[#1f1f1f]">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <div className="space-y-1.5">
            <Bone className="h-5 w-48" />
            <Bone className="h-3.5 w-72" />
          </div>
          <Bone className="h-8 w-64 rounded-lg" />
        </div>
        <div className="space-y-3 pt-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between gap-4 py-2">
              <div className="flex items-center gap-2.5">
                <Bone className="h-6 w-6 rounded-full" />
                <div className="space-y-1">
                  <Bone className="h-4 w-24" />
                  <Bone className="h-3 w-40" />
                </div>
              </div>
              <Bone className="h-4 w-20" />
              <Bone className="h-4 w-20" />
              <Bone className="h-5 w-16 rounded-full" />
              <Bone className="h-6 w-12 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Matches /app/verifier & /app/verifier/[txSig]:
 * Status banner + Onchain Solana Memo Certificate metadata grid + JSON Proof dropzone.
 */
export function VerifierSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading audit verifier">
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#2e2e2e] dark:bg-[#1f1f1f]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <Bone className="h-6 w-64" />
            <Bone className="h-3.5 w-96 max-w-full" />
          </div>
          <Bone className="h-9 w-48 rounded-lg" />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#2e2e2e] dark:bg-[#1f1f1f]">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-[#2e2e2e]">
          <Bone className="h-5 w-56" />
          <Bone className="h-4 w-24" />
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Bone className="h-3 w-28" />
              <Bone className="h-4 w-full" />
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 dark:border-[#383838] dark:bg-[#1f1f1f]">
        <div className="mx-auto flex max-w-md flex-col items-center space-y-3">
          <Bone className="h-5 w-56" />
          <Bone className="h-3.5 w-72" />
          <Bone className="h-9 w-36 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

/**
 * Matches /user-guide and /docs editorial content pages.
 */
export function EditorialPageSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-12 sm:px-6" role="status" aria-label="Loading page">
      <div className="space-y-3">
        <Bone className="h-4 w-28 rounded-full" />
        <Bone className="h-10 w-80 max-w-full" />
        <Bone className="h-4 w-[520px] max-w-full" />
      </div>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Bone key={i} className="h-8 w-full rounded-lg" />
          ))}
        </div>
        <div className="space-y-4 md:col-span-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-[#2e2e2e] dark:bg-[#1f1f1f]"
            >
              <Bone className="h-5 w-48" />
              <Bone className="mt-3 h-3.5 w-full" />
              <Bone className="mt-2 h-3.5 w-5/6" />
              <Bone className="mt-2 h-3.5 w-2/3" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
