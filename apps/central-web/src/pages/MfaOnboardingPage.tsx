import React, { useEffect, useState } from 'react';
import { ShieldAlert, Copy, Download, CheckCircle2, AlertCircle, LogOut } from 'lucide-react';
import { centralApi, CentralApiError } from '../api/centralClient';
import { useCentralAuth } from '../auth/AuthContext';
import { CentralMfaSetupResponse } from '../types/central';
import { QrCodeSvg } from '../components/QrCodeSvg';

export const MfaOnboardingPage: React.FC = () => {
  const { admin, completeMfaOnboarding, logout } = useCentralAuth();
  const [setupData, setSetupData] = useState<CentralMfaSetupResponse | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [acknowledgedBackup, setAcknowledgedBackup] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [loadingSetup, setLoadingSetup] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await centralApi.setupMfa();
        if (active) {
          setSetupData(res);
        }
      } catch (err) {
        if (active) {
          setErrorMessage(
            err instanceof CentralApiError ? err.message : 'Failed to initialize MFA setup.'
          );
        }
      } finally {
        if (active) setLoadingSetup(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleEnableSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const res = await centralApi.enableMfa(totpCode.trim());
      setTotpCode('');
      setSetupData(null);
      setRecoveryCodes(res.recoveryCodes);
    } catch (err) {
      setErrorMessage(
        err instanceof CentralApiError ? err.message : 'Invalid TOTP verification code.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadRecoveryCodes = () => {
    if (!recoveryCodes) return;
    const content = [
      'GymDeck Central — One-Time MFA Backup Recovery Codes',
      `Account: ${admin?.email ?? 'Internal Admin'}`,
      `Generated: ${new Date().toISOString()}`,
      '',
      ...recoveryCodes,
      '',
      'Each code can be used once. Store offline in an approved secrets vault.',
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gymdeck-central-recovery-codes.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFinish = async () => {
    setRecoveryCodes(null);
    await completeMfaOnboarding();
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-central-bg px-4 py-10">
      <div className="w-full max-w-xl rounded-lg border border-central-border bg-central-surface p-8 shadow-sm">
        <div className="mb-6 flex items-start justify-between gap-4 border-b border-central-border pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-central-accent-soft text-central-accent">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-central-ink">
                Mandatory MFA Enrollment
              </h1>
              <p className="text-xs text-central-ink-subtle">
                {admin?.email} · Multi-factor authentication is required before accessing Central.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-1.5 rounded border border-central-border px-2.5 py-1.5 text-xs font-medium text-central-ink-muted hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {recoveryCodes ? (
          <div className="space-y-5">
            <div className="flex items-start gap-2.5 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <div>
                <p className="font-semibold">Two-factor authentication is now enabled.</p>
                <p className="mt-0.5 text-emerald-800">
                  Save these single-use recovery codes now. They will never be shown again.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-md border border-central-border bg-slate-50 p-4 font-mono text-xs text-central-ink">
              {recoveryCodes.map((code) => (
                <div
                  key={code}
                  className="rounded border border-central-border bg-white px-2.5 py-1.5 text-center"
                >
                  {code}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadRecoveryCodes}
                className="inline-flex items-center gap-1.5 rounded-md border border-central-border bg-white px-3 py-2 text-xs font-medium text-central-ink hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Download .txt
              </button>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(recoveryCodes.join('\n'));
                  setCopiedCodes(true);
                  setTimeout(() => setCopiedCodes(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-central-border bg-white px-3 py-2 text-xs font-medium text-central-ink hover:bg-slate-50"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedCodes ? 'Copied' : 'Copy all codes'}
              </button>
            </div>

            <label className="flex items-center gap-2 text-xs text-central-ink-muted">
              <input
                type="checkbox"
                checked={acknowledgedBackup}
                onChange={(e) => setAcknowledgedBackup(e.target.checked)}
                className="h-4 w-4 rounded border-central-border text-central-accent focus:ring-central-accent"
              />
              I have securely stored these recovery codes and understand they cannot be viewed again.
            </label>

            <button
              type="button"
              disabled={!acknowledgedBackup}
              onClick={() => void handleFinish()}
              className="w-full rounded-md bg-central-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-central-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              Continue to GymDeck Central
            </button>
          </div>
        ) : loadingSetup ? (
          <div className="py-12 text-center text-sm text-central-ink-subtle">
            Generating encrypted TOTP provisioning key…
          </div>
        ) : setupData ? (
          <div className="space-y-6">
            <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
              <div className="shrink-0">
                <QrCodeSvg value={setupData.otpAuthUri} size={172} />
              </div>

              <div className="flex-1 space-y-3 text-xs text-central-ink-muted">
                <p className="font-medium text-central-ink">
                  1. Scan this QR code with your authenticator app
                </p>
                <p>
                  Use Google Authenticator, 1Password, Authy, or any RFC 6238 TOTP authenticator.
                </p>
                <div>
                  <span className="mb-1 block text-[11px] font-medium text-central-ink-subtle">
                    Manual Setup Key
                  </span>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 break-all rounded border border-central-border bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-central-ink">
                      {setupData.manualEntrySecret}
                    </code>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(setupData.manualEntrySecret);
                        setCopiedSecret(true);
                        setTimeout(() => setCopiedSecret(false), 2000);
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded border border-central-border px-2.5 py-1.5 text-[11px] font-medium text-central-ink hover:bg-slate-50"
                    >
                      <Copy className="h-3 w-3" />
                      {copiedSecret ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <form onSubmit={handleEnableSubmit} className="space-y-3 border-t border-central-border pt-5">
              <label
                htmlFor="central-enable-totp"
                className="block text-xs font-medium text-central-ink"
              >
                2. Enter the 6-digit code generated by your authenticator to confirm
              </label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  id="central-enable-totp"
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  disabled={submitting}
                  className="w-full rounded-md border border-central-border bg-white px-3 py-2 text-center font-mono text-base tracking-[0.25em] text-central-ink focus:border-central-accent focus:outline-none focus:ring-1 focus:ring-central-accent sm:w-44"
                />
                <button
                  type="submit"
                  disabled={submitting || totpCode.length !== 6}
                  className="flex-1 rounded-md bg-central-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-central-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? 'Activating MFA…' : 'Verify & Activate MFA'}
                </button>
              </div>
            </form>
          </div>
        ) : null}
      </div>
    </div>
  );
};
