import { useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { motion } from 'framer-motion';
import { ASSETS } from '../data/ecosystemData';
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

const PLAYBOOK_TABS = [
  { id: 'member-mobile', label: 'Member App', count: '22 Screens' },
  { id: 'owner-mobile', label: 'Owner Mobile', count: '14 Modules' },
  { id: 'owner-desktop', label: 'Owner Desktop', count: 'POS · PDF · CCTV' },
  { id: 'cloud-central', label: 'Central & Cloud', count: '22 Services' },
];

export function VisualFeaturePlaybook() {
  const [activeTab, setActiveTab] = useState('member-mobile');

  return (
    <motion.section
      className="eco-section"
      id="playbook"
      aria-labelledby="playbook-title"
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <Tabs.Root value={activeTab} onValueChange={setActiveTab}>
        <div className="eco-section-head">
          <div>
            <span className="eco-eyebrow">02 // MOBILE-FIRST FEATURE VISUALIZER</span>
            <h2 id="playbook-title" className="eco-heading">
              Every module, wired visually.
            </h2>
          </div>

          <Tabs.List className="radix-tabs-list" aria-label="Select ecosystem role view">
            {PLAYBOOK_TABS.map((t) => (
              <Tabs.Trigger key={t.id} value={t.id} className="radix-tab-trigger">
                <span>{t.label}</span>
                <small className="tabular">{t.count}</small>
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </div>

        {/* TAB 1: MEMBER APP (PRIMARY PRIORITY) */}
        <Tabs.Content value="member-mobile" className="radix-tab-panel" style={{ marginTop: 22 }}>
          <div className="playbook-grid-2">
            <div className="playbook-panel">
              <div className="inst-card-head" style={{ marginBottom: 0 }}>
                <span>TRAINING ENGINE &amp; 3D ANATOMY ATLAS</span>
                <small>MEMBER APP</small>
              </div>
              <div className="member-split-2">
                <div className="member-subcard">
                  <span className="priority-chip">LIVE WORKOUT PLAYER</span>
                  <img src={ASSETS.squatDemo} alt="Barbell squat form visual" className="member-subimg" />
                  <div className="hud-timer-strip tabular">
                    <span>ELAPSED 04:30</span>
                    <strong>01:30</strong>
                    <span>SET 2/5</span>
                  </div>
                </div>

                <div className="member-subcard">
                  <span className="priority-chip is-teal">SAVED 3D ATLAS</span>
                  <h3>13 Muscle Groups</h3>
                  <img
                    src={ASSETS.anatomySpecimen}
                    alt="Human muscular anatomy system preview"
                    className="member-subimg"
                  />
                  <div className="tile-chips">
                    <span className="spec-chip-pill">1,000+ Drills</span>
                    <span className="spec-chip-pill">Voice Readout</span>
                    <span className="spec-chip-pill">Offline MMKV</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="playbook-col">
              <div className="playbook-panel">
                <div className="inst-card-head" style={{ marginBottom: 0 }}>
                  <span>AI VISION &amp; BODY METRICS</span>
                  <small>GEMINI + ML</small>
                </div>
                <div className="channel-grid-3">
                  <div className="channel-card">
                    <span className="priority-chip">AI SCAN</span>
                    <div>
                      <strong>Meal Vision</strong>
                      <small>Macro estimate</small>
                    </div>
                  </div>
                  <div className="channel-card">
                    <span className="priority-chip is-teal">POSE HUD</span>
                    <div>
                      <strong>Rep Counter</strong>
                      <small>Angle coach</small>
                    </div>
                  </div>
                  <div className="channel-card">
                    <span className="priority-chip is-teal">CAMERA ML</span>
                    <div>
                      <strong>Machine ID</strong>
                      <small>EfficientNet-B0</small>
                    </div>
                  </div>
                </div>
              </div>

              <div className="playbook-panel">
                <div className="showcase-split">
                  <div>
                    <span className="priority-chip">STANDALONE OR GYM LINKED</span>
                    <h3 style={{ marginTop: 10 }}>Runs, Transformation &amp; Shop</h3>
                    <div className="tile-chips" style={{ marginTop: 10 }}>
                      <span className="spec-chip-pill">GPS Run Tracker</span>
                      <span className="spec-chip-pill">Steps Counter</span>
                      <span className="spec-chip-pill">Side-by-Side Photos</span>
                      <span className="spec-chip-pill">Diet Planner</span>
                      <span className="spec-chip-pill">QR Entry Pass</span>
                      <span className="spec-chip-pill">YouPI-PG Shop</span>
                    </div>
                  </div>
                  <img src={ASSETS.runnerCutout} alt="Athlete runner figure" className="cutout-float-img" />
                </div>
              </div>
            </div>
          </div>
        </Tabs.Content>

        {/* TAB 2: OWNER MOBILE */}
        <Tabs.Content value="owner-mobile" className="radix-tab-panel" style={{ marginTop: 22 }}>
          <div className="playbook-grid-2">
            <div className="playbook-panel">
              <div className="inst-card-head" style={{ marginBottom: 0 }}>
                <span>TODAY&apos;S FLOOR OPERATIONS</span>
                <small>OWNER MOBILE</small>
              </div>
              <div className="ops-tile-grid">
                <div className="ops-tile is-coral">
                  <span className="tile-kicker">MEMBERS</span>
                  <h3>Active Roster</h3>
                  <div className="tile-chips">
                    <span>Add</span>
                    <span>Past</span>
                    <span>Freeze</span>
                    <span>Plans</span>
                  </div>
                </div>

                <div className="ops-tile is-teal">
                  <span className="tile-kicker">ATTENDANCE &amp; PT</span>
                  <h3>Floor Check-In</h3>
                  <div className="tile-chips">
                    <span>QR Scan</span>
                    <span>Trainers</span>
                    <span>PT Sessions</span>
                  </div>
                </div>

                <div className="ops-tile is-span-2">
                  <div>
                    <span className="tile-kicker" style={{ color: 'var(--coral-text-on-light)' }}>
                      RENEWAL RADAR · NEXT 3 DAYS
                    </span>
                    <h3>Expiring Members &amp; Fee Alerts</h3>
                  </div>
                  <span className="priority-chip">Dues + Invoices</span>
                </div>
              </div>

              <div className="inst-card-head" style={{ marginBottom: 0 }}>
                <span>AUTOMATED OUTREACH CHANNELS</span>
                <small>24/7 LINES</small>
              </div>
              <div className="channel-grid-3">
                <div className="channel-card is-wa">
                  <OfficialWhatsAppIcon className="icon-24" />
                  <div>
                    <strong>WhatsApp</strong>
                    <small>Instant Line</small>
                  </div>
                </div>
                <div className="channel-card">
                  <span className="channel-icon-badge" aria-hidden="true">
                    <MessagePulseIcon className="icon-18" />
                  </span>
                  <div>
                    <strong>SMS</strong>
                    <small>DLT Gateway</small>
                  </div>
                </div>
                <div className="channel-card">
                  <span className="channel-icon-badge is-coral" aria-hidden="true">
                    <MailIcon className="icon-18" />
                  </span>
                  <div>
                    <strong>Email</strong>
                    <small>Brevo / Postal</small>
                  </div>
                </div>
              </div>
            </div>

            <div className="playbook-col">
              <div className="playbook-panel">
                <span className="priority-chip">RBAC · STAFF · FLOOR OPS</span>
                <h3>Owner Mobile Toolkit</h3>
                <div className="tile-chips">
                  <span className="spec-chip-pill">Voice Search</span>
                  <span className="spec-chip-pill">OP-SQLite Vault</span>
                  <span className="spec-chip-pill">Staff Permissions</span>
                  <span className="spec-chip-pill">Live Floor CCTV</span>
                  <span className="spec-chip-pill">Freeze / Pause</span>
                  <span className="spec-chip-pill">Sync Outbox</span>
                </div>
              </div>

              <div className="playbook-panel">
                <div className="showcase-split">
                  <div>
                    <span className="priority-chip is-teal">GYMDECK MARKETPLACE</span>
                    <h3 style={{ marginTop: 10 }}>Sell Supplements &amp; Gear</h3>
                    <div className="tile-chips" style={{ marginTop: 10 }}>
                      <span className="spec-chip-pill">SKU Pricing</span>
                      <span className="spec-chip-pill">Pickup QR</span>
                      <span className="spec-chip-pill">Member Orders</span>
                    </div>
                  </div>
                  <img
                    src={ASSETS.sellerSupplements}
                    alt="GymDeck Seller Storefront supplements cutout"
                    className="cutout-float-img"
                  />
                </div>
              </div>
            </div>
          </div>
        </Tabs.Content>

        {/* TAB 3: OWNER DESKTOP */}
        <Tabs.Content value="owner-desktop" className="radix-tab-panel" style={{ marginTop: 22 }}>
          <div className="playbook-4col">
            <div className="wire-box-light">
              <DesktopIcon className="icon-20" />
              <span className="priority-chip is-teal">POS &amp; FEES</span>
              <h3>Reception Billing</h3>
              <div className="tile-chips">
                <span className="spec-chip-pill">UPI QR Generator</span>
                <span className="spec-chip-pill">PDF Receipts</span>
                <span className="spec-chip-pill">Payment Ledger</span>
              </div>
            </div>

            <div className="wire-box-light">
              <ShieldSignalIcon className="icon-20" />
              <span className="priority-chip is-teal">SQLCIPHER</span>
              <h3>Offline Vault</h3>
              <div className="tile-chips">
                <span className="spec-chip-pill">Encrypted SQLite</span>
                <span className="spec-chip-pill">Facility Mapper</span>
                <span className="spec-chip-pill">Auto Cloud Sync</span>
              </div>
            </div>

            <div className="wire-box-light">
              <LayersHubIcon className="icon-20" />
              <span className="priority-chip is-teal">REPORTS</span>
              <h3>Gym Intelligence</h3>
              <div className="tile-chips">
                <span className="spec-chip-pill">Revenue Trends</span>
                <span className="spec-chip-pill">Attendance Graphs</span>
                <span className="spec-chip-pill">Expiry Radar</span>
              </div>
            </div>

            <div className="wire-box-light" style={{ borderColor: 'var(--coral)' }}>
              <CameraEyeIcon className="icon-20" />
              <span className="priority-chip">FLOOR &amp; COMMS</span>
              <h3>CCTV &amp; Broadcasts</h3>
              <div className="tile-chips">
                <span className="spec-chip-pill">OpenWA QR Pair</span>
                <span className="spec-chip-pill">Email Queue</span>
                <span className="spec-chip-pill">Tauri Updater</span>
              </div>
            </div>
          </div>
        </Tabs.Content>

        {/* TAB 4: CENTRAL & CLOUD */}
        <Tabs.Content value="cloud-central" className="radix-tab-panel" style={{ marginTop: 22 }}>
          <div className="playbook-4col">
            <div className="wire-box-light">
              <LayersHubIcon className="icon-20" />
              <span className="priority-chip is-teal">CENTRAL WEB</span>
              <h3>17 Admin Views</h3>
              <div className="tile-chips">
                <span className="spec-chip-pill">Gym Registry</span>
                <span className="spec-chip-pill">Owner Registry</span>
                <span className="spec-chip-pill">Consent Privacy</span>
              </div>
            </div>

            <div className="wire-box-light">
              <ShieldSignalIcon className="icon-20" />
              <span className="priority-chip is-teal">DISTRIBUTIONS</span>
              <h3>Ad &amp; Signing Studio</h3>
              <div className="tile-chips">
                <span className="spec-chip-pill">Campaign Studio</span>
                <span className="spec-chip-pill">Ed25519 Manifests</span>
                <span className="spec-chip-pill">Rollout Tracks</span>
              </div>
            </div>

            <div className="wire-box-light">
              <SmartphoneIcon className="icon-20" />
              <span className="priority-chip is-teal">22 CLOUD SERVICES</span>
              <h3>24/7 Worker Engine</h3>
              <div className="tile-chips">
                <span className="spec-chip-pill">OpenWA Worker</span>
                <span className="spec-chip-pill">Brevo Mailer</span>
                <span className="spec-chip-pill">Shiprocket Sync</span>
              </div>
            </div>

            <div className="wire-box-light" style={{ borderColor: 'var(--teal)' }}>
              <CameraEyeIcon className="icon-20" />
              <span className="priority-chip is-teal">INFRASTRUCTURE</span>
              <h3>Real-Time Edge</h3>
              <div className="tile-chips">
                <span className="spec-chip-pill">PostgreSQL 16</span>
                <span className="spec-chip-pill">Cloudflare R2</span>
                <span className="spec-chip-pill">CCTV Edge WS</span>
              </div>
            </div>
          </div>
        </Tabs.Content>
      </Tabs.Root>
    </motion.section>
  );
}
