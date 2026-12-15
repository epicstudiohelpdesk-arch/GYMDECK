import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, X, AlertTriangle } from 'lucide-react';

export type BannerTone = 'error' | 'warning' | 'success' | 'info';

export interface BannerProps {
  tone?: BannerTone;
  title?: string;
  children: React.ReactNode;
  onDismiss?: () => void;
  action?: React.ReactNode;
  className?: string;
}

const BANNER_STYLES: Record<BannerTone, string> = {
  error: 'border-red-200 bg-red-50/90 text-red-900',
  warning: 'border-amber-200 bg-amber-50/90 text-amber-900',
  success: 'border-emerald-200 bg-emerald-50/90 text-emerald-900',
  info: 'border-sky-200 bg-sky-50/90 text-sky-900',
};

const BANNER_ICON: Record<BannerTone, React.ReactNode> = {
  error: <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />,
  warning: <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />,
  success: <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />,
  info: <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />,
};

export function Banner({
  tone = 'info',
  title,
  children,
  onDismiss,
  action,
  className = '',
}: BannerProps) {
  return (
    <div
      role="alert"
      className={`rounded-xl border px-4 py-3 text-xs flex items-start justify-between gap-3 ${BANNER_STYLES[tone]} ${className}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        {BANNER_ICON[tone]}
        <div className="min-w-0">
          {title && <div className="font-bold mb-0.5">{title}</div>}
          <div className="leading-relaxed">{children}</div>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {action}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-md p-1 opacity-70 hover:opacity-100 hover:bg-black/5 transition"
            aria-label="Dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className = '' }: EmptyStateProps) {
  return (
    <div
      className={`rounded-xl border border-dashed border-central-border-strong bg-central-surface-subtle/60 px-6 py-10 text-center ${className}`}
    >
      {icon && (
        <div className="w-11 h-11 rounded-xl bg-white border border-central-border shadow-xs flex items-center justify-center text-central-muted mx-auto mb-3">
          {icon}
        </div>
      )}
      <div className="text-sm font-bold text-central-ink">{title}</div>
      {description && (
        <p className="text-xs text-central-muted mt-1 max-w-md mx-auto leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-slate-200/80 ${className}`} />;
}

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-lg',
  children,
  footer,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-central-obsidian/70 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidthClass} rounded-2xl bg-white border border-central-border shadow-modal overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-central-border bg-central-surface-subtle/60">
          <div>
            <h3 className="text-sm font-bold text-central-ink tracking-tight">{title}</h3>
            {subtitle && <p className="text-xs text-central-muted mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-central-muted hover:text-central-ink hover:bg-slate-200/60 transition"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 max-h-[75vh] overflow-y-auto">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-central-border bg-central-surface-subtle/60 flex items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
