'use client';

import { useCallback } from 'react';
import { flushSync } from 'react-dom';
import { useTheme } from '@/components/ThemeProvider';

export type ThemeToggleVariant = 'rectangle';
export type ThemeToggleStart = 'bottom-up';

export interface ThemeToggleProps {
  variant?: ThemeToggleVariant;
  start?: ThemeToggleStart;
  className?: string;
  iconClassName?: string;
  onHero?: boolean;
  labels?: Partial<{ switchToLight: string; switchToDark: string }>;
}

/**
 * Animated Theme Toggle (beUI rectangle variant, bottom-up View Transitions wipe).
 * Gracefully falls back to instant toggle when View Transitions or reduced motion apply.
 */
export function ThemeToggle({
  variant = 'rectangle',
  start = 'bottom-up',
  className = '',
  iconClassName = 'h-4 w-4',
  onHero = false,
  labels,
}: ThemeToggleProps) {
  const { theme, mounted, setTheme } = useTheme();
  const isDark = mounted && theme === 'dark';

  const handleToggle = useCallback(() => {
    const next = isDark ? 'light' : 'dark';
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };

    if (!reducedMotion && typeof doc.startViewTransition === 'function') {
      doc.startViewTransition(() => {
        flushSync(() => {
          setTheme(next);
        });
      });
      return;
    }

    setTheme(next);
  }, [isDark, setTheme]);

  const ariaLabel = isDark
    ? (labels?.switchToLight ?? 'Switch to light mode')
    : (labels?.switchToDark ?? 'Switch to dark mode');

  const baseTone = onHero
    ? 'border-white/25 bg-white/15 text-white hover:bg-white/25'
    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-neutral-800 dark:bg-[#111111] dark:text-slate-200 dark:hover:bg-slate-800';

  return (
    <button
      type="button"
      onClick={handleToggle}
      data-variant={variant}
      data-start={start}
      aria-label={ariaLabel}
      title={ariaLabel}
      className={`relative inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#057bfc] ${baseTone} ${className}`}
    >
      <span className="sr-only">{ariaLabel}</span>
      {isDark ? (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`${iconClassName} transition-transform duration-200 ease-out`}
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
      ) : (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`${iconClassName} transition-transform duration-200 ease-out`}
          aria-hidden="true"
        >
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      )}
    </button>
  );
}
