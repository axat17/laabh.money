export { authEnabled, RESEND_COOLDOWN_S, VERIFIED_ROUTE, RESET_ROUTE, SITE_URL } from './config';
export {
  initAuth, getAuthState, subscribeAuth, syncUserId, onBeforeSignOut, refreshMfa,
  signUp, signIn, sendPasswordReset, resendVerification, updatePassword, signOut, deleteAccount,
  mfaEnroll, mfaVerify, mfaChallengeAndVerify, mfaUnenroll,
  type AuthState, type AuthUser, type MfaState, type MfaFactor, type MfaEnrollment, type Result,
} from './auth';
export { useAuth, type UseAuth } from './useAuth';
export { getSupabase } from './client';
export { friendlyAuthError, normalizeEmail, cooldownLeft } from './errors';
// checkPassword lives in './password' (imports a ~7 KB blocklist): import it from the sign-up screen directly.
