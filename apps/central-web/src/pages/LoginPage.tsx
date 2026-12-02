import React, { useState } from 'react';
import { Lock, AlertCircle, Info } from 'lucide-react';
import { useCentralAuth } from '../auth/AuthContext';
import { CentralApiError } from '../api/centralClient';

export const LoginPage: React.FC = () => {
  const { login, isBusy, sessionNotice, clearNotice } = useCentralAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    clearNotice();

    try {
      await login(email.trim(), password);
      setPassword('');
    } catch (err) {
      if (err instanceof CentralApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to reach GymDeck Central authentication service.');
      }
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-central-bg px-4 py-12">
      <div className="w-full max-w-md rounded-lg border border-central-border bg-central-surface p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-central-accent text-white">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-central-ink">
              GymDeck Central
            </h1>
            <p className="text-xs text-central-ink-subtle">
              Internal Control Centre · Authorized Personnel Only
            </p>
          </div>
        </div>

        {sessionNotice && (
          <div className="mb-4 flex items-start gap-2.5 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-central-ink-muted">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-central-ink-subtle" />
            <span>{sessionNotice}</span>
          </div>
        )}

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
          <div>
            <label
              htmlFor="central-email"
              className="mb-1.5 block text-xs font-medium text-central-ink"
            >
              Company Email
            </label>
            <input
              id="central-email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@gymdeck.in"
              disabled={isBusy}
              className="w-full rounded-md border border-central-border bg-white px-3 py-2 text-sm text-central-ink placeholder:text-slate-400 focus:border-central-accent focus:outline-none focus:ring-1 focus:ring-central-accent disabled:bg-slate-50"
            />
          </div>

          <div>
            <label
              htmlFor="central-password"
              className="mb-1.5 block text-xs font-medium text-central-ink"
            >
              Password
            </label>
            <input
              id="central-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              disabled={isBusy}
              className="w-full rounded-md border border-central-border bg-white px-3 py-2 text-sm text-central-ink placeholder:text-slate-400 focus:border-central-accent focus:outline-none focus:ring-1 focus:ring-central-accent disabled:bg-slate-50"
            />
          </div>

          <button
            type="submit"
            disabled={isBusy}
            className="w-full rounded-md bg-central-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-central-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isBusy ? 'Signing in…' : 'Sign in to Central'}
          </button>
        </form>

        <p className="mt-6 border-t border-central-border pt-4 text-[11px] leading-relaxed text-central-ink-subtle">
          Access is strictly audited and restricted to authorized GymDeck internal administrators.
          Gym-owner or member credentials are not accepted on this portal.
        </p>
      </div>
    </div>
  );
};
