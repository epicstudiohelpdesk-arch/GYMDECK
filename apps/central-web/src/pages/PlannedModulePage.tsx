import { Layers, ShieldCheck } from 'lucide-react';
import { CentralNavItem } from '../auth/permissions';
import { Badge, Card, EmptyState } from '../components/ui';

interface PlannedModulePageProps {
  item: CentralNavItem;
}

export function PlannedModulePage({ item }: PlannedModulePageProps) {
  return (
    <Card padding="lg" className="max-w-3xl">
      <div className="flex items-start justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-central-obsidian text-white flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-central-accent">
              Module Roadmap
            </div>
            <h2 className="text-lg font-extrabold text-central-ink tracking-tight">
              {item.label}
            </h2>
          </div>
        </div>
        {item.plannedPhase && <Badge tone="amber">{item.plannedPhase}</Badge>}
      </div>

      <EmptyState
        icon={<ShieldCheck className="w-5 h-5" />}
        title="Module Scheduled for Upcoming Sprint"
        description={item.summary}
      />
    </Card>
  );
}
