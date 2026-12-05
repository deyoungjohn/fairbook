'use client';

import { useId } from 'react';

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  ariaLabel?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Liquid Glass Toggle Switch
 * Translucent glass pill track with specular top highlight, #2a8ffa active fill,
 * glossy circular thumb, and spring-eased glide.
 */
export function Switch({
  checked,
  onChange,
  label,
  description,
  ariaLabel,
  disabled = false,
  size = 'md',
  className = '',
}: SwitchProps) {
  const id = useId();
  const isSmall = size === 'sm';

  const trackDims = isSmall ? 'h-6 w-11' : 'h-7 w-[52px]';
  const thumbDims = isSmall ? 'h-[18px] w-[18px]' : 'h-[22px] w-[22px]';
  const thumbTranslate = checked
    ? isSmall
      ? 'translate-x-[20px]'
      : 'translate-x-[24px]'
    : 'translate-x-[2px]';

  const control = (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label ? undefined : ariaLabel}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={`group relative inline-flex shrink-0 cursor-pointer items-center rounded-full border backdrop-blur-md transition-[background-color,border-color,box-shadow] duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a8ffa] focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:ring-offset-[#1f1f1f] ${trackDims} ${
        checked
          ? 'border-[#2a8ffa]/80 bg-gradient-to-b from-[#3da0ff] to-[#146fd6] shadow-[inset_0_1px_1px_rgba(255,255,255,0.55),0_2px_10px_rgba(42,143,250,0.4)]'
          : 'border-slate-300/90 bg-slate-200/85 shadow-[inset_0_1px_2px_rgba(15,23,42,0.12)] dark:border-white/25 dark:bg-white/[0.14] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.18)]'
      }`}
    >
      {/* Subtle glass specular sheen along top edge */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-1 top-0.5 h-1/2 rounded-full bg-gradient-to-b from-white/35 to-transparent"
      />
      {/* Glossy circular thumb */}
      <span
        aria-hidden="true"
        className={`pointer-events-none relative z-10 inline-block rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.28),0_0_0_0.5px_rgba(15,23,42,0.08),inset_0_1px_1px_rgba(255,255,255,1)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-active:scale-x-110 motion-reduce:transition-none ${thumbDims} ${thumbTranslate}`}
      />
    </button>
  );

  if (!label && !description) {
    return <span className={`inline-flex items-center ${className}`}>{control}</span>;
  }

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      {control}
      <label
        htmlFor={id}
        className={`select-none ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
      >
        {label && (
          <span className="block text-xs font-semibold text-slate-900 dark:text-white">
            {label}
          </span>
        )}
        {description && (
          <span className="block text-[11px] text-slate-600 dark:text-neutral-300">
            {description}
          </span>
        )}
      </label>
    </div>
  );
}
