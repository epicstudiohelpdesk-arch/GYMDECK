import React from 'react';

export type StatTone = 'default' | 'accent' | 'emerald' | 'amber' | 'red' | 'blue' | 'obsidian';

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: StatTone;
  compact?: boolean;
  trend?: {
    label: string;
    positive?: boolean;
  };
  className?: string;
  onClick?: () => void;
}

const ACCENT_BAR: Record<StatTone, string> = {
  default: 'bg-slate-900',
  accent: 'bg-central-accent',
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  red: 'bg-red-500',
  blue: 'bg-sky-500',
  obsidian: 'bg-central-accent',
};

const ICON_BG: Record<StatTone, string> = {
  default: 'bg-slate-100 text-slate-700',
  accent: 'bg-orange-50 text-central-accent',
  emerald: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-700',
  red: 'bg-red-50 text-red-700',
  blue: 'bg-sky-50 text-sky-700',
  obsidian: 'bg-white/10 text-white',
};

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'default',
  compact = false,
  trend,
  className = '',
  onClick,
}: StatCardProps) {
  const isObsidian = tone === 'obsidian';

  return (
    <div
      onClick={onClick}
      className={[
        'relative overflow-hidden rounded-xl border transition-all duration-150',
        compact ? 'px-3.5 py-3' : 'p-4',
        isObsidian
          ? 'bg-central-obsidian border-central-obsidian-border text-white shadow-card'
          : 'bg-white border-central-border text-central-ink shadow-card',
        onClick ? 'cursor-pointer hover:shadow-card-hover hover:-translate-y-[1px]' : '',
        className,
      ].join(' ')}
    >
      <div className={`absolute inset-x-0 top-0 h-[3px] ${ACCENT_BAR[tone]}`} />
      <div className="flex items-start justify-between gap-2.5 pt-0.5">
        <div className="min-w-0">
          <div
            className={`text-[10px] font-bold uppercase tracking-[0.09em] truncate ${
              isObsidian ? 'text-slate-400' : 'text-central-muted'
            }`}
          >
            {label}
          </div>
          <div
            className={`mt-1.5 font-extrabold tracking-tight tabular-nums leading-none ${
              compact ? 'text-lg sm:text-xl' : 'text-2xl'
            }`}
          >
            {value}
          </div>
        </div>
        {icon && (
          <div
            className={`${compact ? 'w-7 h-7' : 'w-9 h-9'} rounded-lg flex items-center justify-center shrink-0 ${ICON_BG[tone]}`}
          >
            {icon}
          </div>
        )}
      </div>
      {(hint || trend) && (
        <div className={`${compact ? 'mt-2' : 'mt-3'} flex items-center justify-between gap-2 text-[11px]`}>
          {hint && (
            <span className={isObsidian ? 'text-slate-400 truncate' : 'text-central-muted truncate'}>
              {hint}
            </span>
          )}
          {trend && (
            <span
              className={`font-semibold tabular-nums shrink-0 ${
                trend.positive === true
                  ? 'text-emerald-600'
                  : trend.positive === false
                    ? 'text-red-600'
                    : isObsidian
                      ? 'text-slate-300'
                      : 'text-central-ink'
              }`}
            >
              {trend.label}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
