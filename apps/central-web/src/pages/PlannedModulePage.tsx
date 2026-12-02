import React from 'react';
import { Layers } from 'lucide-react';
import { CentralNavItem } from '../auth/permissions';

export const PlannedModulePage: React.FC<{ item: CentralNavItem }> = ({ item }) => {
  return (
    <div className="mx-auto max-w-2xl rounded-lg border border-central-border bg-central-surface p-8">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-slate-100 text-central-ink-muted">
          <Layers className="h-5 w-5" />
        </div>
        <div>
          <span className="inline-block rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-medium text-central-ink-muted">
            {item.plannedPhase} · Not Yet Implemented
          </span>
          <h2 className="mt-1 text-base font-semibold text-central-ink">{item.label}</h2>
        </div>
      </div>

      <p className="text-sm leading-relaxed text-central-ink-muted">{item.summary}</p>

      <div className="mt-6 rounded-md border border-central-border bg-slate-50 px-4 py-3 text-xs text-central-ink-subtle">
        This module is intentionally scoped for {item.plannedPhase} and does not display placeholder
        or fabricated metrics.
      </div>
    </div>
  );
};
