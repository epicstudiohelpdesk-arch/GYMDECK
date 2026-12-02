import React, { useState } from 'react';
import { ShieldCheck, AlertCircle, ArrowLeft } from 'lucide-react';
import { useCentralAuth } from '../auth/AuthContext';
import { CentralApiError } from '../api/centralClient';

export const MfaChallengePage: React.FC = () => {
  const { verifyMfa, cancelMfaChallenge, isBusy } = useCentralAuth();
  const [useRecovery, setUseRecovery] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    try {
      if (useRecovery) {
        await verifyMfa({ recoveryCode: recoveryCode.trim() });
        setRecoveryCode('');
      } else {
        await verifyMfa({ totpCode: totpCode.trim() });
        setTotpCode('');
      }
    } catch (err) {
      if (err instanceof CentralApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Failed to verify MFA code.');
      }
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-central-bg px-4 py-12">
      <div className="w-full max-w-md rounded-lg border border-central-border bg-central-surface p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-central-accent-soft text-central-accent">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-central-ink">
              Two-Factor Verification
            </h1>
            <p className="text-xs text-central-ink-subtle">
              {useRecovery
                ? 'Enter a single-use backup recovery code'
                : 'Enter the 6-digit code from your authenticator app'}
            </p>
          </div>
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

        <form onSubmit={handleSubmit} className="space-y-4">
          {!useRecovery ? (
            <div>
              <label
                htmlFor="central-totp"
                className="mb-1.5 block text-xs font-medium text-central-ink"
              >
                Authenticator Code
              </label>
              <input
                id="central-totp"
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                autoComplete="one-time-code"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                disabled={isBusy}
                className="w-full rounded-md border border-central-border bg-white px-3 py-2.5 text-center font-mono text-lg tracking-[0.3em] text-central-ink placeholder:text-slate-300 focus:border-central-accent focus:outline-none focus:ring-1 focus:ring-central-accent"
              />
            </div>
          ) : (
            <div>
              <label
                htmlFor="central-recovery"
                className="mb-1.5 block text-xs font-medium text-central-ink"
              >
                Backup Recovery Code
              </label>
              <input
                id="central-recovery"
                type="text"
                required
                value={recoveryCode}
                onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                placeholder="XXXXX-XXXXX"
                disabled={isBusy}
                className="w-full rounded-md border border-central-border bg-white px-3 py-2.5 text-center font-mono text-sm tracking-wider text-central-ink placeholder:text-slate-300 focus:border-central-accent focus:outline-none focus:ring-1 focus:ring-central-accent"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={isBusy}
            className="w-full rounded-md bg-central-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-central-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isBusy ? 'Verifying…' : 'Verify & Continue'}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between border-t border-central-border pt-4 text-xs">
          <button
            type="button"
            onClick={() => {
              setErrorMessage(null);
              setUseRecovery((prev) => !prev);
            }}
            className="font-medium text-central-accent hover:text-central-accent-hover"
          >
            {useRecovery ? 'Use authenticator code instead' : 'Use backup recovery code'}
          </button>

          <button
            type="button"
            onClick={cancelMfaChallenge}
            className="inline-flex items-center gap-1 text-central-ink-subtle hover:text-central-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to sign in
          </button>
        </div>
      </div>
    </div>
  );
};
