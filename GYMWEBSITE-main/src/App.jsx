import { useEffect, useRef, useState } from 'react';
import { useKineticParallax } from './hooks/useKineticScroll';
import { StickyNavbar } from './components/StickyNavbar';
import { HeroStage } from './components/HeroStage';
import { ArchCutoutDivider } from './components/CutoutPrimitives';
import { MockupShowcase } from './components/MockupShowcase';
import { VisualFeaturePlaybook } from './components/VisualFeaturePlaybook';
import { EcosystemBento } from './components/EcosystemBento';
import { TopologySimulator } from './components/TopologySimulator';
import { PlatformFooter } from './components/PlatformFooter';

function PolicyModal({ mode, onClose }) {
  const dialogRef = useRef(null);
  const previousFocusRef = useRef(null);
  const isPrivacy = mode === 'privacy';

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (mode) {
      previousFocusRef.current = document.activeElement;
      if (!dialog.open) {
        dialog.showModal();
      }
      const closeBtn = dialog.querySelector('.modal-close');
      closeBtn?.focus();
    } else if (dialog.open) {
      dialog.close();
      previousFocusRef.current?.focus?.();
    }
  }, [mode]);

  return (
    <dialog
      ref={dialogRef}
      className="policy-dialog"
      aria-labelledby="modal-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      {mode && (
        <div className="modal-panel">
          <div className="modal-header">
            <span className="modal-kicker">
              {isPrivacy ? 'STORE COMPLIANCE · PRIVACY POLICY' : 'GYMDECK · TECHNICAL SUPPORT'}
            </span>
            <button type="button" className="modal-close" onClick={onClose} aria-label="Close policy dialog">
              ✕
            </button>
          </div>

          <h2 id="modal-title">
            {isPrivacy ? 'GymDeck Data & Privacy Policy' : 'Store & Account Support'}
          </h2>

          {isPrivacy ? (
            <div className="modal-body">
              <p>
                <strong>Fitness, Nutrition &amp; Body Transformation Data:</strong> Workout history,
                meal records, measurements, and private transformation photos remain scoped to the
                authenticated member account inside encrypted local and cloud storage.
              </p>
              <p>
                <strong>Device Permissions:</strong> Camera (meal scanning, machine classification, form
                coach), GPS Location (run routes), and Microphone (optional voice prompts) activate only
                when explicitly triggered by the user.
              </p>
              <p>
                <strong>Gym Membership &amp; Messaging:</strong> Attendance, payment receipts, and
                automated WhatsApp/Email reminders run only between members and their chosen facility.
              </p>
            </div>
          ) : (
            <div className="modal-body">
              <p>
                <strong>Supported Releases:</strong> GymDeck Member (Google Play / iOS), GymDeck
                Owner Mobile (Google Play / iOS), and GymDeck Owner Desktop (Microsoft Store / macOS).
              </p>
              <p>
                <strong>Data Export &amp; Account Deletion:</strong> Members and gym owners can request
                data export or account deletion directly via in-app settings or email support.
              </p>
              <p className="modal-contact">SUPPORT · hello@gymdeck.in</p>
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}

export default function App() {
  const [policyMode, setPolicyMode] = useState(null);
  useKineticParallax();

  return (
    <div className="site-root">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <StickyNavbar onOpenPolicy={setPolicyMode} />
      <main id="main-content" tabIndex={-1}>
        <HeroStage onOpenPolicy={setPolicyMode} />

        <div className="ecosystem-below">
          <div className="fluted-backdrop-grid" aria-hidden="true" />
          <ArchCutoutDivider fillBelow="#040508" />
          <MockupShowcase />
          <VisualFeaturePlaybook />
          <EcosystemBento />
          <TopologySimulator />
          <PlatformFooter onOpenPolicy={setPolicyMode} />
        </div>
      </main>

      <PolicyModal mode={policyMode} onClose={() => setPolicyMode(null)} />
    </div>
  );
}
