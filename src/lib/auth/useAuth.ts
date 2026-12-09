import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  clearAuthMessages, deleteAccount, getAuthState, mfaChallengeAndVerify, mfaEnroll, mfaUnenroll, mfaVerify, resendVerification,
  sendPasswordReset, signIn, signOut, signUp, subscribeAuth, updatePassword, type AuthState, type MfaEnrollment, type Result,
} from './auth';
import { cooldownLeft } from './errors';

export interface UseAuth extends Omit<AuthState, 'mfa'> {
  emailVerified: boolean;
  /** Seconds before another verification / reset email may be requested (ticks down). */
  resendIn: number;
  signUp: (email: string, password: string) => Promise<Result<{ needsVerification: boolean }>>;
  signIn: (email: string, password: string) => Promise<Result<{ needsMfa: boolean }>>;
  sendPasswordReset: (email: string) => Promise<Result>;
  updatePassword: (newPassword: string) => Promise<Result>;
  resendVerification: (email: string) => Promise<Result>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<Result>;
  clearMessages: () => void;
  mfa: AuthState['mfa'] & {
    enroll: () => Promise<Result<MfaEnrollment>>;
    verify: (factorId: string, code: string) => Promise<Result>;
    challengeAndVerify: (code: string) => Promise<Result>;
    unenroll: (factorId: string) => Promise<Result>;
  };
}

/**
 * Email + password sign-in with email verification, reset by email, optional authenticator-app 2FA.
 * Hide all account UI when `authEnabled` is false. Use checkPassword() from 'lib/auth/password' for the live meter.
 */
export function useAuth(): UseAuth {
  const s = useSyncExternalStore(subscribeAuth, getAuthState, getAuthState);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!s.lastEmailAt) return;
    setNow(Date.now());
    const id = setInterval(() => { const t = Date.now(); setNow(t); if (cooldownLeft(s.lastEmailAt, t) === 0) clearInterval(id); }, 1000);
    return () => clearInterval(id);
  }, [s.lastEmailAt]);
  const api = useMemo(() => ({
    signUp, signIn, sendPasswordReset, updatePassword, resendVerification, signOut, deleteAccount, clearMessages: clearAuthMessages,
  }), []);
  const mfa = useMemo(() => ({ ...s.mfa, enroll: mfaEnroll, verify: mfaVerify, challengeAndVerify: mfaChallengeAndVerify, unenroll: mfaUnenroll }), [s.mfa]);
  return { ...s, ...api, emailVerified: !!s.user?.emailVerified, resendIn: cooldownLeft(s.lastEmailAt, now), mfa };
}
