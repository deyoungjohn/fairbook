'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { useWalletModal } from '@solana/wallet-adapter-react-ui';

function truncateAddress(addr: string): string {
  return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
}

/**
 * 1-Click Connect Wallet button:
 * - Shows "Connect Wallet" when disconnected.
 * - Picking any wallet in the modal immediately calls connect() in one click
 *   instead of closing the modal and forcing a second click.
 */
export function ConnectWalletButton() {
  const { wallet, publicKey, connected, connecting, select, connect, disconnect } = useWallet();
  const { setVisible } = useWalletModal();
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const pendingConnectRef = useRef(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!pendingConnectRef.current || !wallet || connected || connecting) return;
    pendingConnectRef.current = false;
    connect().catch(() => {
      // User dismissed extension popup or adapter rejected; keep button ready
    });
  }, [wallet, connected, connecting, connect]);

  useEffect(() => {
    if (!menuOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  function handleOpenConnectModal() {
    pendingConnectRef.current = true;
    if (wallet && !connected) {
      select(null);
    }
    setVisible(true);
  }

  async function handleCopy() {
    if (!publicKey) return;
    try {
      await navigator.clipboard.writeText(publicKey.toBase58());
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failures
    }
  }

  if (connected && publicKey) {
    const addr = publicKey.toBase58();
    return (
      <div ref={menuRef} className="relative">
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#2a8ffa] px-4 font-mono text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#1b7ef0]"
        >
          <span className="h-2 w-2 rounded-full bg-emerald-300" aria-hidden="true" />
          <span>{truncateAddress(addr)}</span>
        </button>

        {menuOpen && (
          <div
            role="menu"
            className="absolute right-0 z-40 mt-2 w-48 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xl dark:border-neutral-800 dark:bg-black"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => void handleCopy()}
              className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-[#f5f8ff] dark:text-neutral-200 dark:hover:bg-neutral-900"
            >
              {copied ? 'Copied address' : 'Copy address'}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                handleOpenConnectModal();
              }}
              className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-[#f5f8ff] dark:text-neutral-200 dark:hover:bg-neutral-900"
            >
              Change wallet
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                void disconnect();
              }}
              className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15"
            >
              Disconnect
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleOpenConnectModal}
      disabled={connecting}
      className="inline-flex h-10 items-center gap-2 rounded-full bg-[#2a8ffa] px-5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#1b7ef0] disabled:opacity-60 sm:text-sm"
    >
      <span>{connecting ? 'Connecting...' : 'Connect Wallet'}</span>
    </button>
  );
}
