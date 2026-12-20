import { useEffect, useState } from 'react';
import { useSectionPinnedNav } from '../hooks/useKineticScroll';
import {
  AppStoreLogo,
  GooglePlayLogo,
  GymDeckMark,
  MicrosoftStoreLogo,
} from './BrandIcons';

export function StickyNavbar({ onOpenDialog }) {
  const pinned = useSectionPinnedNav('mockups');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  return (
    <header
      className={`sticky-top-nav ${pinned ? 'is-pinned' : ''}`}
      aria-hidden={!pinned}
      inert={!pinned}
    >
      <div className="sticky-nav-inner">
        <a href="#home" className="sticky-brand">
          <GymDeckMark className="sticky-brand-svg" />
          <span className="ethnocentric-word">GYMDECK</span>
        </a>

        <nav
          id="sticky-mobile-menu"
          className={`sticky-links ${mobileMenuOpen ? 'is-open' : ''}`}
          aria-label="Sticky ecosystem navigation"
        >
          <a href="#mockups" onClick={() => setMobileMenuOpen(false)}>
            Mobile &amp; POS
          </a>
          <a href="#playbook" onClick={() => setMobileMenuOpen(false)}>
            Features
          </a>
          <a href="#apps" onClick={() => setMobileMenuOpen(false)}>
            Ecosystem (7)
          </a>
          <a href="#topology" onClick={() => setMobileMenuOpen(false)}>
            Live Sync
          </a>
          <a href="#stores" onClick={() => setMobileMenuOpen(false)}>
            Stores
          </a>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenDialog('privacy');
            }}
          >
            Privacy
          </button>
        </nav>

        <div className="sticky-actions">
          <div className="sticky-store-icons" title="Google Play, App Store & Microsoft Store">
            <GooglePlayLogo className="icon-16" />
            <AppStoreLogo className="icon-16" />
            <MicrosoftStoreLogo className="icon-16" />
          </div>

          <button
            type="button"
            className="sticky-menu-btn"
            aria-expanded={mobileMenuOpen}
            aria-controls="sticky-mobile-menu"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileMenuOpen((v) => !v)}
          >
            Menu
          </button>

          <button
            type="button"
            className="sticky-cta"
            onClick={() => onOpenDialog('early-access')}
          >
            Launch
          </button>
        </div>
      </div>
    </header>
  );
}
