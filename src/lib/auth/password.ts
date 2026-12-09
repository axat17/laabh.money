// Password rules (must match Supabase: supabase/configure-auth.mjs sets min length 12 + lower/upper/digit/symbol).
// Pure and local: the password never leaves this function except in the sign-up / update call to Supabase itself.
import { COMMON_PASSWORDS } from './common-passwords';

export const PASSWORD_MIN_LENGTH = 12;
let common: Set<string> | null = null;
const commonSet = () => (common ??= new Set(COMMON_PASSWORDS.split(' ')));

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '@': 'a', $: 's', '7': 't', '!': 'i' };
/** "P@ssw0rd2024!" -> "password": strip leading/trailing non-letters, undo leetspeak. */
export function passwordCore(pw: string): string {
  return pw.toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, '').replace(/[013457@$!]/g, c => LEET[c] ?? c);
}
const hasSequence = (s: string) => {
  const l = s.toLowerCase();
  for (let i = 0; i + 3 < l.length; i++) {
    const c = [0, 1, 2, 3].map(k => l.charCodeAt(i + k));
    if (c.every((x, k) => k === 0 || x - c[k - 1] === 1) || c.every((x, k) => k === 0 || x - c[k - 1] === -1)) return true;
  }
  return false;
};

export interface PasswordCheck {
  ok: boolean;
  /** 0 (very weak) .. 4 (strong) — for a meter. */
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too weak' | 'Weak' | 'Okay' | 'Good' | 'Strong';
  /** Plain-language things to fix (empty when ok). */
  problems: string[];
}

export function checkPassword(pw: string, email?: string | null): PasswordCheck {
  const problems: string[] = [];
  if (pw.length < PASSWORD_MIN_LENGTH) problems.push(`Use at least ${PASSWORD_MIN_LENGTH} characters (you have ${pw.length}).`);
  if (!/[a-z]/.test(pw)) problems.push('Add a small letter (a–z).');
  if (!/[A-Z]/.test(pw)) problems.push('Add a capital letter (A–Z).');
  if (!/[0-9]/.test(pw)) problems.push('Add a number (0–9).');
  if (!/[^A-Za-z0-9]/.test(pw)) problems.push('Add a symbol, like ! or #.');
  const core = passwordCore(pw);
  if (core.length >= 4 && commonSet().has(core)) problems.push('This is a very common password. Pick something only you would think of.');
  const local = (email ?? '').toLowerCase().split('@')[0];
  const parts = [local.replace(/[^a-z0-9]/g, ''), ...local.split(/[^a-z0-9]+/)].filter(x => x.length >= 4);
  const flat = pw.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (parts.some(x => flat.includes(x))) problems.push('Do not use your email name in your password.');
  if (/(.)\1{3,}/.test(pw)) problems.push('Avoid the same character 4 times in a row.');
  if (hasSequence(pw)) problems.push('Avoid runs like 1234 or abcd.');
  if (pw.trim() !== pw) problems.push('Remove spaces at the start or end.');

  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter(r => r.test(pw)).length;
  let score = Math.min(4, Math.floor(pw.length / 6) + classes - 2);
  score = Math.max(0, score - problems.length);
  if (problems.length) score = Math.min(score, 1);
  else score = Math.max(2, score);
  const s = score as PasswordCheck['score'];
  return { ok: problems.length === 0, score: s, label: (['Too weak', 'Weak', 'Okay', 'Good', 'Strong'] as const)[s], problems };
}
