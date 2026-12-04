'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Connection, PublicKey, Transaction } from '@solana/web3.js';

export type SupportedWalletName =
  | 'Phantom'
  | 'Solflare'
  | 'Backpack'
  | 'Coinbase Wallet'
  | 'Trust Wallet'
  | 'Glow'
  | 'Exodus'
  | 'OKX Wallet'
  | 'Bitget Wallet'
  | 'Magic Eden';

interface WalletMeta {
  name: SupportedWalletName;
  short: string;
  installUrl: string;
  accent: string;
}

export const WALLET_CATALOG: WalletMeta[] = [
  { name: 'Phantom', short: 'PH', installUrl: 'https://phantom.app/', accent: '#ab9ff2' },
  { name: 'Solflare', short: 'SF', installUrl: 'https://solflare.com/', accent: '#fc7227' },
  { name: 'Backpack', short: 'BP', installUrl: 'https://backpack.app/', accent: '#e33e3f' },
  { name: 'Coinbase Wallet', short: 'CB', installUrl: 'https://www.coinbase.com/wallet', accent: '#0052ff' },
  { name: 'Trust Wallet', short: 'TW', installUrl: 'https://trustwallet.com/', accent: '#0500ff' },
  { name: 'Glow', short: 'GL', installUrl: 'https://glow.app/', accent: '#f59e0b' },
  { name: 'Exodus', short: 'EX', installUrl: 'https://www.exodus.com/', accent: '#7c3aed' },
  { name: 'OKX Wallet', short: 'OKX', installUrl: 'https://www.okx.com/web3', accent: '#111111' },
  { name: 'Bitget Wallet', short: 'BG', installUrl: 'https://web3.bitget.com/', accent: '#00f0ff' },
  { name: 'Magic Eden', short: 'ME', installUrl: 'https://wallet.magiceden.io/', accent: '#e42575' },
];

interface InjectedSolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  isBackpack?: boolean;
  isCoinbaseWallet?: boolean;
  isTrust?: boolean;
  isGlow?: boolean;
  isExodus?: boolean;
  publicKey?: { toBase58(): string; toString(): string } | null;
  connect: () => Promise<{ publicKey?: { toBase58(): string; toString(): string } } | void>;
  disconnect?: () => Promise<void>;
  signAndSendTransaction?: (
    transaction: Transaction,
  ) => Promise<{ signature: string } | string>;
  signTransaction?: (transaction: Transaction) => Promise<Transaction>;
}

declare global {
  interface Window {
    phantom?: { solana?: InjectedSolanaProvider };
    solflare?: InjectedSolanaProvider;
    backpack?: { solana?: InjectedSolanaProvider };
    coinbaseSolana?: InjectedSolanaProvider;
    trustwallet?: { solana?: InjectedSolanaProvider };
    glowSolana?: InjectedSolanaProvider;
    exodus?: { solana?: InjectedSolanaProvider };
    okxwallet?: { solana?: InjectedSolanaProvider };
    bitkeep?: { solana?: InjectedSolanaProvider };
    magicEden?: { solana?: InjectedSolanaProvider };
    solana?: InjectedSolanaProvider;
  }
}

interface WalletContextValue {
  walletName: SupportedWalletName | null;
  publicKey: PublicKey | null;
  connected: boolean;
  connecting: boolean;
  availableWallets: SupportedWalletName[];
  connect: (providerName: SupportedWalletName) => Promise<void>;
  disconnect: () => Promise<void>;
  signAndSendTransaction: (tx: Transaction, connection: Connection) => Promise<string>;
}

const WalletContext = createContext<WalletContextValue | null>(null);

function getInjectedProvider(name: SupportedWalletName): InjectedSolanaProvider | null {
  if (typeof window === 'undefined') return null;
  switch (name) {
    case 'Phantom':
      return window.phantom?.solana ?? (window.solana?.isPhantom ? window.solana : null);
    case 'Solflare':
      return window.solflare ?? (window.solana?.isSolflare ? window.solana : null);
    case 'Backpack':
      return window.backpack?.solana ?? (window.solana?.isBackpack ? window.solana : null);
    case 'Coinbase Wallet':
      return window.coinbaseSolana ?? (window.solana?.isCoinbaseWallet ? window.solana : null);
    case 'Trust Wallet':
      return window.trustwallet?.solana ?? (window.solana?.isTrust ? window.solana : null);
    case 'Glow':
      return window.glowSolana ?? (window.solana?.isGlow ? window.solana : null);
    case 'Exodus':
      return window.exodus?.solana ?? (window.solana?.isExodus ? window.solana : null);
    case 'OKX Wallet':
      return window.okxwallet?.solana ?? null;
    case 'Bitget Wallet':
      return window.bitkeep?.solana ?? null;
    case 'Magic Eden':
      return window.magicEden?.solana ?? null;
    default:
      return null;
  }
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [walletName, setWalletName] = useState<SupportedWalletName | null>(null);
  const [publicKey, setPublicKey] = useState<PublicKey | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [availableWallets, setAvailableWallets] = useState<SupportedWalletName[]>([]);

  useEffect(() => {
    const detected = WALLET_CATALOG.filter((w) => Boolean(getInjectedProvider(w.name))).map(
      (w) => w.name,
    );
    setAvailableWallets(detected);
  }, []);

  const connect = useCallback(async (providerName: SupportedWalletName) => {
    const provider = getInjectedProvider(providerName);
    if (!provider) {
      throw new Error(`${providerName} browser extension was not detected.`);
    }
    setConnecting(true);
    try {
      const res = await provider.connect();
      const pkRaw = (res && 'publicKey' in res && res.publicKey) || provider.publicKey;
      if (!pkRaw) {
        throw new Error(`${providerName} did not return a public key.`);
      }
      setPublicKey(new PublicKey(pkRaw.toBase58()));
      setWalletName(providerName);
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    if (walletName) {
      const provider = getInjectedProvider(walletName);
      await provider?.disconnect?.().catch(() => undefined);
    }
    setWalletName(null);
    setPublicKey(null);
  }, [walletName]);

  const signAndSendTransaction = useCallback(
    async (tx: Transaction, connection: Connection): Promise<string> => {
      if (!walletName || !publicKey) {
        throw new Error('Connect a Solana wallet first.');
      }
      const provider = getInjectedProvider(walletName);
      if (!provider) {
        throw new Error(`${walletName} provider is no longer available.`);
      }

      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');
      tx.feePayer = publicKey;
      tx.recentBlockhash = blockhash;

      let signature: string;
      if (provider.signAndSendTransaction) {
        const res = await provider.signAndSendTransaction(tx);
        signature = typeof res === 'string' ? res : res.signature;
      } else if (provider.signTransaction) {
        const signed = await provider.signTransaction(tx);
        signature = await connection.sendRawTransaction(signed.serialize());
      } else {
        throw new Error(`${walletName} does not support transaction signing.`);
      }

      await connection.confirmTransaction(
        { signature, blockhash, lastValidBlockHeight },
        'confirmed',
      );
      return signature;
    },
    [walletName, publicKey],
  );

  const value = useMemo<WalletContextValue>(
    () => ({
      walletName,
      publicKey,
      connected: Boolean(publicKey),
      connecting,
      availableWallets,
      connect,
      disconnect,
      signAndSendTransaction,
    }),
    [
      walletName,
      publicKey,
      connecting,
      availableWallets,
      connect,
      disconnect,
      signAndSendTransaction,
    ],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useSolanaWallet(): WalletContextValue {
  const ctx = useContext(WalletContext);
  if (!ctx) {
    throw new Error('useSolanaWallet must be used inside <WalletProvider>.');
  }
  return ctx;
}

export function WalletHeaderButton() {
  const { walletName, publicKey, connected, connecting, availableWallets, connect, disconnect } =
    useSolanaWallet();
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const orderedWallets = useMemo(() => {
    return [...WALLET_CATALOG].sort((a, b) => {
      const aDetected = availableWallets.includes(a.name) ? 1 : 0;
      const bDetected = availableWallets.includes(b.name) ? 1 : 0;
      return bDetected - aDetected;
    });
  }, [availableWallets]);

  if (connected && publicKey) {
    const addr = publicKey.toBase58();
    return (
      <div className="flex items-center gap-2">
        <span className="rounded-full border border-[#057bfc]/30 bg-[#f5f8ff] px-3 py-1.5 text-xs font-medium text-[#057bfc] dark:border-[#057bfc]/40 dark:bg-[#0a0a0a]">
          {walletName}:{' '}
          <span className="font-mono">
            {addr.slice(0, 4)}...{addr.slice(-4)}
          </span>
        </span>
        <button
          type="button"
          onClick={() => disconnect()}
          className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900 dark:border-neutral-800 dark:bg-[#0a0a0a] dark:text-slate-300 dark:hover:border-neutral-700"
        >
          Disconnect
        </button>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        disabled={connecting}
        onClick={() => {
          setError(null);
          setModalOpen(true);
        }}
        className="whitespace-nowrap rounded-full bg-[#057bfc] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#2467fd] disabled:opacity-50"
      >
        {connecting ? 'Connecting...' : 'Connect Wallet'}
      </button>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wallet-modal-title"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-neutral-800 dark:bg-[#0a0a0a]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-neutral-800">
              <div>
                <h2
                  id="wallet-modal-title"
                  className="text-base font-semibold text-slate-900 dark:text-white"
                >
                  Connect a Solana Wallet
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
                  Zero fund custody · Read-only spl-memo attestation only
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close wallet modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-4">
              <div className="space-y-2">
                {orderedWallets.map((wallet) => {
                  const installed = availableWallets.includes(wallet.name);
                  return (
                    <div
                      key={wallet.name}
                      className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-[#f9f9f9] px-3.5 py-2.5 transition-colors hover:border-[#057bfc]/40 dark:border-neutral-800 dark:bg-black dark:hover:border-[#057bfc]/50"
                    >
                      <button
                        type="button"
                        disabled={connecting}
                        onClick={async () => {
                          setError(null);
                          if (!installed) {
                            window.open(wallet.installUrl, '_blank', 'noopener,noreferrer');
                            return;
                          }
                          try {
                            await connect(wallet.name);
                            setModalOpen(false);
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Connection failed');
                          }
                        }}
                        className="flex flex-1 items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
                            style={{ backgroundColor: wallet.accent }}
                          >
                            {wallet.short}
                          </span>
                          <div>
                            <div className="text-sm font-semibold text-slate-900 dark:text-white">
                              {wallet.name}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                              {installed ? 'Ready in browser' : 'Install extension'}
                            </div>
                          </div>
                        </div>

                        {installed ? (
                          <span className="rounded-full bg-[#057bfc]/10 px-2.5 py-1 text-xs font-semibold text-[#057bfc]">
                            Detected
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-slate-400 dark:text-neutral-500">
                            Install ↗
                          </span>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>

              {error && (
                <p className="mt-3 rounded-xl border border-rose-500/30 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                  {error}
                </p>
              )}
            </div>

            <div className="border-t border-slate-200/80 px-6 py-3 text-[11px] text-slate-500 dark:border-neutral-800 dark:text-neutral-500">
              Fairbook never requests token transfers or spending approvals.
            </div>
          </div>
        </div>
      )}
    </>
  );
}
