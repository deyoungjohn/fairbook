# Fairbook

**Audit-grade FASB ASU 2023-08 / ASC 820 fair-value classification, Alameda-proof Liquidity-Adjusted Realizable Value (LARV) haircuts, DEX-gated LP cost-basis reconciliation, and mainnet Solana Memo Merkle-anchored NAV certificates for Solana DAOs, startups, and digital-asset treasuries.**

Built for **Long Tail: a CoinGecko API Hackathon on Solana** (*Analytics, Data & Media with CoinGecko Data* track).

---

## What Fairbook Solves

Headline **Spot NAV** (`balance × mark price`) systematically overstates what a Solana DAO or digital-asset treasury can actually liquidate. Long-tail governance tokens, thin DEX liquidity pools, wash-traded pools, off-hours tokenized US equities (`TSLAx`, `SPYx`), and contractually locked vesting tokens create hidden solvency gaps.

Fairbook turns any Solana wallet or Squads multisig address into an institutional-grade audit pack:
1. **Public Solana DAO Spot-vs.-LARV Leaderboard (`/`):** Compares 12 verified public Solana treasuries against **CoinGecko Public Treasuries** corporate benchmarks, with a 1-click **Copy Insight Card** for X/Twitter.
2. **Treasury Audit Workstation (`/treasury/[address]`):** Live Spot-vs.-LARV waterfall bridge, deterministic 6-step ASC 820 Level 1 / 2 / 3 classification, instant `<50ms` **"Mark as Locked/Vesting (Level 3)"** and **"Test Weekend Close"** toggles, DEX-gated LP cost-basis reconciler (FIFO & Weighted Average), and GAAP/IFRS CSV, printable PDF, and salted JSON Proof exports.
3. **Public Auditor Verifier (`/verify/[txSig]` & `/verify/demo`):** Anchors privacy-preserving `<260`-byte NAV certificates to Solana mainnet via read-only `spl-memo`, recomputes salted SHA-256 Merkle roots entirely in-browser via Web Crypto, and demonstrates cryptographic integrity with an interactive **Simulate 1-Byte Tamper (+$0.01)** button.

---

## Quickstart (Fresh Clone)

**Node.js 20+** is recommended. *(If running on Node 18 and `better-sqlite3` native bindings are missing after install, run `npm rebuild better-sqlite3`.)*

```bash
git clone https://github.com/deyoungjohn/fairbook.git
cd fairbook
cp .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Zero-Key Demo Mode vs. Live Mode

- **Zero-Key Demo Mode (Works Immediately Out-of-the-Box):**
  Without adding any API keys to `.env.local`, every core workflow works offline with deterministic fixtures:
  - `/` renders the 12-DAO Spot-vs.-LARV Leaderboard and corporate benchmarks.
  - `/treasury/[address]` automatically loads a realistic multi-asset **Demo Snapshot** (SOL, USDC, mSOL, `TSLAx`, `SPYx`, thin-depth governance token, anomalous-volume token, illiquid long-tail token, and quarantined spam/dust) with live `<50ms` toggles and CSV/PDF/JSON exports.
  - `/verify/demo` loads a cryptographically valid salted Merkle proof and matching Solana Memo certificate ready for the **Simulate 1-Byte Tamper (+$0.01)** test.
- **Live Mode (CoinGecko Analyst + Helius Mainnet):**
  Add your server-only keys to `.env.local` (gitignored, never committed):
  ```bash
  COINGECKO_API_KEY=your_coingecko_analyst_key
  HELIUS_API_KEY=your_helius_api_key
  NEXT_PUBLIC_SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
  ```
  Optionally pre-populate the SQLite leaderboard cache (`./data/fairbook.db`):
  ```bash
  npx tsx scripts/refresh-leaderboard.ts
  # or trigger via HTTP: curl "http://localhost:3000/api/leaderboard?refresh=1"
  ```

### Verification Commands

```bash
npx tsc --noEmit      # TypeScript strict typecheck
npm test              # Full Vitest unit & e2e smoke suite (offline, :memory: SQLite)
npm run lint          # Next.js ESLint check
npm run check:secrets # Tracked-file secret hygiene guard
npm run build         # Production Next.js 15 build
```

---

## CoinGecko Analyst API Endpoint Map & Caching Discipline

All CoinGecko (`x-cg-pro-api-key`) and Helius requests execute **strictly server-side** inside Next.js Route Handlers (`src/app/api/*`) and `src/lib/*`, backed by SQLite (`better-sqlite3` tables `cg_cache` and `leaderboard_snapshots`). API keys are never exposed to the browser.

| Fairbook Feature | CoinGecko Analyst Endpoint | SQLite TTL | Credit Discipline |
|---|---|---|---|
| Batch SPL & Token-2022 prices + 24h volume | `GET /onchain/networks/solana/tokens/multi/{addresses}` | `600s` (10 min) | Chunked into batches of **30** mints per call |
| Canonical coin market metrics | `GET /coins/markets` | `600s` (10 min) | Single sorted-ID batch call |
| Pool depth & liquidity discovery | `GET /onchain/networks/solana/tokens/{address}/pools` | `900s` (15 min) | Queried **only** for non-dust holdings (`spotUsd > $100`) |
| Anomalous / wash-trade ratio | `GET /onchain/networks/solana/pools/{pool}/trades?include_anomalous=true` | `900s` (15 min) | Computes `anomalousCount / totalCount` on top pool |
| DEX-gated LP cost-basis events | `GET /onchain/networks/solana/pools/{pool}/liquidity_events` | `900s` (15 min) | **Strictly gated** to `meteora-damm-v2` & `pumpswap` (`>= 2026-05-01T00:00:00Z`) |
| Historical point-in-time pricing | `GET /coins/{id}/market_chart/range` | **`0` (Immutable)** | Bucketed to nearest hour; cached permanently |
| Corporate peer benchmark | `GET /companies/public_treasury/{coin_id}` (`solana`, `bitcoin`) | `21600s` (6 hrs) | Benchmarks DAO Realizable Ratios vs. public companies |

---

## Solana DEX Coverage Note (Zero HTTP 400 Guarantee)

CoinGecko's Solana `/onchain/networks/solana/pools/{pool}/liquidity_events` endpoint covers **`meteora-damm-v2`** and **`pumpswap`** starting **`2026-05-01T00:00:00Z`** (`1777593600`). Calling it for Raydium, Orca, Meteora DLMM v1, or pre-May 2026 timestamps returns HTTP 400.

Fairbook enforces a strict deterministic gate in `src/lib/lp-reconciler.ts` (`supportsCoinGeckoLiquidityEvents`):
- **Eligible (`meteora-damm-v2` or `pumpswap` AND `firstDepositTs >= 2026-05-01T00:00:00Z`):** Calls CoinGecko `/liquidity_events` and labels rows with an emerald **`CG Liquidity Events`** pill.
- **Fallback (Raydium, Orca, Meteora DLMM v1, or any pre-May 2026 / unknown-date position):** Never calls `/liquidity_events`. Parses deposit/withdrawal token deltas via **Helius Enhanced Transactions** (`parseHeliusLpTransactions`) and prices them at historical timestamps via CoinGecko `/coins/{id}/market_chart/range` (permanently cached with `ttl_seconds = 0`), labeling rows with a slate **`Helius RPC + CG History`** pill.

---

## ASC 820 & LARV Methodology

`src/lib/valuation.ts` runs a pure, browser-safe 6-step deterministic priority classifier whose thresholds are canonicalized and hashed into a 16-character SHA-256 `policyHash`:

1. **Spam / Dust Quarantine:** Unwhitelisted holdings with `spotUsd < $100` and `usableDepthUsd < $5,000` are isolated into the **Quarantined Spam / Dust** tab (`larvUsd = 0`, excluded from main NAV).
2. **Locked / Vesting Override (UI Toggle):** Any holding toggled via **"Mark as Locked/Vesting (Level 3)"** is classified as **ASC 820 Level 3** with an explicit ASU 2023-08 sale-restriction disclosure note and configurable illiquidity discount (default `35%`).
3. **Illiquid Long-Tail Floor:** Unpriced assets (`larvUsd = 0`) or holdings with `usableDepthUsd < $10,000` fall to **ASC 820 Level 3** with an `85%` haircut floor (`larvUsd = 0.15 × spotUsd`).
4. **Off-Hours Tokenized US Equity Rule (`src/lib/market-hours.ts`):** Tokenized US equities (`TSLAx`, `SPYx`, `AAPLx`, `NVDAx`, `QQQx`, `METAx`, `AMZNx`, `MSTRx`, Backpack `NVDA`) automatically downgrade from **Level 1 → Level 2** outside **09:30–16:00 ET**, on weekends, and on all 10 **2026 NYSE holidays**, applying a baseline off-hours spread + pool-depth haircut.
5. **Thin Depth or Anomalous Print Rule:** If `anomalousTradeRatio > 5%`, `spotUsd / usableDepthUsd > 20%`, or `spotUsd / cleanVol24hUsd > 10%`, the holding is classified as **ASC 820 Level 2** with:
   $$\text{haircut} = \min\!\left(0.95,\ \frac{\text{spotUsd}}{2 \times \text{effectiveDepthUsd}} + 0.5 \times \text{anomalousTradeRatio}\right), \quad \text{LARV} = \text{spotUsd} \times (1 - \text{haircut})$$
6. **Active Principal Market:** All remaining liquid holdings receive **ASC 820 Level 1** with `0%` haircut (`LARV = spotUsd`).

---

## Mainnet Solana Memo Attestation & 1-Byte Tamper Verification

1. **Privacy-Preserving Salted Merkle Tree (`src/lib/merkle.ts`):** Each holding, quarantined dust entry, and LP summary is canonically serialized (sorted keys), salted with a per-leaf 32-byte random hex nonce (`sha256(nonce + ":" + canonicalJson)`), and combined into a binary SHA-256 Merkle tree. Only the 64-char `merkle_root`, aggregate `spot_usd` / `larv_usd`, `period_id`, and `policy_hash` are published onchain (`< 260` bytes); the full `fairbook-audit-proof.json` stays local.
2. **Read-Only Mainnet Memo (`src/lib/memo.ts`):** Connecting Phantom, Solflare, or Backpack and clicking **Attest on Solana Mainnet** builds a single-instruction **Solana Memo Program** (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`) transaction (~0.000005 SOL network fee) and automatically downloads `fairbook-audit-proof.json`.
3. **Browser Verification (`/verify/[txSig]` or `/verify/demo`):**
   - Open `/verify/demo` (or your confirmed `/verify/<txSig>` link).
   - Drop `fairbook-audit-proof.json` into the verifier (auto-loaded on `/verify/demo`).
   - Browser Web Crypto (`crypto.subtle.digest('SHA-256', ...)`) recomputes every salted leaf and confirms **`VERIFIED (Merkle Root Match)`**.
   - Click **Simulate 1-Byte Tamper (+$0.01)** to mutate a single holding's Spot USD by one cent and watch the banner flip instantaneously to **`TAMPER DETECTED (Merkle Root Mismatch)`**.

---

## Security, Zero Fund Custody & Disclaimer

- **Zero Secrets in Git:** `COINGECKO_API_KEY` and `HELIUS_API_KEY` live strictly in `.env.local` (gitignored). Run `npm run check:secrets` before committing.
- **Zero Fund Custody:** Fairbook only ever requests wallet signatures for a read-only `spl-memo` instruction (`isSigner: true, isWritable: false`). It never requests SPL token approvals, delegate authority, or fund transfers.
- **Accounting Disclaimer:** *Fairbook is an audit-preparation and valuation-analytics tool, not a CPA firm or formal audit opinion.*

---

## P2 Roadmap (Post-Hackathon)

- **CoinGecko Webhooks (`cg.coin.price.moved` / `cg.coin.info.updated`):** Real-time covenant breach and liquidity-cliff alerting once webhook access is enabled on the Analyst tier.
- **Anchor `NavRegistry` PDA:** Composable onchain NAV registry for DeFi lending protocols and DAO governance checks.
- **Automated Lockup Indexing:** Direct Streamflow & Squads vesting-contract indexing to pre-populate Level 3 lock toggles.
- **x402 Auditor Verification API:** Metered ($0.005 USDC) machine-to-machine proof verification endpoint for AI audit agents.
