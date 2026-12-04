'use client';

/* eslint-disable @next/next/no-img-element */

interface BrandMarkProps {
  forceWhite?: boolean;
  size?: 'sm' | 'md';
}

export function BrandMark({ forceWhite = false, size = 'md' }: BrandMarkProps) {
  const imgClass = size === 'sm' ? 'h-5 w-auto' : 'h-6 w-auto';
  const textClass =
    size === 'sm'
      ? 'text-base font-semibold tracking-tight'
      : 'text-lg font-semibold tracking-tight';

  if (forceWhite) {
    return (
      <span className="inline-flex items-center gap-2.5 text-white">
        <img src="/fairbook-white.svg" alt="Fairbook" className={imgClass} />
        <span className={textClass}>Fairbook</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-2.5 text-slate-900 dark:text-white">
      <img src="/fairbook-black.svg" alt="Fairbook" className={`${imgClass} block dark:hidden`} />
      <img src="/fairbook-white.svg" alt="Fairbook" className={`${imgClass} hidden dark:block`} />
      <span className={textClass}>Fairbook</span>
    </span>
  );
}
