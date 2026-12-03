import daoWatchlist from '@/data/dao-watchlist.json';
import tokenizedEquities from '@/data/tokenized-equities.json';

export default function HomePage() {
  return (
    <section className="space-y-6">
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-8">
        <h1 className="text-2xl font-semibold text-white">
          Solana DAO Treasury Fair-Value &amp; LARV Foundation
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-300">
          Server-side CoinGecko Analyst proxy, SQLite cache, and Helius DAS balance scanner are
          active. Query <code className="rounded bg-slate-800 px-1.5 py-0.5">/api/treasury/[address]</code>{' '}
          for enriched SPL and Token-2022 holdings.
        </p>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
            <div className="text-xs uppercase tracking-wider text-slate-400">
              DAO Watchlist Registry
            </div>
            <div className="mt-1 text-2xl font-semibold text-emerald-400">
              {daoWatchlist.length} addresses
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
            <div className="text-xs uppercase tracking-wider text-slate-400">
              Tokenized Equities Registry
            </div>
            <div className="mt-1 text-2xl font-semibold text-emerald-400">
              {tokenizedEquities.length} mints
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
