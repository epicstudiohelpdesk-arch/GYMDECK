import { useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { motion } from 'framer-motion';
import { DESKTOP_MOCKUP_TABS, MOBILE_MOCKUP_APPS } from '../data/ecosystemData';
import {
  AppStoreLogo,
  DesktopIcon,
  GooglePlayLogo,
  SmartphoneIcon,
  StorePillBadge,
} from './BrandIcons';

export function MockupShowcase() {
  const [desktopTab, setDesktopTab] = useState(DESKTOP_MOCKUP_TABS[0].id);

  return (
    <motion.section
      className="eco-section"
      id="mockups"
      aria-labelledby="mockups-title"
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="eco-section-head">
        <div>
          <span className="eco-eyebrow">01 // MOBILE-FIRST PRODUCT LAUNCH SHOWCASE</span>
          <h2 id="mockups-title" className="eco-heading">
            Pocket-first fitness. Desk-ready control.
          </h2>
        </div>
        <p className="eco-subcopy">
          Mobile apps take priority focus across Member training &amp; Owner floor management,
          backed seamlessly by Owner Desktop POS and Central Web.
        </p>
      </div>

      <div className="mockups-priority-shell">
        {/* PRIORITY 1: DUAL MOBILE STAGE CARDS */}
        <div className="mobile-spotlight-grid">
          {MOBILE_MOCKUP_APPS.map((app) => {
            const isMember = app.id === 'member';
            return (
              <article key={app.id} className="device-stage-card">
                <div className="device-info-col">
                  <span className={`priority-chip ${isMember ? '' : 'is-teal'}`}>
                    <SmartphoneIcon className="icon-16" />
                    {isMember ? 'PRIMARY FOCUS · MEMBER APP' : 'FLOOR SUITE · OWNER MOBILE'}
                  </span>

                  <h3>{app.title}</h3>
                  <p>{app.cardSub}</p>

                  <div className="device-spec-list">
                    {app.pills.map((pill) => (
                      <span key={pill} className="spec-chip-pill">
                        {pill}
                      </span>
                    ))}
                  </div>

                  <div className="device-store-foot">
                    <code>{app.packageId}</code>
                    <div className="mini-store-pair" title="Google Play & App Store">
                      <GooglePlayLogo className="icon-16" />
                      <AppStoreLogo className="icon-16" />
                    </div>
                  </div>
                </div>

                <div className="phone-frame-shell">
                  <div className="phone-frame-inner">
                    <div className="phone-frame-island" aria-hidden="true" />
                    {app.image ? (
                      <img
                        src={app.image}
                        alt={`${app.title} official app screen`}
                        className="official-screen-img"
                      />
                    ) : (
                      <div className="mobile-screen-placeholder">
                        <div className="mobile-status-strip">
                          <span className="tabular">9:41</span>
                          <span className="slot-mini-tag">OFFICIAL SLOT</span>
                        </div>

                        <div
                          className="mobile-preview-hero"
                          style={{ backgroundColor: app.accent, color: app.ink }}
                        >
                          <div className="mobile-hero-txt">
                            <span className="mobile-kicker">{app.kicker}</span>
                            <strong>{app.cardTitle}</strong>
                            <small>{isMember ? '1,000+ offline drills' : 'Renewals & Seller Studio'}</small>
                          </div>
                          <img src={app.previewArt} alt="" className="mobile-art-cutout" />
                        </div>

                        <div className="mobile-pills-stack">
                          {app.pills.map((p) => (
                            <div key={p} className="mobile-pill-row">
                              <span>{p}</span>
                              <span aria-hidden="true">↗</span>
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
              </article>
            );
          })}
        </div>

        {/* PRIORITY 2: OWNER DESKTOP POS + CENTRAL WEB WITH RADIX TABS */}
        <article className="desktop-stage-card">
          <Tabs.Root value={desktopTab} onValueChange={setDesktopTab}>
            <div className="desktop-stage-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <DesktopIcon className="icon-20" />
                <div>
                  <span className="canvas-badge">WORKSTATION BRIDGE · MICROSOFT STORE &amp; MACOS</span>
                  <h3 style={{ margin: '2px 0 0', fontSize: '20px' }}>
                    Owner Desktop POS &amp; Central Web
                  </h3>
                </div>
              </div>

              <Tabs.List className="radix-tabs-list" aria-label="Select desktop screen preview">
                {DESKTOP_MOCKUP_TABS.map((tab) => (
                  <Tabs.Trigger key={tab.id} value={tab.id} className="radix-tab-trigger">
                    {tab.label}
                  </Tabs.Trigger>
                ))}
              </Tabs.List>
            </div>

            {DESKTOP_MOCKUP_TABS.map((tab) => (
              <Tabs.Content key={tab.id} value={tab.id} className="radix-tab-panel" style={{ marginTop: 16 }}>
                <div className="desktop-bezel">
                  <div className="desktop-topbar">
                    <div className="traffic-dots" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </div>
                    <div className="desktop-address-bar">
                      <span className="slot-dot" />
                      <span>{tab.route}</span>
                    </div>
                    <span className="slot-pill">
                      {tab.image ? 'OFFICIAL SCREEN' : 'SCREEN SLOT READY'}
                    </span>
                  </div>

                  {tab.image ? (
                    <img
                      src={tab.image}
                      alt={`${tab.title} official screen`}
                      className="official-screen-img"
                    />
                  ) : (
                    <div className="desktop-viewport">
                      <div className="canvas-head">
                        <div>
                          <span className="canvas-badge">{tab.badge}</span>
                          <h3>{tab.title}</h3>
                        </div>
                        <span className="drop-hint">
                          Drop PNG → <code>src/assets/screens/</code>
                        </span>
                      </div>

                      <div className="canvas-kpi-row">
                        {tab.metrics.map((m) => (
                          <div key={m.label} className="canvas-kpi-box">
                            <span>{m.label}</span>
                            <strong>{m.value}</strong>
                          </div>
                        ))}
                      </div>

                      <div className="canvas-rows">
                        {tab.rows.map((r) => (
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
              </Tabs.Content>
            ))}
          </Tabs.Root>

          <div className="desktop-stand-row">
            <StorePillBadge store="microsoft" caption="Available on" title="Microsoft Store" />
            <code style={{ fontSize: '12px', color: 'var(--ink-mid)' }}>
              macOS (.dmg / .app) &amp; Windows (.msi / MSIX) · Offline SQLCipher Vault
            </code>
          </div>
        </article>
      </div>
    </motion.section>
  );
}
