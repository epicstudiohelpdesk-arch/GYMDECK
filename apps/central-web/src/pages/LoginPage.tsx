import React, { useState } from 'react';
import { ArrowRight, KeyRound, Lock, ShieldCheck, Terminal } from 'lucide-react';
import { useCentralAuth } from '../auth/AuthContext';
import { CentralApiError } from '../api/centralClient';
import { Banner, Button } from '../components/ui';

export function LoginPage() {
  const { login, isBusy, sessionNotice, clearNotice } = useCentralAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    clearNotice();
    try {
      await login(email.trim(), password);
    } catch (err) {
      if (err instanceof CentralApiError) {
        setError(err.message);
      } else {
        setError('Unable to reach Central authentication service.');
      }
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-central-canvas">
      {/* Left Obsidian Command Panel */}
      <div className="hidden lg:flex lg:col-span-5 bg-central-obsidian text-white flex-col justify-between p-10 relative overflow-hidden border-r border-central-obsidian-border">
        <div
          className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full opacity-25 blur-3xl"
          style={{ background: 'radial-gradient(circle, #F4511E 0%, transparent 70%)' }}
        />
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-central-accent to-orange-600 flex items-center justify-center font-extrabold text-sm shadow-sm">
            GD
          </div>
          <div>
            <div className="text-sm font-extrabold tracking-tight">GymDeck Central</div>
            <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
              Executive Control Centre
            </div>
          </div>
        </div>

        <div className="relative z-10 space-y-6 my-auto">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] border border-white/10 px-3 py-1 text-[11px] font-semibold text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Internal Platform Governance Plane
          </div>
          <h1 className="text-3xl xl:text-4xl font-extrabold tracking-tight leading-[1.15]">
            Command the entire GymDeck ecosystem from one surface.
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed max-w-md">
            Monitor live gym installations, govern marketplace catalogs, enforce privacy consents,
            and manage zero-trust administrative access with hardware-backed MFA.
          </p>

          <div className="grid grid-cols-1 gap-3 pt-2">
            {[
              {
                icon: <ShieldCheck className="w-4 h-4 text-central-accent" />,
                title: 'Zero-Trust Admin Sessions',
                desc: 'TOTP verification & recovery-code enforcement on every login.',
              },
              {
                icon: <Terminal className="w-4 h-4 text-emerald-400" />,
                title: 'Real-Time Telemetry & Audit',
                desc: 'Live node heartbeats, release channels, and immutable audit trails.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="flex items-start gap-3 rounded-xl bg-white/[0.04] border border-white/10 p-3.5"
              >
                <div className="w-8 h-8 rounded-lg bg-white/[0.06] flex items-center justify-center shrink-0">
                  {item.icon}
                </div>
                <div>
                  <div className="text-xs font-bold text-white">{item.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-[11px] text-slate-500 border-t border-white/10 pt-5">
          <span>GymDeck Internal Operations</span>
          <span className="font-mono">RBAC + TOTP Enforced</span>
        </div>
      </div>

      {/* Right Sign-In Form */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-central-obsidian text-white font-extrabold flex items-center justify-center text-sm">
              GD
            </div>
            <div>
              <div className="text-base font-extrabold tracking-tight text-central-ink">
                GymDeck Central
              </div>
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-central-muted">
                Control Centre
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-central-border shadow-card p-6 sm:p-8 space-y-6">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-central-accent mb-1.5">
                <Lock className="w-3.5 h-3.5" />
                Operator Sign In
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight text-central-ink">
                Welcome back
              </h2>
              <p className="text-xs text-central-muted mt-1">
                Sign in with your internal GymDeck Central operator credentials.
              </p>
            </div>

            {sessionNotice && (
              <Banner tone="warning" title="Session Notice">
                {sessionNotice}
              </Banner>
            )}

            {error && (
              <Banner tone="error" title="Authentication Failed">
                {error}
              </Banner>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-central-ink mb-1.5">
                  Work Email
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@gymdeck.in"
                  className="central-input"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-central-ink mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="central-input"
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={isBusy}
                rightIcon={<ArrowRight className="w-4 h-4" />}
                className="w-full"
              >
                {isBusy ? 'Authenticating...' : 'Continue to Central'}
              </Button>
            </form>

            <div className="pt-4 border-t border-central-border flex items-center gap-2 text-[11px] text-central-muted">
              <KeyRound className="w-3.5 h-3.5 shrink-0 text-central-accent" />
              <span>Multi-factor authentication is mandatory for all Central accounts.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
