// Accounts UI: sign up / sign in, email confirmation, password reset, 2-step sign-in, sync, delete.
// Only routed when `authEnabled` (Supabase env present). Copy follows docs/UX-SPEC.md (plain words, one primary per screen).
import { useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { Controller, useForm, type UseFormRegisterReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CloudDoneIcon from '@mui/icons-material/CloudDoneOutlined';
import DeleteIcon from '@mui/icons-material/DeleteOutlined';
import KeyIcon from '@mui/icons-material/VpnKeyOutlined';
import LogoutIcon from '@mui/icons-material/Logout';
import MailIcon from '@mui/icons-material/MarkEmailReadOutlined';
import SyncIcon from '@mui/icons-material/Sync';
import ShieldIcon from '@mui/icons-material/VerifiedUserOutlined';
import WarningIcon from '@mui/icons-material/WarningAmberOutlined';
import CheckIcon from '@mui/icons-material/CheckCircleOutlineOutlined';
import { useAuth, type MfaEnrollment, type UseAuth } from '../../lib/auth';
import { checkPassword, PASSWORD_MIN_LENGTH } from '../../lib/auth/password';
import { useSync, type UseSync } from '../../lib/sync';
import { LinkButton, Page, PageHeader, Section } from '../../components/common';
import LinearProgress from '@mui/material/LinearProgress';

/** react-hook-form's register() wants `ref`; MUI inputs want `inputRef`. */
const reg = ({ ref, ...rest }: UseFormRegisterReturn) => ({ ...rest, inputRef: ref });
const Block = Section;
/** A centred outcome: icon, title, one line, then actions. */
function Outcome({ icon, title, sub, children }: { icon: React.ReactNode; title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <Section><Stack spacing={1.5} sx={{ alignItems: 'center', textAlign: 'center', py: 2 }}>
      {icon}
      <Typography variant="h2" component="h2">{title}</Typography>
      {sub && <Typography color="text.secondary">{sub}</Typography>}
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', justifyContent: 'center' }}>{children}</Stack>
    </Stack></Section>
  );
}
export const DELETE_WORD = 'delete';

function Messages({ auth }: { auth: UseAuth }) {
  return (
    <>
      {auth.error && <Alert severity="error" role="alert">{auth.error}</Alert>}
      {auth.notice && <Alert severity="success" role="status">{auth.notice}</Alert>}
    </>
  );
}

const emailField = z.string().trim().min(1, 'Type your email.').refine(v => z.email().safeParse(v).success, 'That email address does not look right.');
const passwordIssue = (v: string, email: string, ctx: z.RefinementCtx) => {
  if (!v) { ctx.addIssue({ code: 'custom', path: ['password'], message: 'Choose a password.' }); return; }
  const c = checkPassword(v, email);
  if (!c.ok) ctx.addIssue({ code: 'custom', path: ['password'], message: c.problems[0] });
};

/** Live password strength (5-step meter + the first things to fix). */
export function PasswordMeter({ password, email }: { password: string; email?: string }) {
  if (!password) return <Typography variant="body2" color="text.secondary">At least {PASSWORD_MIN_LENGTH} characters, with a capital, a number and a symbol.</Typography>;
  const c = checkPassword(password, email);
  const on = Math.min(5, c.score + 1);
  const color = c.score <= 1 ? 'error' : c.score === 2 ? 'warning' : 'success';
  return (
    <Stack spacing={0.5} aria-live="polite">
      <LinearProgress aria-hidden="true" variant="determinate" color={color} value={(on / 5) * 100} sx={{ height: 8, borderRadius: 1 }} />
      <Typography variant="body2" sx={{ fontWeight: 600 }}>Password strength: {c.label}</Typography>
      {c.problems.length > 0 && <Box component="ul" sx={{ m: 0, pl: 2.5 }}>{c.problems.slice(0, 3).map(p => <li key={p}>{p}</li>)}</Box>}
    </Stack>
  );
}

const signInSchema = z.object({ email: emailField, password: z.string().min(1, 'Type your password.') });
function SignInForm({ auth, onForgot }: { auth: UseAuth; onForgot: (email: string) => void }) {
  const { register, handleSubmit, getValues, formState: { errors } } = useForm<z.infer<typeof signInSchema>>({ resolver: zodResolver(signInSchema), defaultValues: { email: '', password: '' } });
  return (
    <Stack component="form" spacing={2} noValidate onSubmit={handleSubmit(v => auth.signIn(v.email, v.password))} name="signin" aria-label="Sign in" sx={{ pt: 2 }}>
      <TextField id="si-email" label="Email" autoComplete="email" error={!!errors.email} helperText={errors.email?.message} slotProps={{ htmlInput: { inputMode: 'email' } }} {...reg(register('email'))} />
      <TextField id="si-password" label="Password" type="password" autoComplete="current-password" error={!!errors.password} helperText={errors.password?.message} {...reg(register('password'))} />
      <Button type="submit" variant="contained" size="large" loading={auth.busy}>Sign in</Button>
      <Button onClick={() => onForgot(getValues('email') ?? '')}>I forgot my password</Button>
    </Stack>
  );
}

const signUpSchema = z.object({ email: emailField, password: z.string(), agree: z.boolean() }).superRefine((v, ctx) => {
  passwordIssue(v.password, v.email, ctx);
  if (!v.agree) ctx.addIssue({ code: 'custom', path: ['agree'], message: 'Please agree to continue.' });
});
function SignUpForm({ auth, onSent }: { auth: UseAuth; onSent: (email: string) => void }) {
  const { register, handleSubmit, watch, control, formState: { errors } } = useForm<z.infer<typeof signUpSchema>>({ resolver: zodResolver(signUpSchema), defaultValues: { email: '', password: '', agree: false } });
  const password = watch('password'), email = watch('email');
  const submit = async (v: { email: string; password: string }) => {
    const r = await auth.signUp(v.email, v.password);
    if (r.ok && r.needsVerification) onSent(v.email.trim());
  };
  return (
    <Stack component="form" spacing={2} noValidate onSubmit={handleSubmit(submit)} name="signup" aria-label="Create an account" sx={{ pt: 2 }}>
      <TextField id="su-email" label="Email" autoComplete="email" error={!!errors.email} helperText={errors.email?.message} slotProps={{ htmlInput: { inputMode: 'email' } }} {...reg(register('email'))} />
      <TextField id="su-password" label="Choose a password" type="password" autoComplete="new-password" error={!!errors.password} helperText={errors.password?.message} {...reg(register('password'))} />
      <PasswordMeter password={password} email={email} />
      <Box>
        <Controller control={control} name="agree" render={({ field }) => (
          <FormControlLabel control={<Checkbox id="su-agree" checked={field.value} onChange={e => field.onChange(e.target.checked)} />}
            label={<>I agree to the <Link component={RouterLink} to="/terms">Terms</Link> and <Link component={RouterLink} to="/privacy">Privacy Policy</Link></>} />
        )} />
        {errors.agree && <FormHelperText error>{errors.agree.message}</FormHelperText>}
      </Box>
      <Button type="submit" variant="contained" size="large" loading={auth.busy}>Create my account</Button>
    </Stack>
  );
}

function CheckEmail({ auth, email, onBack }: { auth: UseAuth; email: string; onBack: () => void }) {
  return (
    <Outcome icon={<MailIcon color="primary" fontSize="large" aria-hidden="true" />} title="Check your email" sub={<>We sent a link to <strong>{email}</strong>. Open it to confirm your email, then sign in here.</>}>
      <Button variant="outlined" disabled={auth.resendIn > 0 || auth.busy} onClick={() => auth.resendVerification(email)}>
        {auth.resendIn > 0 ? `Send again in ${auth.resendIn}s` : 'Send the email again'}
      </Button>
      <Button onClick={onBack}>Back to sign in</Button>
    </Outcome>
  );
}

const forgotSchema = z.object({ email: emailField });
function Forgot({ auth, initial, onBack }: { auth: UseAuth; initial: string; onBack: () => void }) {
  const [sent, setSent] = useState('');
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof forgotSchema>>({ resolver: zodResolver(forgotSchema), defaultValues: { email: initial } });
  if (sent) {
    return (
      <Outcome icon={<MailIcon color="primary" fontSize="large" aria-hidden="true" />} title="Check your email" sub={<>If <strong>{sent}</strong> has an account, we sent a link to choose a new password.</>}>
        <Button variant="outlined" disabled={auth.resendIn > 0 || auth.busy} onClick={() => auth.sendPasswordReset(sent)}>{auth.resendIn > 0 ? `Send again in ${auth.resendIn}s` : 'Send the email again'}</Button>
        <Button onClick={onBack}>Back to sign in</Button>
      </Outcome>
    );
  }
  return (
    <Block title="Forgot your password?" description="Type your email. We’ll send you a link to choose a new one.">
      <Stack component="form" spacing={2} noValidate onSubmit={handleSubmit(async v => { const r = await auth.sendPasswordReset(v.email); if (r.ok) setSent(v.email.trim()); })} name="forgot" aria-label="Reset my password">
        <TextField id="fg-email" label="Email" autoComplete="email" error={!!errors.email} helperText={errors.email?.message} slotProps={{ htmlInput: { inputMode: 'email' } }} {...reg(register('email'))} />
        <Button type="submit" variant="contained" size="large" loading={auth.busy}>Send me a link</Button>
        <Button onClick={onBack}>Back to sign in</Button>
      </Stack>
    </Block>
  );
}

const mfaSchema = z.object({ code: z.string().trim().min(1, 'Type the 6 numbers.') });
function MfaChallenge({ auth }: { auth: UseAuth }) {
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof mfaSchema>>({ resolver: zodResolver(mfaSchema), defaultValues: { code: '' } });
  return (
    <Block title="Type your 6-digit code" description="Open your authenticator app and type the code it shows for PerkPilot.">
      <Stack component="form" spacing={2} noValidate onSubmit={handleSubmit(v => auth.mfa.challengeAndVerify(v.code))} name="mfa" aria-label="Two-step sign-in">
        <TextField id="mfa-challenge" label="Code" autoComplete="one-time-code" error={!!errors.code} helperText={errors.code?.message} slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 7 } }} {...reg(register('code'))} />
        <Button type="submit" variant="contained" size="large" loading={auth.busy}>Continue</Button>
        <Button onClick={() => auth.signOut()}>Cancel and sign out</Button>
      </Stack>
    </Block>
  );
}

export function syncLine(sync: Pick<UseSync, 'status' | 'lastSyncedAt' | 'pending'>, now = Date.now()): string {
  if (sync.status === 'syncing') return 'Saving to your account…';
  if (sync.status === 'offline') return 'You’re offline. We’ll save when you’re back online.';
  if (sync.status === 'error') return 'We couldn’t save just now. Try “Save now”.';
  if (sync.status === 'disabled') return 'Sync is off on this device.';
  if (!sync.lastSyncedAt) return sync.pending ? 'Waiting to save…' : 'Your cards are saved to your account.';
  const min = Math.round((now - sync.lastSyncedAt) / 60000);
  return `Saved to your account ${min < 1 ? 'just now' : min < 60 ? `${min} min ago` : `${Math.round(min / 60)} h ago`}.`;
}

function TwoStep({ auth }: { auth: UseAuth }) {
  const [enr, setEnr] = useState<MfaEnrollment | null>(null);
  const [code, setCode] = useState('');
  const verified = auth.mfa.factors.find(f => f.status === 'verified');
  const start = async () => { const r = await auth.mfa.enroll(); if (r.ok) { setEnr(r); setCode(''); } };
  const finish = async () => { if (!enr) return; const r = await auth.mfa.verify(enr.factorId, code); if (r.ok) setEnr(null); };
  return (
    <Block title="Two-step sign-in" description="Ask for a code from an authenticator app when you sign in. Optional, but safer.">
      {auth.mfa.enrolled && verified ? (
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Typography sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 0.5 }}><ShieldIcon fontSize="small" color="success" aria-hidden="true" /> On</Typography>
          <Button variant="outlined" loading={auth.busy} onClick={() => auth.mfa.unenroll(verified.id)}>Turn off</Button>
        </Stack>
      ) : enr ? (
        <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
          <Box component="ol" sx={{ m: 0, pl: 2.5 }}>
            <li>Open an authenticator app (like Google Authenticator or 1Password) and scan this code.</li>
            <li>Type the 6 numbers it shows.</li>
          </Box>
          <img src={enr.qrSvg} alt="QR code to add PerkPilot to your authenticator app" width={176} height={176} />
          <Typography color="text.secondary">Can’t scan? Type this key: <code>{enr.secret}</code></Typography>
          <TextField id="mfa-code" label="6-digit code" value={code} onChange={e => setCode(e.target.value)} autoComplete="one-time-code" slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 7 } }} onKeyDown={e => { if (e.key === 'Enter') void finish(); }} />
          <Stack direction="row" spacing={1}><Button variant="contained" loading={auth.busy} onClick={finish} disabled={code.replace(/\D/g, '').length !== 6}>Turn on</Button><Button onClick={() => setEnr(null)}>Cancel</Button></Stack>
        </Stack>
      ) : (
        <Button variant="outlined" startIcon={<KeyIcon />} loading={auth.busy} onClick={start}>Set up two-step sign-in</Button>
      )}
    </Block>
  );
}

function DeleteAccount({ auth }: { auth: UseAuth }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const ok = typed.trim().toLowerCase() === DELETE_WORD;
  const close = () => { setOpen(false); setTyped(''); };
  return (
    <Block title="Delete my account and data" description="Deletes your account and the cards saved in it. Cards on this device stay until you remove them.">
      <Button color="error" variant="outlined" startIcon={<DeleteIcon />} onClick={() => setOpen(true)}>Delete my account and data</Button>
      <Dialog open={open} onClose={close} fullWidth maxWidth="xs" aria-labelledby="del-title">
        <DialogTitle id="del-title">Delete your account?</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography color="text.secondary">This can’t be undone. Type <strong>{DELETE_WORD}</strong> to confirm.</Typography>
            <TextField id="del-confirm" label={`Type “${DELETE_WORD}”`} value={typed} onChange={e => setTyped(e.target.value)} autoComplete="off" />
            {auth.error && <Typography color="error" role="alert">{auth.error}</Typography>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2, flexDirection: 'column', alignItems: 'stretch', gap: 1, '& > :not(style) ~ :not(style)': { ml: 0 } }}>
          <Button color="error" variant="contained" disabled={!ok} loading={auth.busy} onClick={async () => { const r = await auth.deleteAccount(); if (r.ok) close(); }}>Delete forever</Button>
          <Button onClick={close}>Keep my account</Button>
        </DialogActions>
      </Dialog>
    </Block>
  );
}

function SignedIn({ auth }: { auth: UseAuth }) {
  const sync = useSync();
  return (
    <Stack spacing={2}>
      <Block>
        <Stack spacing={1}>
          <Typography color="text.secondary">Signed in as</Typography>
          <Typography variant="h2" component="h2" sx={{ overflowWrap: 'anywhere' }}>{auth.user?.email}</Typography>
          <Typography color="text.secondary" role="status" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}><CloudDoneIcon fontSize="small" aria-hidden="true" /> {syncLine(sync)}</Typography>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', pt: 1 }}>
            <Button variant="contained" startIcon={<SyncIcon />} loading={sync.status === 'syncing'} onClick={() => sync.syncNow()} disabled={!sync.enabled}>Save now</Button>
            <Button variant="outlined" startIcon={<LogoutIcon />} onClick={() => auth.signOut()}>Sign out</Button>
          </Stack>
        </Stack>
      </Block>
      <TwoStep auth={auth} />
      <DeleteAccount auth={auth} />
    </Stack>
  );
}

type View = { k: 'tabs'; tab: 'in' | 'up' } | { k: 'sent'; email: string } | { k: 'forgot'; email: string };

export default function AccountPage() {
  const [params] = useSearchParams();
  const auth = useAuth();
  const [view, setView] = useState<View>({ k: 'tabs', tab: params.get('new') ? 'up' : 'in' });
  const go = (v: View) => { auth.clearMessages(); setView(v); };
  let body: React.ReactNode;
  if (auth.loading) body = <Block><Typography color="text.secondary" role="status">Checking your account…</Typography></Block>;
  else if (auth.user && auth.mfa.needsChallenge) body = <MfaChallenge auth={auth} />;
  else if (auth.user) body = <SignedIn auth={auth} />;
  else if (view.k === 'sent') body = <CheckEmail auth={auth} email={view.email} onBack={() => go({ k: 'tabs', tab: 'in' })} />;
  else if (view.k === 'forgot') body = <Forgot auth={auth} initial={view.email} onBack={() => go({ k: 'tabs', tab: 'in' })} />;
  else body = (
    <Block>
      <Tabs value={view.tab} onChange={(_, k) => go({ k: 'tabs', tab: k as 'in' | 'up' })} variant="fullWidth" aria-label="Sign in or create an account">
        <Tab value="in" label="Sign in" id="acct-tab-in" aria-controls="acct-panel" />
        <Tab value="up" label="Create an account" id="acct-tab-up" aria-controls="acct-panel" />
      </Tabs>
      <Box role="tabpanel" id="acct-panel" aria-labelledby={`acct-tab-${view.tab}`}>
        {view.tab === 'in' ? <SignInForm auth={auth} onForgot={email => go({ k: 'forgot', email })} /> : <SignUpForm auth={auth} onSent={email => setView({ k: 'sent', email })} />}
      </Box>
    </Block>
  );
  return (
    <Page narrow>
      <PageHeader title="My account" what={auth.user ? 'Your cards are saved to your account and appear on your other devices.' : 'Optional. Sign in to keep your cards saved and available on all your devices. Without an account, cards stay on this device.'} />
      <Messages auth={auth} />
      {body}
    </Page>
  );
}

/** #/account/verified — the email confirmation link lands here. */
export function VerifiedPage() {
  const auth = useAuth();
  return (
    <Page narrow>
      <Outcome icon={<CheckIcon color="success" fontSize="large" aria-hidden="true" />} title="Your email is confirmed" sub={auth.user ? 'You’re signed in. Your cards will sync to your account.' : 'You can sign in now.'}>
        <LinkButton to={auth.user ? '/' : '/account'}>{auth.user ? 'Go to my cards' : 'Sign in'}</LinkButton>
      </Outcome>
    </Page>
  );
}

/** #/account/reset — the password-reset link lands here. */
export function ResetPage() {
  const auth = useAuth();
  const [done, setDone] = useState(false);
  const email = auth.user?.email ?? '';
  const resetSchema = z.object({ password: z.string() }).superRefine((v, ctx) => passwordIssue(v.password, email, ctx));
  const { register, handleSubmit, watch, formState: { errors } } = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema), defaultValues: { password: '' } });
  const password = watch('password');
  if (done) {
    return (
      <Page narrow>
        <Outcome icon={<CheckIcon color="success" fontSize="large" aria-hidden="true" />} title="Your new password is saved"><LinkButton to="/">Go to my cards</LinkButton></Outcome>
      </Page>
    );
  }
  return (
    <Page narrow>
      <PageHeader title="Choose a new password" what="Pick a new password for your account." />
      <Messages auth={auth} />
      {auth.loading ? <Block><Typography color="text.secondary" role="status">Checking your link…</Typography></Block> : !auth.user ? (
        <Outcome icon={<WarningIcon color="warning" fontSize="large" aria-hidden="true" />} title="This link has expired" sub="Reset links work once and only for a short time. Ask for a new one.">
          <LinkButton to="/account">Back to sign in</LinkButton>
        </Outcome>
      ) : (
        <Block>
          <Stack component="form" spacing={2} noValidate name="reset" aria-label="New password" onSubmit={handleSubmit(async v => { const r = await auth.updatePassword(v.password); if (r.ok) setDone(true); })}>
            <TextField id="rs-password" label="New password" type="password" autoComplete="new-password" error={!!errors.password} helperText={errors.password?.message} {...reg(register('password'))} />
            <PasswordMeter password={password} email={email} />
            <Button type="submit" variant="contained" size="large" loading={auth.busy}>Save my new password</Button>
          </Stack>
        </Block>
      )}
    </Page>
  );
}
