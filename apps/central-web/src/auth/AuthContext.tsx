import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { centralApi, CentralApiError } from '../api/centralClient';
import { CentralAdminProfile } from '../types/central';

export type AuthStep =
  | 'UNAUTHENTICATED'
  | 'MFA_CHALLENGE'
  | 'MFA_ONBOARDING'
  | 'AUTHENTICATED';

interface AuthContextValue {
  step: AuthStep;
  admin: CentralAdminProfile | null;
  mfaChallengeToken: string | null;
  sessionNotice: string | null;
  isBusy: boolean;
  login: (email: string, password: string) => Promise<void>;
  verifyMfa: (input: { totpCode?: string; recoveryCode?: string }) => Promise<void>;
  completeMfaOnboarding: () => Promise<void>;
  logout: () => Promise<void>;
  clearNotice: () => void;
  cancelMfaChallenge: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [step, setStep] = useState<AuthStep>('UNAUTHENTICATED');
  const [admin, setAdmin] = useState<CentralAdminProfile | null>(null);
  const [mfaChallengeToken, setMfaChallengeToken] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const resetToUnauthenticated = useCallback((notice?: string) => {
    centralApi.clearSessionTokens();
    setAdmin(null);
    setMfaChallengeToken(null);
    setStep('UNAUTHENTICATED');
    if (notice) {
      setSessionNotice(notice);
    }
  }, []);

  useEffect(() => {
    centralApi.setOnSessionExpired(() => {
      resetToUnauthenticated('Your session expired or was revoked. Please sign in again.');
    });
  }, [resetToUnauthenticated]);

  const hydrateAuthenticatedAdmin = useCallback(async () => {
    const profile = await centralApi.getMe();
    setAdmin(profile);
    if (!profile.mfaEnabled || !profile.mfaVerified) {
      setStep('MFA_ONBOARDING');
    } else {
      setStep('AUTHENTICATED');
    }
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      setIsBusy(true);
      setSessionNotice(null);
      try {
        const res = await centralApi.login(email, password);
        if (res.mfaRequired) {
          setMfaChallengeToken(res.mfaChallengeToken);
          setStep('MFA_CHALLENGE');
          return;
        }

        centralApi.setSessionTokens({
          accessToken: res.accessToken,
          refreshToken: res.refreshToken,
          csrfToken: res.csrfToken,
        });
        await hydrateAuthenticatedAdmin();
      } finally {
        setIsBusy(false);
      }
    },
    [hydrateAuthenticatedAdmin]
  );

  const verifyMfa = useCallback(
    async (input: { totpCode?: string; recoveryCode?: string }) => {
      if (!mfaChallengeToken) {
        throw new CentralApiError('MFA challenge has expired. Please sign in again.', 401);
      }
      setIsBusy(true);
      setSessionNotice(null);
      try {
        const res = await centralApi.verifyMfaChallenge({
          mfaChallengeToken,
          ...input,
        });
        setMfaChallengeToken(null);
        centralApi.setSessionTokens({
          accessToken: res.accessToken,
          refreshToken: res.refreshToken,
          csrfToken: res.csrfToken,
        });
        await hydrateAuthenticatedAdmin();
      } finally {
        setIsBusy(false);
      }
    },
    [mfaChallengeToken, hydrateAuthenticatedAdmin]
  );

  const completeMfaOnboarding = useCallback(async () => {
    setIsBusy(true);
    try {
      await hydrateAuthenticatedAdmin();
    } finally {
      setIsBusy(false);
    }
  }, [hydrateAuthenticatedAdmin]);

  const logout = useCallback(async () => {
    setIsBusy(true);
    try {
      await centralApi.logout();
    } finally {
      setIsBusy(false);
      resetToUnauthenticated('You have signed out of GymDeck Central.');
    }
  }, [resetToUnauthenticated]);

  const cancelMfaChallenge = useCallback(() => {
    resetToUnauthenticated();
  }, [resetToUnauthenticated]);

  const clearNotice = useCallback(() => {
    setSessionNotice(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        step,
        admin,
        mfaChallengeToken,
        sessionNotice,
        isBusy,
        login,
        verifyMfa,
        completeMfaOnboarding,
        logout,
        clearNotice,
        cancelMfaChallenge,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useCentralAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useCentralAuth must be used inside AuthProvider');
  }
  return ctx;
}
