import { useEffect, useRef, useState } from 'react';
import * as Slider from '@radix-ui/react-slider';
import * as Switch from '@radix-ui/react-switch';
import * as Tooltip from '@radix-ui/react-tooltip';
import {
  ASSEMBLIES,
  SECTION_TICKS,
  SIM_DURATION,
  SUBSYSTEM_SPEC,
  createGymDeckFieldSimulator,
} from '../three/gymdeckSimulatorEngine';

const MODULE_NAMES = ['WORKOUT', '3D ATLAS', 'AI MEAL', 'CHECK-IN', 'POS FEE', 'OPENWA', 'BREVO', 'SHOP'];

function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `00:${String(s).padStart(2, '0')}`;
}

function formatSigned(val, suffix) {
  const prefix = val >= 0 ? '+' : '';
  return `${prefix}${val.toFixed(1)}${suffix}`;
}

export function FieldSimulatorHero({ onOpenDialog }) {
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const traceCanvasRef = useRef(null);
  const simRef = useRef(null);

  const [webglFailed, setWebglFailed] = useState(false);
  const [touchOrbit, setTouchOrbit] = useState(false);
  const [viewportSize, setViewportSize] = useState({ w: 1280, h: 720 });
  const [hud, setHud] = useState({
    t: 0,
    playing: true,
    sec: {
      mode: 'MOBILE LAUNCH',
      sub: 'MEMBER + OWNER MOBILE PRIORITY',
      badge: 'HERO',
      status: 'MOBILE ACTIVE',
      log: 'BOOT · MOBILE RUNTIME PRIORITY',
      iso: 'HERO',
      tag: 'STREAMING',
      hot: false,
      det: false,
    },
    latencyMs: 64,
    throughput: 142,
    pressureKpa: 68,
    load: 0.45,
    vaultPct: 99,
    drawW: '12.4',
    pitchDeg: 2.4,
    rollDeg: 0.0,
    moduleLevels: [0.85, 0.92, 0.78, 0.94, 0.72, 0.88, 0.81, 0.68],
    flags: { LABELS: false, EXPLODED: false, 'SYNC WAKE': true, TURNTABLE: false },
    labels: [],
    series: [],
    ghostSeries: [],
  });

  // Boot procedural Three.js engine cleanly
  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return undefined;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sim = createGymDeckFieldSimulator({
      canvas,
      reducedMotion: prefersReduced,
      onHud: (snapshot) => setHud(snapshot),
    });

    if (sim.error) {
      setWebglFailed(true);
      return undefined;
    }

    simRef.current = sim;

    const updateSize = () => {
      const rect = stage.getBoundingClientRect();
      sim.resize(rect.width, rect.height);
      setViewportSize({ w: rect.width, h: rect.height });
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(stage);

    const onScroll = () => {
      const heroH = Math.max(stage.offsetHeight, 640);
      const ratio = Math.min(1, Math.max(0, window.scrollY / (heroH * 0.85)));
      sim.setScrollProgress(ratio);
    };

    const onKeyDown = (e) => {
      if (e.code !== 'Space') return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || e.target?.getAttribute?.('role') === 'slider') {
        return;
      }
      e.preventDefault();
      sim.setPaused(!sim.isPaused());
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKeyDown);

    return () => {
      ro.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKeyDown);
      sim.dispose();
      simRef.current = null;
    };
  }, []);

  // Draw pressure/throughput waveform inside 01 SYNC ENGINE card
  useEffect(() => {
    const cv = traceCanvasRef.current;
    if (!cv || !hud.series.length) return;
    const w = cv.clientWidth || 240;
    const h = cv.clientHeight || 76;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = '#d3e8e7';
    ctx.lineWidth = 1;
    [0.24, 0.58, 0.9].forEach((y) => {
      ctx.beginPath();
      ctx.moveTo(0, h * y);
      ctx.lineTo(w, h * y);
      ctx.stroke();
    });

    const strokeSeries = (arr, color, width) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      arr.forEach((v, idx) => {
        const x = (idx / (arr.length - 1)) * (w - 8);
        const y = h * (0.9 - v * 0.7);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    };

    strokeSeries(hud.ghostSeries, '#9dbcbc', 1.1);
    strokeSeries(hud.series, '#ff5a3c', 1.7);

    const lastV = hud.series[hud.series.length - 1] ?? 0.3;
    ctx.fillStyle = '#ff5a3c';
    ctx.beginPath();
    ctx.arc(w - 8, h * (0.9 - lastV * 0.7), 3.2, 0, Math.PI * 2);
    ctx.fill();
  }, [hud.series, hud.ghostSeries]);

  const activeCells = Math.round(hud.load * 36);

  return (
    <Tooltip.Provider delayDuration={200}>
      <section ref={stageRef} className="field-hero" id="home" aria-labelledby="hero-title">
        {/* Background WebGL Stage + SVG Callouts */}
        <div className="sim-canvas-stage" aria-hidden="true">
          {!webglFailed ? (
            <canvas ref={canvasRef} className="sim-gl-canvas" />
          ) : (
            <div className="sim-fallback-rig">
              <div className="sim-fallback-ring">
                <div className="sim-fallback-phone">
                  <strong>GYMDECK MOBILE</strong>
                  <div>3D Atlas · AI Meal · POS Bridge</div>
                </div>
              </div>
            </div>
          )}

          <svg
            className="sim-leaders-svg"
            viewBox={`0 0 ${Math.max(viewportSize.w, 1)} ${Math.max(viewportSize.h, 1)}`}
          >
            {viewportSize.w >= 980 &&
              hud.labels.map((lbl, idx) => {
                const lx = Math.max(260, Math.min(viewportSize.w - 280, viewportSize.w / 2 + lbl.dxRem * 10));
                const ly = Math.max(120, Math.min(viewportSize.h - 170, viewportSize.h / 2 + lbl.dyRem * 10));
                const isLeft = lbl.dxRem < 0;
                const endX = isLeft ? lx + 6 : lx - 6;
                return (
                  <g key={`${lbl.title}-${idx}`}>
                    <line x1={lbl.x} y1={lbl.y} x2={endX} y2={ly} opacity="0.82" />
                    <circle cx={lbl.x} cy={lbl.y} r="3" />
                  </g>
                );
              })}
          </svg>

          <div className="sim-tags-layer">
            {viewportSize.w >= 980 &&
              hud.labels.map((lbl, idx) => {
                const lx = Math.max(260, Math.min(viewportSize.w - 280, viewportSize.w / 2 + lbl.dxRem * 10));
                const ly = Math.max(120, Math.min(viewportSize.h - 170, viewportSize.h / 2 + lbl.dyRem * 10));
                const isLeft = lbl.dxRem < 0;
                return (
                  <div
                    key={`${lbl.title}-tag-${idx}`}
                    className="sim-tag"
                    style={{
                      transform: `translate(${Math.round(lx)}px, ${Math.round(ly - 14)}px)${isLeft ? ' translateX(-100%)' : ''}`,
                    }}
                  >
                    <div className="sim-tag-head">
                      <span className="sim-tag-dot" />
                      <span>{lbl.title}</span>
                    </div>
                    <span className="sim-tag-sub">{lbl.sub}</span>
                  </div>
                );
              })}
          </div>
        </div>

        {/* TOP BAR */}
        <header className="field-hud-top">
          <div className="hud-coral-block">
            <svg viewBox="0 0 36 36" fill="none" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" aria-hidden="true">
              <rect x="8" y="4" width="20" height="28" rx="4.5" />
              <line x1="15" y1="8.5" x2="21" y2="8.5" />
              <circle cx="18" cy="18.5" r="4.2" />
              <path d="M18 14.3v8.4M13.8 18.5h8.4" />
            </svg>
            <span>GD-1</span>
          </div>

          <div className="hud-title-block">
            <div className="hud-kicker">MOBILE-FIRST FITNESS ECOSYSTEM / PLAY STORE · IOS · MS STORE</div>
            <h1 id="hero-title">
              GymDeck Suite<em>/</em>
            </h1>
            <div className="hud-sub-role">MEMBER &amp; OWNER MOBILE CORE · DESKTOP POS BRIDGE</div>
          </div>

          <div className="hud-load-widget" aria-hidden="true">
            <div className="hud-load-row">
              <span>SYNC LOAD</span>
              <b className="tabular">{Math.round(hud.load * 100)}%</b>
            </div>
            <div className="hud-load-bars">
              {Array.from({ length: 36 }).map((_, i) => {
                let cls = '';
                if (i < activeCells) {
                  cls = i > 26 ? 'on-coral' : i > 14 ? 'on-teal' : 'on-ink';
                }
                return <i key={i} className={cls} />;
              })}
            </div>
            <div className="hud-load-scale">
              <span>OFFLINE</span>
              <span>SYNC</span>
              <span>BURST</span>
            </div>
            <div className="hud-plus-matrix">
              {Array.from({ length: 24 }).map((_, i) => (
                <span key={i}>+</span>
              ))}
            </div>
          </div>

          <div className="hud-meta-strip">
            <div className="hud-meta-cell">
              PRIORITY
              <b>MOBILE FIRST</b>
            </div>
            <div className="hud-meta-cell">
              STATUS
              <b>
                <span className={`hud-status-dot ${hud.sec.hot ? 'is-hot' : ''}`} />
                {hud.sec.status}
              </b>
            </div>
            <button
              type="button"
              className="hud-hero-cta"
              onClick={() => onOpenDialog('early-access')}
            >
              Get Launch Access
            </button>
          </div>
        </header>

        {/* MIDDLE HUD COLUMNS + OPEN CENTER VIEWPORT */}
        <div className="field-hud-middle">
          {/* LEFT TELEMETRY COLUMN */}
          <div className="hud-column left-col">
            <section className="inst-card" aria-label="Sync Engine Latency">
              <div className="inst-card-head">
                <span>SYNC ENGINE</span>
                <small>01</small>
              </div>
              <div className="inst-metric-pair">
                <div className="inst-big-val tabular">
                  {String(hud.latencyMs).padStart(2, '0')}
                  <small>MS</small>
                </div>
                <div className="inst-secondary-val tabular">{hud.throughput} REQ/S</div>
              </div>
              <div className="inst-foot-row">
                <span>API LATENCY</span>
                <span>EXPRESS + PG 16</span>
              </div>
              <canvas ref={traceCanvasRef} className="inst-trace-canvas" />
              <div className="inst-foot-row">
                <span>
                  SIGNAL <b className="tabular">{hud.pressureKpa} KPA</b>
                </span>
                <span>MULTI-APP BUS</span>
              </div>
            </section>

            <section className="inst-card" aria-label="Offline Vault Integrity">
              <div className="inst-card-head">
                <span>OFFLINE VAULT</span>
                <small>02</small>
              </div>
              <div className="inst-metric-pair">
                <div className="inst-big-val tabular">
                  {hud.vaultPct}
                  <small>%</small>
                </div>
                <div className="inst-batt-row" aria-hidden="true">
                  {Array.from({ length: 10 }).map((_, idx) => (
                    <i key={idx} className={idx < 3 ? 'on-coral' : 'on-aqua'} />
                  ))}
                </div>
              </div>
              <div className="inst-tri-stats tabular">
                <div>
                  MMKV
                  <b>MOBILE</b>
                </div>
                <div>
                  SQLCIPHER
                  <b>DESKTOP</b>
                </div>
                <div>
                  DRAW
                  <b>{hud.drawW} W</b>
                </div>
              </div>
            </section>

            <section className="inst-card" aria-label="Mobile Modules Load">
              <div className="inst-card-head">
                <span>MOBILE MODULES</span>
                <small>03</small>
              </div>
              <div className="inst-foot-row" style={{ marginTop: 0, marginBottom: 4 }}>
                <span>CORE SUITE MODULES</span>
                <span className={`inst-pill ${hud.sec.det ? 'is-hot' : ''}`}>{hud.sec.tag}</span>
              </div>
              {MODULE_NAMES.map((name, i) => {
                const pct = Math.round((hud.moduleLevels[i] ?? 0.75) * 100);
                return (
                  <div key={name} className={`inst-module-row ${hud.sec.det ? 'is-detached' : ''}`}>
                    <span>{name}</span>
                    <u className="inst-module-track">
                      <i
                        className={`inst-module-fill ${!hud.sec.det && i < 3 ? 'is-coil' : ''}`}
                        style={{ width: hud.sec.det ? '0%' : `${pct}%` }}
                      />
                    </u>
                    <span className="inst-module-val tabular">
                      {hud.sec.det ? 'EXPLODED' : `${pct}%`}
                    </span>
                  </div>
                );
              })}
            </section>
          </div>

          {/* CENTER OPEN STAGE LANE (Rulings + Active Operating Mode) */}
          <div className="hud-center-lane">
            <div className="hud-rule-row">
              <span>MOBILE PRIMARY · 1.35× RIG</span>
              <span>ISOLATE · {hud.sec.iso}</span>
            </div>

            <div className="hud-mode-callout">
              <div className="hud-mode-label">ACTIVE LAUNCH STAGE</div>
              <div className="hud-mode-name">{hud.sec.mode}</div>
              <div className="hud-mode-detail">{hud.sec.sub}</div>
            </div>
          </div>

          {/* RIGHT INTERACTIVE CONTROLS COLUMN */}
          <div className="hud-column right-col">
            <section className="inst-card hide-on-compact-mobile" aria-label="Device Link Attitude">
              <div className="inst-card-head">
                <span>LINK ATTITUDE</span>
                <small>04</small>
              </div>
              <div className="inst-attitude-body">
                <svg className="inst-horizon-svg" viewBox="-50 -50 100 100" aria-hidden="true">
                  <defs>
                    <clipPath id="gdHorizonClip">
                      <circle r="46" />
                    </clipPath>
                  </defs>
                  <circle r="46" fill="#fafefd" stroke="#cfe5e4" strokeWidth="1.5" />
                  <g clipPath="url(#gdHorizonClip)">
                    <g transform={`rotate(${hud.rollDeg.toFixed(1)}) translate(0 ${(hud.pitchDeg * 0.4).toFixed(1)})`}>
                      <rect x="-80" y="0" width="160" height="90" fill="#dcf0ee" />
                      <line x1="-80" x2="80" stroke="#0e3a3d" strokeWidth="1.2" />
                    </g>
                  </g>
                  <path d="M-16 0h10l4 5 4-5h12" fill="none" stroke="#ff5a3c" strokeWidth="2" />
                </svg>

                <dl className="inst-dl tabular">
                  <dt>MOBILE</dt>
                  <dd>PRIMARY</dd>
                  <dt>DESKTOP</dt>
                  <dd>BRIDGE</dd>
                  <dt>PITCH</dt>
                  <dd>{formatSigned(hud.pitchDeg, '°')}</dd>
                  <dt>ROLL</dt>
                  <dd>{formatSigned(hud.rollDeg, '°')}</dd>
                </dl>
              </div>
            </section>

            <section className="inst-card" aria-label="Select Hardware Assembly View">
              <div className="inst-card-head">
                <span>ASSEMBLIES</span>
                <small>05</small>
              </div>
              <div className="inst-btn-grid">
                {ASSEMBLIES.map((item) => (
                  <Tooltip.Root key={item.id}>
                    <Tooltip.Trigger asChild>
                      <button
                        type="button"
                        className={`inst-btn ${hud.sec.badge === item.id ? 'is-active' : ''}`}
                        onClick={() => simRef.current?.seekTo(item.t)}
                      >
                        {item.label}
                      </button>
                    </Tooltip.Trigger>
                    <Tooltip.Portal>
                      <Tooltip.Content className="radix-tooltip-content" sideOffset={6}>
                        {item.desc}
                        <Tooltip.Arrow className="radix-tooltip-arrow" />
                      </Tooltip.Content>
                    </Tooltip.Portal>
                  </Tooltip.Root>
                ))}
              </div>
            </section>

            <section className="inst-card" aria-label="Simulator Display Switches">
              <div className="inst-card-head">
                <span>DISPLAY</span>
                <small>06</small>
              </div>
              <div className="radix-switch-grid">
                {['LABELS', 'EXPLODED', 'SYNC WAKE', 'TURNTABLE'].map((flagKey) => {
                  const id = `sim-switch-${flagKey.toLowerCase().replace(/\s+/g, '-')}`;
                  return (
                    <div key={flagKey} className="radix-switch-row">
                      <label htmlFor={id} className="radix-switch-label">
                        {flagKey}
                      </label>
                      <Switch.Root
                        id={id}
                        className="radix-switch-root"
                        checked={Boolean(hud.flags[flagKey])}
                        onCheckedChange={() => simRef.current?.toggleFlag(flagKey)}
                      >
                        <Switch.Thumb className="radix-switch-thumb" />
                      </Switch.Root>
                    </div>
                  );
                })}
                <div className="radix-switch-row">
                  <label htmlFor="sim-switch-orbit" className="radix-switch-label">
                    TOUCH ORBIT
                  </label>
                  <Switch.Root
                    id="sim-switch-orbit"
                    className="radix-switch-root"
                    checked={touchOrbit}
                    onCheckedChange={(checked) => {
                      setTouchOrbit(checked);
                      simRef.current?.setOrbitLock(checked);
                    }}
                  >
                    <Switch.Thumb className="radix-switch-thumb" />
                  </Switch.Root>
                </div>
              </div>
            </section>

            <section className="inst-card hide-on-compact-mobile" aria-label="Connected Ecosystem Apps">
              <div className="inst-card-head">
                <span>SUBSYSTEMS</span>
                <small>07</small>
              </div>
              {SUBSYSTEM_SPEC.map((sub, i) => {
                const isolated = hud.sec.subIdx === i || hud.sec.det;
                const tagLabel = hud.sec.det ? 'EXPLODED' : isolated ? sub.active : sub.idle;
                return (
                  <div key={sub.id} className={`inst-sub-row ${isolated ? 'is-isolated' : ''}`}>
                    <span className="inst-sub-idx">0{i + 1}</span>
                    <div>
                      <span>{sub.name}</span>
                      <span className="inst-sub-meta">{sub.meta}</span>
                    </div>
                    <span className={`inst-pill ${isolated ? 'is-hot' : 'is-idle'}`}>{tagLabel}</span>
                  </div>
                );
              })}
            </section>
          </div>
        </div>

        {/* BOTTOM SCRUBBER & SCROLL TRANSITION */}
        <div className="field-hud-bottom">
          <section className="operation-log-card" aria-label="Simulation Timeline Scrubber">
            <div className="op-log-grid">
              <button
                type="button"
                className="op-play-btn"
                aria-label={hud.playing ? 'Pause simulator tour' : 'Play simulator tour'}
                onClick={() => simRef.current?.setPaused(hud.playing)}
              >
                {hud.playing ? (
                  <svg viewBox="0 0 12 12" aria-hidden="true">
                    <path d="M2 1h3v10H2zM7 1h3v10H7z" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 12 12" aria-hidden="true">
                    <path d="M3 1l8 5-8 5z" />
                  </svg>
                )}
              </button>

              <div>
                <div className="op-log-top">
                  <span>BOOT</span>
                  <span className="op-log-msg">{hud.sec.log}</span>
                  <span>CLOUD BURST</span>
                </div>

                <Slider.Root
                  className="radix-slider-root"
                  min={0}
                  max={SIM_DURATION - 0.05}
                  step={0.05}
                  value={[hud.t]}
                  aria-label="Simulator timeline position"
                  onValueChange={([next]) => simRef.current?.seekTo(next)}
                >
                  <Slider.Track className="radix-slider-track">
                    <Slider.Range className="radix-slider-range" />
                  </Slider.Track>
                  <Slider.Thumb className="radix-slider-thumb" />
                </Slider.Root>

                <div className="op-rail-ticks" aria-hidden="true">
                  {SECTION_TICKS.map((ratio, idx) => (
                    <em key={idx} style={{ left: `${ratio * 100}%` }} />
                  ))}
                </div>

                <div className="op-log-foot tabular">
                  <span>{formatClock(hud.t)} / 00:25</span>
                  <span>MOBILE FIRST · DESKTOP POS</span>
                </div>
              </div>
            </div>
          </section>

          <div className="hero-bottom-bar">
            <span>PROCEDURAL THREE.JS RIG · ZERO BINARY .GLB · RADIX UI PRIMITIVES</span>
            <a href="#mockups" className="hero-scroll-pill">
              <span>Explore Mobile &amp; Desktop Suite</span>
              <span aria-hidden="true">↓</span>
            </a>
          </div>
        </div>
      </section>
    </Tooltip.Provider>
  );
}
