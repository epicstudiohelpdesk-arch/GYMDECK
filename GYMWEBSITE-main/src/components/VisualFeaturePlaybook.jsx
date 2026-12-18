import { useState } from 'react';
import { ASSETS } from '../data/ecosystemData';
import { useScrollReveal } from '../hooks/useKineticScroll';
import { useTablistKeyboard } from '../hooks/useTablistKeyboard';
import {
  CameraEyeIcon,
  DesktopIcon,
  LayersHubIcon,
  MailIcon,
  MessagePulseIcon,
  OfficialWhatsAppIcon,
  ShieldSignalIcon,
  SmartphoneIcon,
} from './BrandIcons';
import {
  DumbbellWatermark,
  NotchedFrame,
  RecessedNotchedTray,
} from './CutoutPrimitives';

const PLAYBOOK_TABS = [
  { id: 'owner-mobile', label: 'Owner Mobile', count: '14 Modules' },
  { id: 'member-mobile', label: 'Member App', count: '22 Screens' },
  { id: 'owner-desktop', label: 'Owner Desktop', count: 'POS · PDF · CCTV' },
  { id: 'cloud-central', label: 'Central & Cloud', count: '22 Services' },
];

export function VisualFeaturePlaybook() {
  const [ref, visible] = useScrollReveal({ threshold: 0.08 });
  const [activeTab, setActiveTab] = useState('owner-mobile');
  const { setTabRef, handleKeyDown } = useTablistKeyboard(PLAYBOOK_TABS, setActiveTab);

  return (
    <section
      ref={ref}
      className={`eco-section playbook-section kinetic-reveal ${visible ? 'is-visible' : ''}`}
      id="playbook"
      aria-labelledby="playbook-title"
    >
      <div className="eco-section-head">
        <div>
          <span className="eco-eyebrow">01B // INTERACTIVE ECOSYSTEM VISUALIZER</span>
          <h2 id="playbook-title" className="eco-heading">
            Every feature, wired visually.
          </h2>
        </div>

        {/* Category Rail inspired by Owner Mobile AnimatedCategoryTab */}
        <div className="playbook-rail" role="tablist" aria-label="Select ecosystem role view">
          {PLAYBOOK_TABS.map((t, index) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                ref={setTabRef(index)}
                id={`playbook-tab-${t.id}`}
                type="button"
                role="tab"
                tabIndex={active ? 0 : -1}
                aria-selected={active}
                aria-controls="playbook-tabpanel"
                className={`rail-tab-btn ${active ? 'is-active' : ''}`}
                onClick={() => setActiveTab(t.id)}
                onKeyDown={handleKeyDown(index)}
              >
                <span>{t.label}</span>
                <small className="tabular">{t.count}</small>
                <span className="rail-underline" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Stage keyed by activeTab so each view enters smoothly */}
      <div
        key={activeTab}
        id="playbook-tabpanel"
        role="tabpanel"
        aria-labelledby={`playbook-tab-${activeTab}`}
        className="playbook-stage kinetic-stagger"
        style={{ '--stagger': '1' }}
      >
        {activeTab === 'owner-mobile' && <OwnerMobileVisualStage />}
        {activeTab === 'member-mobile' && <MemberMobileVisualStage />}
        {activeTab === 'owner-desktop' && <OwnerDesktopVisualStage />}
        {activeTab === 'cloud-central' && <CloudCentralVisualStage />}
      </div>
    </section>
  );
}

/* ==========================================================================
   TAB 1: OWNER MOBILE — EXACT PORT OF CUTOUT TILES + NOTCHED OUTREACH TRAY
   ========================================================================== */
function OwnerMobileVisualStage() {
  return (
    <div className="visual-grid-2">
      {/* Left: Exact Port of Owner Mobile Operations + Expiring Dumbbell Watermark + Cutout Tray */}
      <NotchedFrame label="TODAY'S OPERATIONS" tone="dark">
        <div className="ops-wire-grid">
          <div className="ops-kpi-tile hero-orange">
            <span className="tile-kicker">MEMBERS</span>
            <strong>Active Roster</strong>
            <div className="tile-chip-row">
              <span>Add</span>
              <span>Past</span>
              <span>Freeze</span>
              <span>Plans</span>
            </div>
          </div>

          <div className="ops-kpi-tile dark-tile">
            <span className="tile-kicker">ATTENDANCE &amp; PT</span>
            <strong>Floor Check-In</strong>
            <div className="tile-chip-row">
              <span>QR Scan</span>
              <span>Trainers</span>
              <span>PT Sessions</span>
            </div>
          </div>

          <div className="ops-kpi-tile light-watermark-tile span-2-tile">
            <DumbbellWatermark className="tile-dumbbell-wm" />
            <div className="wm-tile-inner">
              <div className="wm-tile-copy">
                <span className="tile-kicker warm">RENEWAL RADAR · NEXT 3 DAYS</span>
                <strong>Expiring Members &amp; Fee Alerts</strong>
              </div>
              <span className="dashed-pill">Dues + Invoices</span>
            </div>
          </div>
        </div>

        {/* Authentic Owner Mobile Recessed Notched Outreach Tray */}
        <NotchedFrame label="OUTREACH CHANNELS" tone="dark" className="nested-notched-hub">
          <RecessedNotchedTray columns={3} maskColor="#0A0D14">
            <div className="comm-tray-grid">
              <div className="comm-channel-card wa-solid">
                <OfficialWhatsAppIcon className="comm-wa-icon" />
                <div>
                  <strong>WhatsApp</strong>
                  <small>Instant Line</small>
                </div>
              </div>
              <div className="comm-channel-card white-solid">
                <span className="comm-dot blue" aria-hidden="true">
                  <MessagePulseIcon />
                </span>
                <div>
                  <strong>SMS</strong>
                  <small>DLT Gateway</small>
                </div>
              </div>
              <div className="comm-channel-card white-solid">
                <span className="comm-dot violet" aria-hidden="true">
                  <MailIcon />
                </span>
                <div>
                  <strong>Email</strong>
                  <small>Brevo / Postal</small>
                </div>
              </div>
            </div>
          </RecessedNotchedTray>
        </NotchedFrame>
      </NotchedFrame>

      {/* Right: Dashed Admissions Card + Seller Supplements Isometric Cutout */}
      <div className="visual-right-stack">
        <div className="dashed-cutout-card">
          <div className="dashed-badge">RBAC · STAFF · FLOOR OPS</div>
          <h3>Owner Mobile Toolkit</h3>
          <div className="visual-pill-matrix">
            <span>Voice Search</span>
            <span>OP-SQLite Vault</span>
            <span>Staff Permissions</span>
            <span>Live Floor CCTV</span>
            <span>Freeze / Pause</span>
            <span>Sync Outbox</span>
          </div>
        </div>

        <NotchedFrame label="SELLER STOREFRONT" tone="dark">
          <div className="cutout-showcase-row">
            <div className="cutout-text-col">
              <span className="emerald-tag">GYMDECK MARKETPLACE</span>
              <h3>Sell Supplements &amp; Gear</h3>
              <div className="visual-pill-matrix">
                <span>SKU Pricing</span>
                <span>Pickup QR</span>
                <span>Member Orders</span>
              </div>
            </div>
            <img
              src={ASSETS.sellerSupplements}
              alt="GymDeck Seller Storefront supplements cutout"
              className="cutout-float-img"
            />
          </div>
        </NotchedFrame>
      </div>
    </div>
  );
}

/* ==========================================================================
   TAB 2: MEMBER APP — WORKOUTS, ANATOMY ARCHIVE, AI COACH & SHOP WIREFRAMES
   ========================================================================== */
function MemberMobileVisualStage() {
  return (
    <div className="visual-grid-2">
      <NotchedFrame label="TRAINING & 3D ANATOMY" tone="dark">
        <div className="member-wire-split">
          <div className="wire-hud-col">
            <div className="hud-player-wire">
              <div className="hud-top-strip">
                <span className="lime-tag">LIVE PLAYER</span>
                <div className="eq-bars" aria-hidden="true">
                  <i className="on" />
                  <i className="on" />
                  <i className="on" />
                  <i />
                  <i />
                </div>
              </div>
              <img src={ASSETS.squatDemo} alt="Barbell squat form visual" className="hud-squat-img" />
              <div className="hud-bottom-sheet">
                <div>
                  <small>ELAPSED</small>
                  <b className="tabular">04:30</b>
                </div>
                <strong className="sheet-timer tabular">01:30</strong>
                <div>
                  <small>SET</small>
                  <b className="tabular">2 / 5</b>
                </div>
              </div>
            </div>
          </div>

          <div className="wire-anatomy-col">
            <div className="anatomy-wire-card">
              <span className="mono-pill">SAVED 3D ATLAS</span>
              <h3>13 Muscle Groups</h3>
              <img
                src={ASSETS.anatomySpecimen}
                alt="Human muscular anatomy system preview"
                className="wire-anatomy-img"
              />
              <div className="visual-pill-matrix compact">
                <span>1,000+ Drills</span>
                <span>Voice Readout</span>
                <span>Offline MMKV</span>
              </div>
            </div>
          </div>
        </div>
      </NotchedFrame>

      <div className="visual-right-stack">
        <NotchedFrame label="AI VISION & PROGRESS" tone="dark">
          <RecessedNotchedTray columns={3} maskColor="#0A0D14">
            <div className="comm-tray-grid">
              <div className="ai-mini-card lime-card">
                <span className="ai-tag">AI SCAN</span>
                <strong>Meal Vision</strong>
                <small>Macro estimate</small>
              </div>
              <div className="ai-mini-card white-solid">
                <span className="ai-tag dark">POSE HUD</span>
                <strong>Rep Counter</strong>
                <small>Angle coach</small>
              </div>
              <div className="ai-mini-card white-solid">
                <span className="ai-tag dark">CAMERA ML</span>
                <strong>Machine ID</strong>
                <small>EfficientNet-B0</small>
              </div>
            </div>
          </RecessedNotchedTray>
        </NotchedFrame>

        <div className="dashed-cutout-card with-art">
          <div>
            <div className="dashed-badge">STANDALONE OR GYM LINKED</div>
            <h3>Runs, Transformation &amp; Shop</h3>
            <div className="visual-pill-matrix">
              <span>GPS Run Tracker</span>
              <span>Steps Counter</span>
              <span>Side-by-Side Photos</span>
              <span>Diet Planner</span>
              <span>QR Entry Pass</span>
              <span>YouPI-PG Checkout</span>
            </div>
          </div>
          <img src={ASSETS.runnerCutout} alt="Athlete runner cutout" className="wire-runner-cutout" />
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
   TAB 3: OWNER DESKTOP (MICROSOFT STORE / MACOS TAURI TERMINAL)
   ========================================================================== */
function OwnerDesktopVisualStage() {
  return (
    <NotchedFrame label="DESKTOP TERMINAL · TAURI + SQLCIPHER" tone="dark">
      <div className="desktop-wire-4col">
        <div className="wire-feature-box">
          <DesktopIcon className="icon-20" />
          <span className="mono-pill">POS &amp; FEES</span>
          <h3>Reception Billing</h3>
          <div className="visual-pill-matrix compact">
            <span>UPI QR Generator</span>
            <span>PDF Receipts</span>
            <span>Payment Ledger</span>
          </div>
        </div>

        <div className="wire-feature-box">
          <ShieldSignalIcon className="icon-20" />
          <span className="mono-pill">SQLCIPHER</span>
          <h3>Offline Vault</h3>
          <div className="visual-pill-matrix compact">
            <span>Encrypted SQLite</span>
            <span>Map Facility Modal</span>
            <span>Auto Cloud Sync</span>
          </div>
        </div>

        <div className="wire-feature-box">
          <LayersHubIcon className="icon-20" />
          <span className="mono-pill">REPORTS</span>
          <h3>Gym Intelligence</h3>
          <div className="visual-pill-matrix compact">
            <span>Revenue Trends</span>
            <span>Attendance Graphs</span>
            <span>Expiry Radar</span>
          </div>
        </div>

        <div className="wire-feature-box accent-box">
          <CameraEyeIcon className="icon-20" />
          <span className="mono-pill">FLOOR &amp; COMMS</span>
          <h3>CCTV &amp; Broadcasts</h3>
          <div className="visual-pill-matrix compact">
            <span>OpenWA QR Pair</span>
            <span>Email Queue</span>
            <span>Tauri Updater</span>
          </div>
        </div>
      </div>
    </NotchedFrame>
  );
}

/* ==========================================================================
   TAB 4: CENTRAL WEB, 22 BACKEND SERVICES & EDGE GATEWAYS
   ========================================================================== */
function CloudCentralVisualStage() {
  return (
    <NotchedFrame label="CENTRAL GOVERNANCE & EDGE CLOUD" tone="dark">
      <div className="desktop-wire-4col">
        <div className="wire-feature-box">
          <LayersHubIcon className="icon-20" />
          <span className="mono-pill">CENTRAL WEB</span>
          <h3>17 Admin Views</h3>
          <div className="visual-pill-matrix compact">
            <span>Gym Registry</span>
            <span>Owner Registry</span>
            <span>Consent Privacy</span>
          </div>
        </div>

        <div className="wire-feature-box">
          <ShieldSignalIcon className="icon-20" />
          <span className="mono-pill">DISTRIBUTIONS</span>
          <h3>Ad &amp; Signing Studio</h3>
          <div className="visual-pill-matrix compact">
            <span>Advertisement Studio</span>
            <span>Ed25519 Manifests</span>
            <span>Rollout Tracks</span>
          </div>
        </div>

        <div className="wire-feature-box">
          <SmartphoneIcon className="icon-20" />
          <span className="mono-pill">22 CLOUD SERVICES</span>
          <h3>24/7 Worker Engine</h3>
          <div className="visual-pill-matrix compact">
            <span>OpenWA Worker</span>
            <span>Brevo Mailer</span>
            <span>Shiprocket Sync</span>
          </div>
        </div>

        <div className="wire-feature-box accent-box">
          <CameraEyeIcon className="icon-20" />
          <span className="mono-pill">INFRASTRUCTURE</span>
          <h3>Real-Time Edge</h3>
          <div className="visual-pill-matrix compact">
            <span>PostgreSQL 16</span>
            <span>Cloudflare R2</span>
            <span>CCTV Edge WS</span>
          </div>
        </div>
      </div>
    </NotchedFrame>
  );
}
