import { useState } from 'react';
import { TOPOLOGY_SCENARIOS } from '../data/ecosystemData';
import { useScrollReveal } from '../hooks/useKineticScroll';
import { useTablistKeyboard } from '../hooks/useTablistKeyboard';
import { ShieldSignalIcon } from './BrandIcons';

export function TopologySimulator() {
  const [ref, visible] = useScrollReveal({ threshold: 0.12 });
  const [scenarioId, setScenarioId] = useState(TOPOLOGY_SCENARIOS[0].id);
  const { setTabRef, handleKeyDown } = useTablistKeyboard(TOPOLOGY_SCENARIOS, setScenarioId);
  const current = TOPOLOGY_SCENARIOS.find((s) => s.id === scenarioId) || TOPOLOGY_SCENARIOS[0];

  return (
    <section
      ref={ref}
      className={`eco-section kinetic-reveal ${visible ? 'is-visible' : ''}`}
      id="topology"
      aria-labelledby="topology-title"
    >
      <div className="topology-shell">
        <div className="topology-head">
          <div>
            <span className="eco-eyebrow">03 // LIVE SIGNAL PROPAGATION</span>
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

        <div className="scenario-tabs" role="tablist" aria-label="Choose live ecosystem scenario">
          {TOPOLOGY_SCENARIOS.map((s, index) => {
            const active = s.id === scenarioId;
            return (
              <button
                key={s.id}
                ref={setTabRef(index)}
                id={`topology-tab-${s.id}`}
                type="button"
                role="tab"
                tabIndex={active ? 0 : -1}
                aria-selected={active}
                aria-controls="topology-tabpanel"
                className={`scenario-pill ${active ? 'is-active' : ''}`}
                onClick={() => setScenarioId(s.id)}
                onKeyDown={handleKeyDown(index)}
              >
                {s.label}
              </button>
            );
          })}
        </div>

        <div
          id="topology-tabpanel"
          role="tabpanel"
          aria-labelledby={`topology-tab-${current.id}`}
          className="topology-steps-grid"
        >
          {current.steps.map((step, idx) => (
            <div
              key={`${current.id}-${step.stage}`}
              className="topology-step-card kinetic-stagger"
              style={{ '--stagger': String(idx + 1) }}
            >
              <div className="step-meta">
                <span>{step.stage}</span>
                <b className="step-badge tabular">0{idx + 1}</b>
              </div>
              <h3>{step.node}</h3>
              <p>{step.action}</p>
              {idx < current.steps.length - 1 && (
                <span className="step-connector" aria-hidden="true">
                  →
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
