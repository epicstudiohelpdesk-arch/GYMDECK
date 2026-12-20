import { useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { motion } from 'framer-motion';
import { TOPOLOGY_SCENARIOS } from '../data/ecosystemData';
import { ShieldSignalIcon } from './BrandIcons';

export function TopologySimulator() {
  const [scenarioId, setScenarioId] = useState(TOPOLOGY_SCENARIOS[0].id);
  const current = TOPOLOGY_SCENARIOS.find((s) => s.id === scenarioId) || TOPOLOGY_SCENARIOS[0];

  return (
    <motion.section
      className="eco-section"
      id="topology"
      aria-labelledby="topology-title"
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="topology-shell">
        <div className="topology-head">
          <div>
            <span className="eco-eyebrow">04 // LIVE SIGNAL PROPAGATION</span>
            <h2 id="topology-title" className="eco-heading">
              Instant cross-app sync.
            </h2>
          </div>

          <div className="topology-route-pill" role="status" aria-live="polite">
            <ShieldSignalIcon className="icon-18" />
            <span>{current.route}</span>
            <strong className="tabular">{current.latency}</strong>
          </div>
        </div>

        <Tabs.Root value={scenarioId} onValueChange={setScenarioId}>
          <Tabs.List className="radix-tabs-list" aria-label="Choose live ecosystem scenario">
            {TOPOLOGY_SCENARIOS.map((s) => (
              <Tabs.Trigger key={s.id} value={s.id} className="radix-tab-trigger">
                {s.label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>

          {TOPOLOGY_SCENARIOS.map((scenario) => (
            <Tabs.Content key={scenario.id} value={scenario.id} className="radix-tab-panel" style={{ marginTop: 20 }}>
              <div className="topology-steps-grid">
                {scenario.steps.map((step, idx) => (
                  <div key={`${scenario.id}-${step.stage}`} className="topology-step-card">
                    <div className="step-meta">
                      <span>{step.stage}</span>
                      <b className="step-badge tabular">0{idx + 1}</b>
                    </div>
                    <h3>{step.node}</h3>
                    <p>{step.action}</p>
                    {idx < scenario.steps.length - 1 && (
                      <span className="step-connector" aria-hidden="true">
                        →
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </Tabs.Content>
          ))}
        </Tabs.Root>
      </div>
    </motion.section>
  );
}
