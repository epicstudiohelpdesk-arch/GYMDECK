import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'xs' | 'sm' | 'md' | 'lg';
  interactive?: boolean;
  obsidian?: boolean;
}

const PADDING_MAP = {
  none: '',
  xs: 'p-3',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export function Card({
  padding = 'md',
  interactive = false,
  obsidian = false,
  className = '',
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={[
        'rounded-xl border transition-all duration-150',
        obsidian
          ? 'bg-central-obsidian border-central-obsidian-border text-white shadow-card'
          : 'bg-white border-central-border shadow-card',
        interactive ? 'hover:shadow-card-hover hover:border-central-border-strong' : '',
        PADDING_MAP[padding],
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </div>
  );
}

export interface CardHeaderProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}

export function CardHeader({ title, subtitle, actions, icon, className = '' }: CardHeaderProps) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-3 ${className}`}>
      <div className="flex items-start gap-3 min-w-0">
        {icon && (
          <div className="w-8 h-8 rounded-lg bg-central-surface-subtle border border-central-border flex items-center justify-center text-central-ink shrink-0">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-central-ink tracking-tight leading-snug">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-central-muted mt-0.5 leading-relaxed">{subtitle}</p>
          )}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export interface ExpandableCardProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  summaryRight?: React.ReactNode;
  actions?: React.ReactNode;
  defaultExpanded?: boolean;
  expanded?: boolean;
  onToggle?: (nextExpanded: boolean) => void;
  compact?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function ExpandableCard({
  title,
  subtitle,
  icon,
  badge,
  summaryRight,
  actions,
  defaultExpanded = false,
  expanded: controlledExpanded,
  onToggle,
  compact = true,
  children,
  className = '',
}: ExpandableCardProps) {
  const [internalExpanded, setInternalExpanded] = useState(defaultExpanded);
  const isExpanded = controlledExpanded !== undefined ? controlledExpanded : internalExpanded;

  const toggle = () => {
    const next = !isExpanded;
    if (controlledExpanded === undefined) setInternalExpanded(next);
    onToggle?.(next);
  };

  return (
    <div
      className={[
        'rounded-xl border border-central-border bg-white shadow-card transition-all duration-150 overflow-hidden',
        isExpanded ? 'border-central-border-strong shadow-card-hover' : 'hover:border-central-border-strong',
        className,
      ].join(' ')}
    >
      <div
        role="button"
        tabIndex={0}
        aria-expanded={isExpanded}
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggle();
          }
        }}
        className={`flex flex-wrap items-center justify-between gap-3 cursor-pointer select-none transition-colors hover:bg-central-surface-subtle/60 ${
          compact ? 'px-4 py-3' : 'px-5 py-4'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {icon && (
            <div className="w-8 h-8 rounded-lg bg-central-obsidian text-white flex items-center justify-center shrink-0">
              {icon}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs sm:text-sm font-bold text-central-ink tracking-tight truncate">
                {title}
              </span>
              {badge}
            </div>
            {subtitle && (
              <div className="text-[11px] text-central-muted truncate mt-0.5">{subtitle}</div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0" onClick={(e) => e.stopPropagation()}>
          {summaryRight}
          {actions}
          <button
            type="button"
            onClick={toggle}
            aria-label={isExpanded ? 'Collapse section' : 'Expand section'}
            className="w-7 h-7 rounded-lg border border-central-border bg-white text-central-muted hover:text-central-ink hover:bg-central-surface-subtle inline-flex items-center justify-center transition"
          >
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                isExpanded ? 'rotate-180 text-central-accent' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {isExpanded && (
        <div
          className={`border-t border-central-border bg-white ${compact ? 'px-4 py-3.5' : 'p-5'}`}
        >
          {children}
        </div>
      )}
    </div>
  );
}

export interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  className?: string;
}

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  actions,
  className = '',
}: SectionHeaderProps) {
  return (
    <div className={`flex flex-wrap items-end justify-between gap-3 ${className}`}>
      <div>
        {eyebrow && (
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-central-accent mb-1">
            {eyebrow}
          </div>
        )}
        <h2 className="text-base font-bold text-central-ink tracking-tight">{title}</h2>
        {subtitle && <p className="text-xs text-central-muted mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
