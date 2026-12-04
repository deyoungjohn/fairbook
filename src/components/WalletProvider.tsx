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

export type SupportedWalletName = 'Phantom' | 'Solflare' | 'Backpack';

interface InjectedSolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  isBackpack?: boolean;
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
  if (name === 'Phantom') {
    if (window.phantom?.solana) return window.phantom.solana;
    if (window.solana?.isPhantom) return window.solana;
    return null;
  }
  if (name === 'Solflare') {
    return window.solflare ?? null;
  }
  if (name === 'Backpack') {
    return window.backpack?.solana ?? null;
  }
  return null;
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [walletName, setWalletName] = useState<SupportedWalletName | null>(null);
  const [publicKey, setPublicKey] = useState<PublicKey | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [availableWallets, setAvailableWallets] = useState<SupportedWalletName[]>([]);

  useEffect(() => {
    const detected: SupportedWalletName[] = [];
    if (getInjectedProvider('Phantom')) detected.push('Phantom');
    if (getInjectedProvider('Solflare')) detected.push('Solflare');
    if (getInjectedProvider('Backpack')) detected.push('Backpack');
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
        throw new Error('Connect Phantom, Solflare, or Backpack first.');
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (connected && publicKey) {
    const addr = publicKey.toBase58();
    return (
      <div className="flex items-center gap-2">
        <span className="rounded-full border border-[#057bfc]/25 bg-[#f5f8ff] px-3 py-1 font-mono text-xs text-[#057bfc] dark:border-[#057bfc]/40 dark:bg-[#161f31] dark:text-[#057bfc]">
          {walletName}: {addr.slice(0, 4)}...{addr.slice(-4)}
        </span>
        <button
          type="button"
          onClick={() => disconnect()}
          className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-500"
        >
          Disconnect
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        disabled={connecting}
        onClick={() => setMenuOpen((o) => !o)}
        className="whitespace-nowrap rounded-full bg-[#057bfc] px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#2467fd] disabled:opacity-50"
      >
        {connecting ? 'Connecting...' : 'Connect Wallet'}
      </button>

      {menuOpen && (
        <div className="absolute bottom-full left-0 z-30 mb-2 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-[#111827]">
          <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Solana Wallets (Memo Only)
          </div>
          {(['Phantom', 'Solflare', 'Backpack'] as SupportedWalletName[]).map((name) => {
            const installed = availableWallets.includes(name);
            return (
              <button
                key={name}
                type="button"
                onClick={async () => {
                  setError(null);
                  try {
                    await connect(name);
                    setMenuOpen(false);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Connection failed');
                  }
                }}
                className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-[#f5f8ff] dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <span>{name}</span>
                <span
                  className={
                    installed
                      ? 'text-[#057bfc] dark:text-[#057bfc]'
                      : 'text-slate-400 dark:text-slate-500'
                  }
                >
                  {installed ? 'Detected' : 'Install'}
                </span>
              </button>
            );
          })}
          {error && <p className="mt-1 px-2 text-[11px] text-rose-600 dark:text-rose-400">{error}</p>}
        </div>
      )}
    </div>
  );
}
