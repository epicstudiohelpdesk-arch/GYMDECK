import { motion } from 'framer-motion';
import { STORE_CHANNELS } from '../data/ecosystemData';
import {
  AppStoreLogo,
  ArrowUpRightIcon,
  GooglePlayLogo,
  GymDeckMark,
  MicrosoftStoreLogo,
  StorePillBadge,
} from './BrandIcons';

export function PlatformFooter({ onOpenDialog }) {
  return (
    <motion.section
      className="eco-section"
      id="stores"
      aria-labelledby="stores-title"
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="eco-section-head">
        <div>
          <span className="eco-eyebrow">05 // STORE &amp; INFRASTRUCTURE DISTRIBUTION</span>
          <h2 id="stores-title" className="eco-heading">
            Ready for Play Store &amp; MS Store.
          </h2>
        </div>
        <p className="eco-subcopy">
          Single ARM64/x86 Docker stack paired with Cloudflare R2 media delivery and HTTPS email
          automation—deployable from 1,000+ early members onward.
        </p>
      </div>

      <div className="stores-grid">
        {STORE_CHANNELS.map((ch) => (
          <article key={ch.index} className="store-card">
            <div>
              <div className="store-head">
                {ch.index === 'A' ? (
                  <div className="store-logo-cluster">
                    <GooglePlayLogo className="icon-24" />
                    <AppStoreLogo className="icon-24" />
                  </div>
                ) : ch.index === 'B' ? (
                  <div className="store-logo-cluster">
                    <MicrosoftStoreLogo className="icon-24" />
                  </div>
                ) : (
                  <span className="store-letter">{ch.index}</span>
                )}
                <code>{ch.packages}</code>
              </div>
              <h3 style={{ marginTop: 14 }}>{ch.platform}</h3>
              <ul style={{ marginTop: 12 }}>
                {ch.highlights.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="store-card-badges">
              {ch.index === 'A' && (
                <>
                  <StorePillBadge store="play" caption="GET IT ON" title="Google Play" />
                  <StorePillBadge store="appstore" caption="Download on the" title="App Store" />
                </>
              )}
              {ch.index === 'B' && (
                <StorePillBadge store="microsoft" caption="Get it from" title="Microsoft" />
              )}
              {ch.index === 'C' && (
                <span className="cloud-ready-chip">ARM64 · x86 · R2 · Brevo Free Tier</span>
              )}
            </div>
          </article>
        ))}
      </div>

      {/* Unified Brand Signature + Footer */}
      <footer className="eco-footer-shell">
        <div className="signature-brand-row">
          <div>
            <div className="signature-kicker-row">
              <span role="img" aria-label="India">🇮🇳</span>
              <span>ENGINEERED IN INDIA</span>
            </div>
            <h3 className="signature-headline">
              Made with <span className="signature-heart">♥</span> in India
            </h3>
            <p className="signature-sub">Built for the People Who Build Stronger People.</p>
          </div>

          <div className="signature-right-brand">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span className="signature-wordmark ethnocentric-word">GYMDECK</span>
              <span className="signature-descriptor">FITNESS MANAGEMENT PLATFORM</span>
            </div>
            <a className="eco-footer-cta" href="#home">
              <span>Back to Simulator</span>
              <ArrowUpRightIcon className="icon-16" />
            </a>
          </div>
        </div>

        <div className="eco-footer-bottom">
          <div className="eco-footer-brand">
            <GymDeckMark className="footer-mark" />
            <span>Member · Owner Mobile · Owner Desktop · Central · Cloud</span>
          </div>

          <nav className="eco-footer-nav" aria-label="Footer navigation">
            <a href="#mockups">Mobile &amp; POS</a>
            <a href="#playbook">Features</a>
            <a href="#apps">Ecosystem</a>
            <a href="#topology">Sync</a>
            <button type="button" onClick={() => onOpenDialog('privacy')}>
              Privacy Policy
            </button>
            <button type="button" onClick={() => onOpenDialog('support')}>
              Store Support
            </button>
          </nav>
        </div>
      </footer>
    </motion.section>
  );
}
