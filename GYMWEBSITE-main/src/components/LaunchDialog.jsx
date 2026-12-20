import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';

export function LaunchDialog({ mode, onOpenChange }) {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const open = Boolean(mode);
  const isEarlyAccess = mode === 'early-access';
  const isPrivacy = mode === 'privacy';

  function handleSubmit(event) {
    event.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
  }

  function handleOpenChange(nextOpen) {
    if (!nextOpen) {
      setSubmitted(false);
      onOpenChange(null);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                className="radix-dialog-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
              />
            </Dialog.Overlay>

            <Dialog.Content asChild>
              <motion.div
                className="radix-dialog-content"
                initial={{ opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.97 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="modal-header">
                  <span className="modal-kicker">
                    {isEarlyAccess
                      ? 'GYMDECK SUITE · LAUNCH ACCESS'
                      : isPrivacy
                      ? 'STORE COMPLIANCE · PRIVACY POLICY'
                      : 'GYMDECK · TECHNICAL SUPPORT'}
                  </span>

                  <Dialog.Close asChild>
                    <button type="button" className="modal-close" aria-label="Close dialog">
                      ✕
                    </button>
                  </Dialog.Close>
                </div>

                <Dialog.Title className="radix-dialog-title">
                  {isEarlyAccess
                    ? 'Request Mobile & Desktop Early Access'
                    : isPrivacy
                    ? 'GymDeck Data & Privacy Policy'
                    : 'Store & Account Support'}
                </Dialog.Title>

                <Dialog.Description className="radix-dialog-desc">
                  {isEarlyAccess
                    ? 'Get launch links for GymDeck Member (Google Play / iOS), Owner Mobile, and Owner Desktop POS.'
                    : isPrivacy
                    ? 'Transparent store disclosures for health metrics, camera scanning, GPS runs, and offline vaults.'
                    : 'Direct developer support channels for store releases and multi-gym onboarding.'}
                </Dialog.Description>

                {isEarlyAccess ? (
                  <form className="modal-form" onSubmit={handleSubmit}>
                    <div className="modal-input-row">
                      <input
                        className="modal-input"
                        type="email"
                        name="email"
                        autoComplete="email"
                        inputMode="email"
                        aria-label="Work or gym email"
                        placeholder="owner@ironclub.in"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                      <button type="submit" className="modal-submit-btn">
                        {submitted ? 'Saved' : 'Join Launch List'}
                      </button>
                    </div>
                    <p role="status" aria-live="polite" className="modal-body">
                      {submitted
                        ? `Request noted for ${email}. Official Google Play, App Store & Microsoft Store rollout links are prioritized for Member & Owner Mobile.`
                        : 'Works standalone for individual athletes or paired with an entire GymDeck facility.'}
                    </p>
                  </form>
                ) : isPrivacy ? (
                  <div className="modal-body">
                    <p>
                      <strong>Fitness, Nutrition &amp; Transformation Records:</strong> Workouts, food logs,
                      body metrics, and private transformation photos remain scoped to the authenticated
                      account in encrypted local MMKV/SQLCipher storage and synchronized cloud databases.
                    </p>
                    <p>
                      <strong>Device Permissions:</strong> Camera (AI meal vision, machine classifier,
                      pose rep counter), GPS Location (outdoor runs), and Microphone (owner voice search)
                      activate only upon explicit user action.
                    </p>
                    <p>
                      <strong>Facility Messaging:</strong> Attendance receipts and WhatsApp/Email renewals
                      run strictly between members and their connected gym.
                    </p>
                  </div>
                ) : (
                  <div className="modal-body">
                    <p>
                      <strong>Supported Platforms:</strong> GymDeck Member (Google Play / iOS), GymDeck
                      Owner Mobile (Google Play / iOS), and GymDeck Owner Desktop (Microsoft Store / macOS).
                    </p>
                    <p>
                      <strong>Account Deletion &amp; Data Export:</strong> Available directly inside
                      in-app Account Settings or via <code>hello@gymdeck.in</code>.
                    </p>
                  </div>
                )}
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
