import { useEffect, useState } from 'react';
import { ASSETS } from '../data/ecosystemData';
import {
  AppStoreLogo,
  CheckIcon,
  Chevron,
  FilterIcon,
  GooglePlayLogo,
  GymDeckMark,
  MailIcon,
  MicrosoftStoreLogo,
  NetworkIcon,
  PinIcon,
  SearchIcon,
  SparkleIcon,
} from './BrandIcons';

function OwnerDesktopWindow() {
  return (
    <article className="floating-card job-window" aria-label="GymDeck Owner Desktop preview">
      <div className="window-bar" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div className="job-window-body">
        <div className="job-heading">
          <h2>
            GymDeck Owner
            <br />
            Desktop POS
          </h2>
          <a className="bookmark" href="#mockups" aria-label="Jump to desktop mockup">
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M5 3.5h10v13l-5-3.5-5 3.5v-13Z" />
            </svg>
          </a>
        </div>
        <p className="job-description">
          Tauri v2 reception billing, SQLCipher offline vault &amp; live member dues sync…
        </p>
        <div className="job-location">
          <PinIcon />
          <span>MS Store</span>
          <b />
          <span>Cloud Synced</span>
        </div>
        <div className="company-row">
          <div className="adobe-mark">G</div>
          <div className="company-name">
            Central Web <span>★ Live RBAC</span>
          </div>
          <a href="#mockups" className="interest-button">
            POS Mockup
          </a>
        </div>
      </div>
    </article>
  );
}

function MessagingLinesCard() {
  return (
    <div className="upload-wrap" aria-label="WhatsApp and Email automated delivery lines">
      <div className="upload-outline" />
      <article className="floating-card upload-card">
        <div className="upload-icon">
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M4 5.5h12v8.2H9l-3.2 2.8v-2.8H4V5.5Z" />
          </svg>
        </div>
        <h2>WA + Email</h2>
        <p>OpenWA sessions &amp; Brevo receipts run 24/7.</p>
      </article>
    </div>
  );
}

function OwnerAndCentralCard() {
  return (
    <article className="floating-card profile-card" aria-label="Owner Mobile and Central Web sync status">
      <div className="window-bar" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div className="profile-card-body">
        <h2>Owner + Central</h2>
        <div className="profile-person">
          <img src={ASSETS.runnerCutout} alt="" />
          <div>
            <strong>All 7 Nodes</strong>
            <span>Real-Time Cloud Sync</span>
          </div>
        </div>
        <div className="profile-check">
          <CheckIcon />
          <span>Owner Mobile Ready</span>
        </div>
        <div className="profile-check">
          <CheckIcon />
          <span>Central Admin Connected</span>
        </div>
      </div>
    </article>
  );
}

function MemberPhoneMockup() {
  return (
    <div className="phone" aria-label="GymDeck Member Mobile app preview">
      <div className="phone-screen">
        <div className="phone-status">
          <span className="tabular">9:41</span>
          <div className="dynamic-island" />
          <div className="status-icons">
            <i />
            <i />
            <i />
          </div>
        </div>
        <div className="phone-toolbar">
          <a className="round-icon back-icon" href="#apps" aria-label="View all apps">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M19 12H5m0 0 7-7m-7 7 7 7" />
            </svg>
          </a>
          <strong>GymDeck</strong>
          <a className="round-icon search-icon" href="#topology" aria-label="Inspect data sync">
            <SearchIcon />
          </a>
          <img className="phone-avatar" src={ASSETS.athleteCutout} alt="" />
        </div>
        <div className="phone-filters">
          <a href="#mockups">
            Member <Chevron />
          </a>
          <a href="#stores">
            Play Store <Chevron />
          </a>
          <a className="filter-button" href="#apps" aria-label="Explore modules">
            <FilterIcon />
          </a>
        </div>
        <article className="phone-job">
          <div className="job-company">Today&apos;s Program</div>
          <NetworkIcon />
          <h2>Lower Body Split</h2>
          <div className="skill-tags">
            <span>AI Meal Coach</span>
            <span>Muscle Atlas</span>
          </div>
          <div className="applicants">
            <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <circle cx="9" cy="9" r="7" />
              <path d="M9 5v4l2.6 1.8" />
            </svg>
            1,000+ offline drills synced
          </div>
          <div className="applicant-row">
            <div className="mini-avatars">
              <i />
              <i />
              <i />
              <b className="tabular">7</b>
            </div>
            <span>Real-Time Hub</span>
          </div>
        </article>
        <a className="phone-category" href="#mockups">
          <strong>App Mockups</strong>
          <span>↗</span>
        </a>
      </div>
    </div>
  );
}

export function HeroStage({ onOpenPolicy }) {
  const [submitted, setSubmitted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
  }

  return (
    <section className="stage" id="home" aria-labelledby="hero-title">
      <div className="outer-frame">
        <div className="hero-panel">
          <header className="site-header">
            <a className="brand-contact" href="#home" aria-label="GymDeck home">
              <GymDeckMark className="brand-mark" />
              <span className="contact-divider">/</span>
              <span>hello@gymdeck.in</span>
            </a>

            <nav
              id="hero-primary-nav"
              className={`primary-nav${menuOpen ? ' is-open' : ''}`}
              aria-label="Main navigation"
            >
              <a href="#mockups" onClick={() => setMenuOpen(false)}>Mockups</a>
              <b>·</b>
              <a href="#playbook" onClick={() => setMenuOpen(false)}>Features</a>
              <b>·</b>
              <a href="#apps" onClick={() => setMenuOpen(false)}>Ecosystem</a>
              <b>·</b>
              <button
                type="button"
                className="nav-text-btn"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenPolicy('privacy');
                }}
              >
                Privacy
              </button>
            </nav>

            <div className="header-actions">
              <button
                className="menu-toggle"
                type="button"
                aria-expanded={menuOpen}
                aria-controls="hero-primary-nav"
                aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                onClick={() => setMenuOpen((open) => !open)}
              >
                Menu
              </button>
              <a className="login-link" href="#stores">
                Stores
              </a>
              <a className="header-cta" href="#mockups">
                See Mockups
              </a>
            </div>
          </header>

          <section className="hero-copy">
            <h1 id="hero-title">The Future of Fitness Ops</h1>
            <p>
              Now command Gyms, Members &amp; Shop in one place!
              <br />
              Connected across <strong>Play Store, MS Store &amp; Cloud</strong>
            </p>
            <form id="signup" className="signup-form" onSubmit={handleSubmit}>
              <label className="email-field">
                <MailIcon />
                <input
                  name="email"
                  autoComplete="email"
                  inputMode="email"
                  aria-label="Your gym or work email"
                  type="email"
                  placeholder="owner@ironclub.in"
                  required
                />
              </label>
              <button className="form-cta" type="submit">
                Get Started
              </button>
            </form>
            <p className="form-note" aria-live="polite">
              {submitted
                ? 'Saved! Scroll down to inspect mockups, live sync & deployment channels.'
                : '*7 unified apps · Offline-first SyncOutbox · Automated WhatsApp & Email lines.'}
            </p>
          </section>

          <div className="ambient-orbits" aria-hidden="true">
            <svg viewBox="0 0 1000 500" preserveAspectRatio="none">
              <path d="M120 390c86-179 188-269 352-255 112 9 179 91 240 168M261 458c119-150 174-268 318-275 97-4 160 43 241 122M568 186c126-40 223-16 314 70" />
              <path d="M475 500c47-110 87-179 139-244 81-103 166-143 276-137" />
            </svg>
          </div>

          <svg className="connectors" viewBox="0 0 1000 750" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <marker id="arrow-left" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M1 1 9 5 1 9" fill="none" stroke="#161616" strokeWidth="1.2" />
              </marker>
              <marker id="arrow-right" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
                <path d="M1 1 9 5 1 9" fill="none" stroke="#161616" strokeWidth="1.2" />
              </marker>
            </defs>
            <path d="M265 491c44 3 73 3 105-17 23-14 38-33 59-43" markerStart="url(#arrow-left)" />
            <path d="M645 446c40-8 62-31 95-31 24 0 39 5 64 16" markerEnd="url(#arrow-right)" />
          </svg>

          <div className="hero-artifacts-layer">
            <OwnerDesktopWindow />
            <MessagingLinesCard />
            <MemberPhoneMockup />

            <aside className="active-users-card">
              <div className="emerald-top-row">
                <SparkleIcon />
                <div className="hero-store-icons" title="Google Play, App Store & Microsoft Store">
                  <GooglePlayLogo />
                  <AppStoreLogo />
                  <MicrosoftStoreLogo />
                </div>
              </div>
              <h2>
                7 Unified
                <br />
                Apps &amp;
                <br />
                Lines
              </h2>
            </aside>

            <OwnerAndCentralCard />
          </div>

          <div className="violet-rocks" aria-hidden="true">
            <svg viewBox="0 0 900 360" preserveAspectRatio="none">
              <defs>
                <linearGradient id="violet-fill" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#a68bff" />
                  <stop offset=".52" stopColor="#8050ea" />
                  <stop offset="1" stopColor="#4d31a6" />
                </linearGradient>
              </defs>
              <path d="M28 336 217 81l92 103L418 0l119 137 89-51 246 250Z" fill="url(#violet-fill)" opacity=".84" />
              <path d="M75 350 253 99l103 200L477 55l127 209 57-147 219 233Z" fill="#b7a2ff" opacity=".26" />
              <path d="M220 354 400 139l92 90 100-140 95 245Z" fill="#6537c5" opacity=".52" />
            </svg>
          </div>
        </div>
      </div>

      <svg className="rock-foreground" viewBox="0 0 2048 400" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="rock-shade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#101012" />
            <stop offset=".35" stopColor="#050506" />
            <stop offset="1" stopColor="#030303" />
          </linearGradient>
          <filter id="rock-grain" x="-10%" y="-20%" width="120%" height="150%">
            <feTurbulence type="fractalNoise" baseFrequency=".012 .07" numOctaves="3" seed="11" result="noise" />
            <feColorMatrix in="noise" type="saturate" values="0" result="mono" />
            <feComponentTransfer in="mono" result="grain">
              <feFuncA type="table" tableValues="0 .13" />
            </feComponentTransfer>
            <feComposite in="grain" in2="SourceAlpha" operator="in" result="clipped-grain" />
            <feBlend in="SourceGraphic" in2="clipped-grain" mode="soft-light" />
          </filter>
        </defs>
        <path
          className="rock-back"
          d="M0 183 36 170 73 174 110 155 148 157 181 139 230 142 265 115 300 123 342 145 389 157 432 179 477 184 521 203 574 213 625 215 684 231 741 235 794 250 843 267 882 265 922 271 959 264 1007 251 1053 247 1097 258 1147 264 1199 276 1257 287 1318 295 1370 292 1419 286 1466 279 1513 283 1554 292 1602 304 1643 307 1681 299 1719 281 1756 263 1791 257 1827 259 1866 252 1904 244 1947 230 1986 214 2020 212 2048 216v184H0Z"
          fill="url(#rock-shade)"
        />
        <path
          className="rock-front"
          d="M0 245 48 218 94 205 142 181 181 184 221 167 255 180 292 198 339 208 373 225 425 232 465 249 514 260 556 267 607 273 656 276 703 286 746 298 789 307 835 318 875 323 914 316 951 304 991 294 1027 291 1065 296 1101 310 1138 317 1179 329 1217 336 1250 345 1284 347 1315 345 1352 334 1385 329 1418 332 1453 340 1484 348 1516 353 1556 361 1593 356 1627 345 1663 328 1696 316 1737 311 1770 315 1805 307 1841 298 1874 293 1906 282 1943 265 1972 257 2007 261 2048 257v143H0Z"
          fill="url(#rock-shade)"
          filter="url(#rock-grain)"
        />
        <path
          d="m0 245 45-27 47-13 51-24 41 2 38-16 35 11 35 18 47 10 34 17 53 7 42 17 50 11 44 8"
          fill="none"
          stroke="#333336"
          strokeOpacity=".42"
          strokeWidth="2"
        />
        <path
          d="m1150 319 66 17 36 9 39 2 41-13 38-4 36 11 45 12 44 5 43-14 42-20 37-12 41 4 33-9 40-16 42-7 40-15"
          fill="none"
          stroke="#262629"
          strokeOpacity=".34"
          strokeWidth="2"
        />
      </svg>

      <a className="scroll-cue" href="#mockups" aria-label="Scroll to device mockups and ecosystem">
        <span>Scroll Ecosystem</span>
        <b>↓</b>
      </a>
    </section>
  );
}
