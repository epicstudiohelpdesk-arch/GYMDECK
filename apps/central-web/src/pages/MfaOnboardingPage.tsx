import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, LogOut, ShieldCheck } from 'lucide-react';
import { useCentralAuth } from '../auth/AuthContext';
import { centralApi, CentralApiError } from '../api/centralClient';
import { QrCodeSvg } from '../components/QrCodeSvg';
import { Banner, Button } from '../components/ui';

export function MfaOnboardingPage() {
  const { admin, completeMfaOnboarding, logout } = useCentralAuth();
  const [setupData, setSetupData] = useState<{ secret: string; otpAuthUri: string } | null>(null);
  const [code, setCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [loadingSetup, setLoadingSetup] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadSetup() {
      setLoadingSetup(true);
      setError(null);
      try {
        const res = await centralApi.setupMfa();
        if (active) {
          setSetupData({ secret: res.manualEntrySecret, otpAuthUri: res.otpAuthUri });
        }
      } catch (err) {
        if (active) {
          setError(err instanceof CentralApiError ? err.message : 'Unable to start MFA setup.');
        }
      } finally {
        if (active) setLoadingSetup(false);
      }
    }
    void loadSetup();
    return () => {
      active = false;
    };
  }, []);

  async function handleEnable(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await centralApi.enableMfa(code.trim());
      setRecoveryCodes(res.recoveryCodes);
    } catch (err) {
      setError(err instanceof CentralApiError ? err.message : 'Failed to verify authenticator code.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopySecret() {
    if (!setupData?.secret) return;
    void navigator.clipboard.writeText(setupData.secret);
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 2000);
  }

  function handleDownloadRecoveryCodes() {
    if (!recoveryCodes) return;
    const content = [
      'GymDeck Central — MFA Recovery Codes',
      `Operator: ${admin?.email ?? ''}`,
      `Generated: ${new Date().toISOString()}`,
      '',
      ...recoveryCodes,
      '',
      'Store these codes in a secure password manager. Each code can be used once.',
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gymdeck-central-recovery-codes.txt';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-central-canvas flex items-center justify-center p-6">
      <div className="w-full max-w-2xl rounded-2xl bg-white border border-central-border shadow-card overflow-hidden">
        <div className="bg-central-obsidian text-white px-6 py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-central-accent/20 border border-central-accent/40 flex items-center justify-center text-central-accent shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-central-accent">
                Mandatory Security Onboarding
              </div>
              <h1 className="text-lg font-extrabold tracking-tight">
                {recoveryCodes ? 'Save Your Recovery Codes' : 'Enroll Authenticator App'}
              </h1>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void logout()}
            leftIcon={<LogOut className="w-3.5 h-3.5" />}
            className="text-slate-300 hover:text-white hover:bg-white/10"
          >
            Sign out
          </Button>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {error && (
            <Banner tone="error" title="MFA Setup Error">
              {error}
            </Banner>
          )}

          {recoveryCodes ? (
            <div className="space-y-5">
              <Banner tone="warning" title="One-time display">
                Store these single-use recovery codes in a password manager before continuing. You
                will not be able to view them again.
              </Banner>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {recoveryCodes.map((rc) => (
                  <div
                    key={rc}
                    className="rounded-xl border border-central-border bg-central-surface-subtle px-3 py-2.5 text-center font-mono text-xs font-bold text-central-ink tracking-wider"
                  >
                    {rc}
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <Button
                  variant="secondary"
                  onClick={handleDownloadRecoveryCodes}
                  leftIcon={<Download className="w-4 h-4" />}
                >
                  Download .txt
                </Button>
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => void completeMfaOnboarding()}
                >
                  I Have Saved My Codes — Enter Central
                </Button>
              </div>
            </div>
          ) : loadingSetup ? (
            <div className="py-12 text-center text-xs text-central-muted">
              Generating TOTP provisioning secret...
            </div>
          ) : setupData ? (
            <div className="grid md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-5 flex flex-col items-center justify-center rounded-2xl border border-central-border bg-central-surface-subtle p-5">
                <div className="bg-white p-3 rounded-xl border border-central-border shadow-xs">
                  <QrCodeSvg value={setupData.otpAuthUri} size={172} />
                </div>
                <div className="text-[11px] font-semibold text-central-muted mt-3 text-center">
                  Scan with 1Password, Google Authenticator, or Authy
                </div>
              </div>

              <div className="md:col-span-7 space-y-4">
                <div>
                  <div className="text-xs font-bold text-central-ink mb-1">
                    Manual Setup Key
                  </div>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 rounded-xl border border-central-border bg-central-surface-subtle px-3 py-2 font-mono text-xs text-central-ink break-all">
                      {setupData.secret}
                    </code>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleCopySecret}
                      leftIcon={
                        copiedSecret ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )
                      }
                    >
                      {copiedSecret ? 'Copied' : 'Copy'}
                    </Button>
                  </div>
                </div>

                <form onSubmit={handleEnable} className="space-y-3 pt-2 border-t border-central-border">
                  <div>
                    <label className="block text-xs font-bold text-central-ink mb-1.5">
                      Confirm 6-Digit Code
                    </label>
                    <input
                      type="text"
                      required
                      inputMode="numeric"
                      maxLength={6}
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="000000"
                      className="central-input font-mono text-center text-lg tracking-[0.28em]"
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    loading={submitting}
                    className="w-full"
                  >
                    {submitting ? 'Activating MFA...' : 'Verify & Enable MFA'}
                  </Button>
                </form>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
