import React from 'react';

export type BadgeTone =
  | 'neutral'
  | 'accent'
  | 'emerald'
  | 'amber'
  | 'red'
  | 'blue'
  | 'purple'
  | 'obsidian';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  dot?: boolean;
  mono?: boolean;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200/80',
  accent: 'bg-orange-50 text-central-accent border-orange-200/80',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  amber: 'bg-amber-50 text-amber-800 border-amber-200/80',
  red: 'bg-red-50 text-red-700 border-red-200/80',
  blue: 'bg-sky-50 text-sky-700 border-sky-200/80',
  purple: 'bg-violet-50 text-violet-700 border-violet-200/80',
  obsidian: 'bg-central-obsidian text-white border-central-obsidian-border',
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-slate-500',
  accent: 'bg-central-accent',
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  red: 'bg-red-500',
  blue: 'bg-sky-500',
  purple: 'bg-violet-500',
  obsidian: 'bg-emerald-400',
};

export function Badge({
  tone = 'neutral',
  dot = false,
  mono = false,
  className = '',
  children,
  ...rest
}: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold leading-4 tracking-tight whitespace-nowrap',
        mono ? 'font-mono' : '',
        TONE_CLASSES[tone],
        className,
      ].join(' ')}
      {...rest}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${DOT_CLASSES[tone]}`} />}
      {children}
    </span>
  );
}
