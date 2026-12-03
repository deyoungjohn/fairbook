import { PublicKey } from '@solana/web3.js';
import tokenizedEquities from '@/data/tokenized-equities.json';
import { MissingProviderKeyError } from '@/lib/coingecko';
import type {
  NormalizedLpEvent,
  TokenHoldingRaw,
  TokenProgramType,
  TokenizedEquityEntry,
} from '@/lib/types';

export const WRAPPED_SOL_MINT = 'So11111111111111111111111111111111111111112';
export const TOKEN_2022_PROGRAM_ID = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';

const TOKENIZED_EQUITY_MINTS = new Map<string, TokenizedEquityEntry>(
  (tokenizedEquities as TokenizedEquityEntry[]).map((entry) => [entry.mint, entry]),
);

const CORE_MINT_METADATA = new Map<string, { symbol: string; coingeckoId: string }>([
  [WRAPPED_SOL_MINT, { symbol: 'SOL', coingeckoId: 'solana' }],
  ['EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', { symbol: 'USDC', coingeckoId: 'usd-coin' }],
  ['Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', { symbol: 'USDT', coingeckoId: 'tether' }],
  ['mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So', { symbol: 'mSOL', coingeckoId: 'msol' }],
  ['J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn', { symbol: 'JitoSOL', coingeckoId: 'jito-staked-sol' }],
  ['JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', { symbol: 'JUP', coingeckoId: 'jupiter-exchange-solana' }],
  ['DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', { symbol: 'BONK', coingeckoId: 'bonk' }],
  ['4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R', { symbol: 'RAY', coingeckoId: 'raydium' }],
  ['orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE', { symbol: 'ORCA', coingeckoId: 'orca' }],
  ['MNDEFzGvMt87ueuHvVU9VcTqsAP5b3fTGPsHuuPA5ey', { symbol: 'MNDE', coingeckoId: 'marinade' }],
  ['jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL', { symbol: 'JTO', coingeckoId: 'jito-governance-token' }],
]);

export class HeliusApiError extends Error {
  readonly status: number;
  constructor(status: number, message?: string) {
    super(message ?? `Helius DAS API returned HTTP ${status}`);
    this.name = 'HeliusApiError';
    this.status = status;
  }
}

export interface HeliusClientOptions {
  apiKey?: string;
  fetchFn?: typeof fetch;
  maxPages?: number;
  pageLimit?: number;
}

interface HeliusDasAsset {
  id: string;
  interface?: string;
  content?: {
    metadata?: {
      name?: string;
      symbol?: string;
    };
  };
  token_info?: {
    symbol?: string;
    balance?: number | string;
    decimals?: number;
    token_program?: string;
  };
}

interface HeliusDasResponse {
  error?: {
    code?: number;
    message?: string;
  };
  result?: {
    total?: number;
    limit?: number;
    page?: number;
    items?: HeliusDasAsset[];
    nativeBalance?: {
      lamports?: number;
    };
  };
}

interface HeliusTokenTransfer {
  fromUserAccount?: string;
  toUserAccount?: string;
  mint?: string;
  tokenAmount?: number;
  symbol?: string;
}

interface HeliusEnhancedTx {
  signature?: string;
  timestamp?: number;
  type?: string;
  accountData?: Array<{ account?: string }>;
  instructions?: Array<{ accounts?: string[] }>;
  tokenTransfers?: HeliusTokenTransfer[];
}

export type HeliusParsedLpEvent = Omit<NormalizedLpEvent, 'totalUsdValue' | 'pricingSource'> & {
  tokenACgId: string;
  tokenBCgId: string;
};

function assertServerSide(): void {
  if (typeof window !== 'undefined') {
    throw new Error('src/lib/helius.ts is server-only and cannot run in the browser.');
  }
}

function getApiKey(overrideKey?: string): string {
  const apiKey = overrideKey ?? process.env.HELIUS_API_KEY;
  if (!apiKey || apiKey.trim() === '') {
    throw new MissingProviderKeyError(
      'Helius',
      'Missing HELIUS_API_KEY environment variable.',
    );
  }
  return apiKey.trim();
}

function getHeliusRpcUrl(overrideKey?: string): string {
  const apiKey = getApiKey(overrideKey);
  return `https://mainnet.helius-rpc.com/?api-key=${encodeURIComponent(apiKey)}`;
}

export function validateSolanaAddress(address: string): PublicKey {
  return new PublicKey(address);
}

function resolveTokenProgram(programId?: string): TokenProgramType {
  return programId === TOKEN_2022_PROGRAM_ID ? 'token-2022' : 'spl-token';
}

function resolveMintInfo(mint: string, transferSymbol?: string): { symbol: string; coingeckoId: string } {
  const equity = TOKENIZED_EQUITY_MINTS.get(mint);
  if (equity) {
    return { symbol: equity.symbol, coingeckoId: equity.coingeckoId };
  }
  const core = CORE_MINT_METADATA.get(mint);
  if (core) {
    return core;
  }
  return {
    symbol: transferSymbol ?? mint.slice(0, 6),
    coingeckoId: '',
  };
}

/**
 * Fetch native SOL, SPL Token, and Token-2022 holdings for a Solana wallet
 * via Helius DAS `getAssetsByOwner`.
 */
export async function fetchWalletHoldings(
  walletAddress: string,
  options: HeliusClientOptions = {},
): Promise<TokenHoldingRaw[]> {
  assertServerSide();
  const pubkey = validateSolanaAddress(walletAddress);
  const rpcUrl = getHeliusRpcUrl(options.apiKey);
  const fetchFn = options.fetchFn ?? fetch;
  const maxPages = options.maxPages ?? 10;
  const pageLimit = options.pageLimit ?? 1000;

  const holdingsByMint = new Map<string, TokenHoldingRaw>();

  for (let page = 1; page <= maxPages; page++) {
    const response = await fetchFn(rpcUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: `fairbook-das-${page}`,
        method: 'getAssetsByOwner',
        params: {
          ownerAddress: pubkey.toBase58(),
          page,
          limit: pageLimit,
          displayOptions: {
            showFungible: true,
            showNativeBalance: page === 1,
          },
        },
      }),
      cache: 'no-store',
    });

    if (!response.ok) {
      throw new HeliusApiError(response.status);
    }

    const payload = (await response.json()) as HeliusDasResponse;
    if (payload.error) {
      throw new HeliusApiError(
        502,
        `Helius DAS RPC error ${payload.error.code ?? ''}: ${payload.error.message ?? 'Unknown error'}`,
      );
    }

    const result = payload.result;
    if (!result) {
      break;
    }

    if (page === 1 && result.nativeBalance?.lamports && result.nativeBalance.lamports > 0) {
      const solUiAmount = result.nativeBalance.lamports / 1e9;
      holdingsByMint.set(WRAPPED_SOL_MINT, {
        mint: WRAPPED_SOL_MINT,
        symbol: 'SOL',
        name: 'Solana',
        decimals: 9,
        uiAmount: solUiAmount,
        tokenProgram: 'spl-token',
        isTokenizedEquity: false,
      });
    }

    const items = result.items ?? [];
    for (const item of items) {
      const isFungible =
        item.interface === 'FungibleToken' ||
        item.interface === 'FungibleAsset' ||
        Boolean(item.token_info);
      if (!isFungible || !item.token_info) {
        continue;
      }

      const decimals = Number(item.token_info.decimals ?? 0);
      const rawBalance = Number(item.token_info.balance ?? 0);
      if (!Number.isFinite(rawBalance) || rawBalance <= 0) {
        continue;
      }

      const uiAmount = rawBalance / 10 ** decimals;
      if (!Number.isFinite(uiAmount) || uiAmount <= 0) {
        continue;
      }

      const mint = item.id;
      const equityMeta = TOKENIZED_EQUITY_MINTS.get(mint);
      const symbol =
        equityMeta?.symbol ??
        item.token_info.symbol ??
        item.content?.metadata?.symbol ??
        mint.slice(0, 6);
      const name = equityMeta?.name ?? item.content?.metadata?.name ?? symbol;
      const tokenProgram = resolveTokenProgram(item.token_info.token_program);

      const existing = holdingsByMint.get(mint);
      if (existing) {
        existing.uiAmount += uiAmount;
      } else {
        holdingsByMint.set(mint, {
          mint,
          symbol,
          name,
          decimals,
          uiAmount,
          tokenProgram,
          isTokenizedEquity: Boolean(equityMeta),
        });
      }
    }

    if (items.length < pageLimit) {
      break;
    }
  }

  return Array.from(holdingsByMint.values());
}

function txInteractsWithPool(tx: HeliusEnhancedTx, poolAddress: string): boolean {
  if (tx.accountData?.some((entry) => entry.account === poolAddress)) {
    return true;
  }
  if (tx.instructions?.some((ix) => ix.accounts?.includes(poolAddress))) {
    return true;
  }
  if (
    tx.tokenTransfers?.some(
      (tt) => tt.fromUserAccount === poolAddress || tt.toUserAccount === poolAddress,
    )
  ) {
    return true;
  }
  return false;
}

function aggregateTransfersByMint(
  transfers: HeliusTokenTransfer[],
): Array<{ mint: string; amount: number; symbol?: string }> {
  const byMint = new Map<string, { mint: string; amount: number; symbol?: string }>();
  for (const t of transfers) {
    const mint = t.mint;
    const amount = Number(t.tokenAmount ?? 0);
    if (!mint || !Number.isFinite(amount) || amount <= 0) continue;
    const existing = byMint.get(mint);
    if (existing) {
      existing.amount += amount;
    } else {
      byMint.set(mint, { mint, amount, symbol: t.symbol });
    }
  }
  return Array.from(byMint.values());
}

/**
 * Parse LP deposit (`add`) and withdrawal (`remove`) events for a specific pool
 * from Helius Enhanced Transactions (`GET /v0/addresses/{wallet}/transactions`).
 * Used as the fallback for Raydium, Orca, Meteora DLMM v1, and pre-May 2026 pools.
 */
export async function parseHeliusLpTransactions(
  walletAddress: string,
  poolAddress: string,
  options: HeliusClientOptions = {},
): Promise<HeliusParsedLpEvent[]> {
  assertServerSide();
  const walletPubkey = validateSolanaAddress(walletAddress).toBase58();
  const poolPubkey = validateSolanaAddress(poolAddress).toBase58();
  const apiKey = getApiKey(options.apiKey);
  const fetchFn = options.fetchFn ?? fetch;

  const url = `https://api.helius.xyz/v0/addresses/${encodeURIComponent(
    walletPubkey,
  )}/transactions?api-key=${encodeURIComponent(apiKey)}&limit=100`;

  const response = await fetchFn(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new HeliusApiError(response.status);
  }

  const txs = (await response.json()) as HeliusEnhancedTx[];
  if (!Array.isArray(txs)) {
    return [];
  }

  const events: HeliusParsedLpEvent[] = [];

  for (const tx of txs) {
    if (!tx.signature || typeof tx.timestamp !== 'number') continue;
    if (!txInteractsWithPool(tx, poolPubkey)) continue;

    const transfers = tx.tokenTransfers ?? [];
    const outgoing = aggregateTransfersByMint(
      transfers.filter((t) => t.fromUserAccount === walletPubkey),
    );
    const incoming = aggregateTransfersByMint(
      transfers.filter((t) => t.toUserAccount === walletPubkey),
    );

    const txType = (tx.type ?? '').toUpperCase();
    let kind: 'add' | 'remove' | null = null;
    let legs: Array<{ mint: string; amount: number; symbol?: string }> = [];

    if (txType === 'ADD_LIQUIDITY') {
      kind = 'add';
      legs = outgoing;
    } else if (txType === 'REMOVE_LIQUIDITY' || txType === 'WITHDRAW_LIQUIDITY') {
      kind = 'remove';
      legs = incoming;
    } else if (outgoing.length >= 2 && incoming.length < 2) {
      kind = 'add';
      legs = outgoing;
    } else if (incoming.length >= 2 && outgoing.length < 2) {
      kind = 'remove';
      legs = incoming;
    }

    if (!kind || legs.length === 0) continue;

    const legA = legs[0];
    const legB = legs[1];
    const infoA = resolveMintInfo(legA.mint, legA.symbol);
    const infoB = legB
      ? resolveMintInfo(legB.mint, legB.symbol)
      : { symbol: 'UNKNOWN', coingeckoId: '' };

    events.push({
      txHash: tx.signature,
      timestamp: tx.timestamp,
      kind,
      tokenASymbol: infoA.symbol,
      tokenAAmount: legA.amount,
      tokenBSymbol: infoB.symbol,
      tokenBAmount: legB ? legB.amount : 0,
      tokenACgId: infoA.coingeckoId,
      tokenBCgId: infoB.coingeckoId,
    });
  }

  events.sort((a, b) => a.timestamp - b.timestamp);
  return events;
}
