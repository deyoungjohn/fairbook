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

function assertServerSide(): void {
  if (typeof window !== 'undefined') {
    throw new Error('src/lib/helius.ts is server-only and cannot run in the browser.');
  }
}

function getHeliusRpcUrl(overrideKey?: string): string {
  const apiKey = overrideKey ?? process.env.HELIUS_API_KEY;
  if (!apiKey || apiKey.trim() === '') {
    throw new MissingProviderKeyError(
      'Helius',
      'Missing HELIUS_API_KEY environment variable.',
    );
  }
  return `https://mainnet.helius-rpc.com/?api-key=${encodeURIComponent(apiKey.trim())}`;
}

export function validateSolanaAddress(address: string): PublicKey {
  return new PublicKey(address);
}

function resolveTokenProgram(programId?: string): TokenProgramType {
  return programId === TOKEN_2022_PROGRAM_ID ? 'token-2022' : 'spl-token';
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
      const name =
        equityMeta?.name ??
        item.content?.metadata?.name ??
        symbol;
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

/**
 * Typed stub for Phase 3 DEX-fallback LP transaction parsing via Helius Enhanced Transactions.
 * Full implementation lands in Phase 3 (`feat/phase-3-lp-reconciler`).
 */
export async function parseHeliusLpTransactions(
  walletAddress: string,
  poolAddress: string,
  options: HeliusClientOptions = {},
): Promise<Array<Omit<NormalizedLpEvent, 'totalUsdValue' | 'pricingSource'> & {
  tokenACgId: string;
  tokenBCgId: string;
}>> {
  assertServerSide();
  void options;
  validateSolanaAddress(walletAddress);
  validateSolanaAddress(poolAddress);
  return [];
}
