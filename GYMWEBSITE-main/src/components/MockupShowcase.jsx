import { useState } from 'react';
import { DESKTOP_MOCKUP_TABS, MOBILE_MOCKUP_APPS } from '../data/ecosystemData';
import { useScrollReveal } from '../hooks/useKineticScroll';
import { useTablistKeyboard } from '../hooks/useTablistKeyboard';
import {
  AppStoreLogo,
  DesktopIcon,
  GooglePlayLogo,
  SmartphoneIcon,
  StorePillBadge,
} from './BrandIcons';
import { NotchedFrame } from './CutoutPrimitives';

export function MockupShowcase() {
  const [sectionRef, visible] = useScrollReveal({ threshold: 0.1 });
  const [activeDesktopTab, setActiveDesktopTab] = useState(DESKTOP_MOCKUP_TABS[0].id);
  const { setTabRef, handleKeyDown } = useTablistKeyboard(DESKTOP_MOCKUP_TABS, setActiveDesktopTab);

  const currentDesktop =
    DESKTOP_MOCKUP_TABS.find((t) => t.id === activeDesktopTab) || DESKTOP_MOCKUP_TABS[0];

  return (
    <section
      ref={sectionRef}
      className={`eco-section mockup-section kinetic-reveal ${visible ? 'is-visible' : ''}`}
      id="mockups"
      aria-labelledby="mockups-title"
    >
      <div className="eco-section-head">
        <div>
          <span className="eco-eyebrow">01 // HARDWARE &amp; DISPLAY MOCKUPS</span>
          <h2 id="mockups-title" className="eco-heading">
            Built for desk &amp; pocket.
          </h2>
        </div>
        <p className="eco-subcopy">
          Pre-calibrated display frames for your official screenshots—switch views below to inspect
          Desktop POS, Central Web, Member Mobile, and Owner Mobile surfaces.
        </p>
      </div>

      <NotchedFrame label="OFFICIAL SCREEN WIREFRAMES" tone="dark">
        <div className="mockup-layout">
        {/* Desktop Terminal Hardware Mockup */}
        <div className="desktop-mockup-col kinetic-stagger" style={{ '--stagger': '1' }}>
          <div className="mockup-controls">
            <div className="mockup-title-row">
              <DesktopIcon className="icon-18" />
              <span>Owner Desktop &amp; Central Web Frame</span>
            </div>
            <div className="desktop-tab-group" role="tablist" aria-label="Select desktop screen preview">
              {DESKTOP_MOCKUP_TABS.map((tab, index) => {
                const isActive = tab.id === activeDesktopTab;
                return (
                  <button
                    key={tab.id}
                    ref={setTabRef(index)}
                    id={`desktop-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    tabIndex={isActive ? 0 : -1}
                    aria-selected={isActive}
                    aria-controls="desktop-mockup-panel"
                    className={`desktop-tab-btn ${isActive ? 'is-active' : ''}`}
                    onClick={() => setActiveDesktopTab(tab.id)}
                    onKeyDown={handleKeyDown(index)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            id="desktop-mockup-panel"
            role="tabpanel"
            aria-labelledby={`desktop-tab-${currentDesktop.id}`}
            className="desktop-hardware"
          >
            <div className="desktop-screen-bezel">
              <div className="desktop-topbar">
                <div className="traffic-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </div>
                <div className="desktop-address-bar">
                  <span className="slot-dot" />
                  <span>{currentDesktop.route}</span>
                </div>
                <span className="slot-pill">
                  {currentDesktop.image ? 'OFFICIAL SCREEN' : 'SCREEN SLOT READY'}
                </span>
              </div>

              {/* Viewport: renders official screenshot when dropped into ecosystemData.js */}
              <div className={`desktop-viewport ${currentDesktop.image ? 'has-shot' : 'has-wireframe'}`}>
                {currentDesktop.image ? (
                  <img
                    src={currentDesktop.image}
                    alt={`${currentDesktop.label} official screen`}
                    className="official-screen-img"
                  />
                ) : (
                  <div className="desktop-canvas-preview">
                    <div className="canvas-head">
                      <div>
                        <span className="canvas-badge">{currentDesktop.badge}</span>
                        <h3>{currentDesktop.title}</h3>
                      </div>
                      <span className="drop-hint">
                        Drop PNG → <code>src/assets/screens/</code>
                      </span>
                    </div>

                    <div className="canvas-kpi-row">
                      {currentDesktop.metrics.map((m) => (
                        <div key={m.label} className="canvas-kpi-box">
                          <span>{m.label}</span>
                          <strong>{m.value}</strong>
                        </div>
                      ))}
                    </div>

                    <div className="canvas-rows">
                      {currentDesktop.rows.map((r) => (
                        <div key={r.title} className="canvas-row-item">
                          <div>
                            <strong>{r.title}</strong>
                            <small>{r.meta}</small>
                          </div>
                          <span className="canvas-row-tag">{r.tag}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="desktop-chin" aria-hidden="true">
              <span className="chin-mark">GYMDECK DESKTOP · MICROSOFT STORE</span>
            </div>
            <div className="desktop-stand-neck" aria-hidden="true" />
            <div className="desktop-stand-foot" aria-hidden="true" />
          </div>

          <div className="mockup-store-bar">
            <StorePillBadge store="microsoft" caption="Available on" title="Microsoft Store" />
            <span className="store-note-mono">
              macOS (.dmg / .app) &amp; Windows (.msi / MSIX) · Central Web SPA
            </span>
          </div>
        </div>

        {/* Dual Mobile Device Mockups */}
        <div className="mobile-mockups-col">
          {MOBILE_MOCKUP_APPS.map((app, index) => (
            <article
              key={app.id}
              className="mobile-frame-card kinetic-stagger"
              style={{ '--stagger': String(index + 2) }}
            >
              <div className="mobile-frame-meta">
                <div>
                  <span className="mono-badge">ANDROID · IOS</span>
                  <h3>{app.id === 'member' ? 'Member App' : 'Owner Mobile'}</h3>
                </div>
                <div className="mini-store-pair" title="Google Play & App Store">
                  <GooglePlayLogo className="icon-16" />
                  <AppStoreLogo className="icon-16" />
                </div>
              </div>

              <div className="device-shell">
                <div className="device-inner">
                  <div className="device-island" aria-hidden="true" />

                  {app.image ? (
                    <img
                      src={app.image}
                      alt={`${app.title} official screen`}
                      className="official-screen-img"
                    />
                  ) : (
                    <div className="mobile-screen-placeholder">
                      <div className="mobile-status-strip">
                        <span className="tabular">9:41</span>
                        <span className="slot-mini-tag">SCREEN SLOT</span>
                      </div>

                      <div
                        className="mobile-preview-hero"
                        style={{ backgroundColor: app.accent, color: app.ink }}
                      >
                        <div className="mobile-hero-txt">
                          <span className="mobile-kicker">{app.kicker}</span>
                          <strong>{app.cardTitle}</strong>
                          <small>{app.cardSub}</small>
                        </div>
                        <img src={app.previewArt} alt="" className="mobile-art-cutout" />
                      </div>

                      <div className="mobile-pills-stack">
                        {app.pills.map((p) => (
                          <div key={p} className="mobile-pill-row">
                            <span>{p}</span>
                            <b>↗</b>
                          </div>
                        ))}
                      </div>

                      <div className="mobile-dock-bar" aria-hidden="true">
                        <span className="dock-dot active" />
                        <span className="dock-dot" />
                        <span className="dock-dot" />
                        <span className="dock-dot" />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="mobile-frame-footer">
                <code>{app.packageId}</code>
                <span>9 : 19.5 Frame</span>
              </div>
            </article>
          ))}
        </div>
      </div>
      </NotchedFrame>
    </section>
  );
}
