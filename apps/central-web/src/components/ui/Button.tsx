import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'obsidian' | 'ghost' | 'danger' | 'outline';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-b from-[#FF6332] to-[#E64415] text-white border border-[#D43B0F] shadow-[0_1px_2px_rgba(244,81,30,0.35),inset_0_1px_0_rgba(255,255,255,0.22)] hover:from-[#FF7043] hover:to-[#F4511E] hover:shadow-[0_4px_12px_-2px_rgba(244,81,30,0.4)] focus-visible:ring-central-accent/40',
  obsidian:
    'bg-gradient-to-b from-[#182030] to-[#0B0F17] text-white border border-[#0B0F17] shadow-[0_1px_2px_rgba(11,15,23,0.3),inset_0_1px_0_rgba(255,255,255,0.12)] hover:from-[#222C42] hover:to-[#111827] hover:shadow-[0_4px_12px_-2px_rgba(11,15,23,0.35)] focus-visible:ring-central-obsidian/40',
  secondary:
    'bg-white text-central-ink border border-central-border shadow-[0_1px_2px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] hover:bg-central-surface-subtle hover:border-central-border-strong focus-visible:ring-central-ink/20',
  outline:
    'bg-white/60 text-central-ink border border-central-border-strong hover:bg-white hover:border-central-obsidian/50 focus-visible:ring-central-ink/20',
  ghost:
    'bg-transparent text-central-muted border border-transparent hover:text-central-ink hover:bg-slate-100/80 focus-visible:ring-central-ink/15',
  danger:
    'bg-gradient-to-b from-red-500 to-red-600 text-white border border-red-700 shadow-[0_1px_2px_rgba(220,38,38,0.25),inset_0_1px_0_rgba(255,255,255,0.2)] hover:from-red-600 hover:to-red-700 focus-visible:ring-red-500/40',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: 'h-7 px-2.5 text-[11px] rounded-lg gap-1',
  sm: 'h-8 px-3 text-xs rounded-xl gap-1.5',
  md: 'h-9 px-4 text-xs rounded-xl gap-2',
  lg: 'h-11 px-5 text-sm rounded-xl gap-2',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'secondary',
      size = 'md',
      loading = false,
      disabled,
      leftIcon,
      rightIcon,
      className = '',
      children,
      type = 'button',
      ...rest
    },
    ref,
  ) => {
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        className={[
          'group/btn inline-flex items-center justify-center font-bold tracking-tight transition-all duration-150',
          'hover:-translate-y-[0.5px] active:translate-y-[0.5px] active:scale-[0.985]',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1',
          'disabled:opacity-50 disabled:pointer-events-none select-none whitespace-nowrap',
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className,
        ].join(' ')}
        {...rest}
      >
        {loading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        ) : leftIcon ? (
          <span className="shrink-0 inline-flex items-center transition-transform duration-150 group-hover/btn:scale-105">
            {leftIcon}
          </span>
        ) : null}
        {children}
        {!loading && rightIcon ? (
          <span className="shrink-0 inline-flex items-center transition-transform duration-150 group-hover/btn:translate-x-[1px]">
            {rightIcon}
          </span>
        ) : null}
      </button>
    );
  },
);

Button.displayName = 'Button';
