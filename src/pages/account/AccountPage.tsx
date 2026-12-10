// Accounts UI: sign up / sign in, email confirmation, password reset, 2-step sign-in, sync, delete.
// Only routed when `authEnabled` (Supabase env present). Copy follows docs/UX-SPEC.md (plain words, one primary per screen).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Alert, Button, Card, Checkbox, Flex, Input, Modal, Result, Tabs, Typography } from '../../components/kit';
import { Field } from '../../components/ui/field';
import { cn } from '@/lib/utils';
import { CloudCheck, KeyRound, LogOut, MailCheck, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { useAuth, type MfaEnrollment, type UseAuth } from '../../lib/auth';
import { checkPassword, PASSWORD_MIN_LENGTH } from '../../lib/auth/password';
import { useSync, type UseSync } from '../../lib/sync';
import { LinkButton, Page } from '../../components/common';
import { AnswerPanel, Block, PageHeader } from '../../components/blocks';

const ICON = { 'aria-hidden': true, strokeWidth: 1.75 } as const;
export const DELETE_WORD = 'delete';

function Messages({ auth }: { auth: UseAuth }) {
  return (
    <>
      {auth.error && <Alert type="error" showIcon role="alert" title={auth.error} />}
      {auth.notice && <Alert type="success" showIcon role="status" title={auth.notice} />}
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
  if (!password) return <Typography.Text type="secondary">At least {PASSWORD_MIN_LENGTH} characters, with a capital, a number and a symbol.</Typography.Text>;
  const c = checkPassword(password, email);
  const on = Math.min(5, c.score + 1);
  const color = c.score <= 1 ? 'bg-destructive' : c.score === 2 ? 'bg-warning' : 'bg-success';
  return (
    <div aria-live="polite" className="flex flex-col gap-1">
      <div className="flex gap-1" aria-hidden="true">{[0, 1, 2, 3, 4].map(i => <span key={i} className={cn('h-1.5 flex-1 rounded-full', i < on ? color : 'bg-muted')} />)}</div>
      <Typography.Text strong>Password strength: {c.label}</Typography.Text>
      {c.problems.length > 0 && <ul style={{ margin: 0, paddingInlineStart: 18 }}>{c.problems.slice(0, 3).map(p => <li key={p}>{p}</li>)}</ul>}
    </div>
  );
}

const signInSchema = z.object({ email: emailField, password: z.string().min(1, 'Type your password.') });
function SignInForm({ auth, onForgot }: { auth: UseAuth; onForgot: (email: string) => void }) {
  const { register, handleSubmit, getValues, formState: { errors } } = useForm<z.infer<typeof signInSchema>>({ resolver: zodResolver(signInSchema), defaultValues: { email: '', password: '' } });
  return (
    <form noValidate onSubmit={handleSubmit(v => auth.signIn(v.email, v.password))} name="signin" aria-label="Sign in" className="flex flex-col gap-4">
      <Field id="si-email" label="Email" error={errors.email?.message}><Input id="si-email" autoComplete="email" inputMode="email" aria-invalid={!!errors.email} {...register('email')} /></Field>
      <Field id="si-password" label="Password" error={errors.password?.message}><Input.Password id="si-password" autoComplete="current-password" aria-invalid={!!errors.password} {...register('password')} /></Field>
      <Button type="primary" htmlType="submit" block loading={auth.busy}>Sign in</Button>
      <Button type="link" onClick={() => onForgot(getValues('email') ?? '')}>I forgot my password</Button>
    </form>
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
    <form noValidate onSubmit={handleSubmit(submit)} name="signup" aria-label="Create an account" className="flex flex-col gap-4">
      <Field id="su-email" label="Email" error={errors.email?.message}><Input id="su-email" autoComplete="email" inputMode="email" aria-invalid={!!errors.email} {...register('email')} /></Field>
      <Field id="su-password" label="Choose a password" error={errors.password?.message} hint={<PasswordMeter password={password} email={email} />}>
        <Input.Password id="su-password" autoComplete="new-password" aria-invalid={!!errors.password} {...register('password')} />
      </Field>
      <Field id="su-agree" error={errors.agree?.message}>
        <Controller control={control} name="agree" render={({ field }) => <Checkbox id="su-agree" checked={field.value} onChange={e => field.onChange(e.target.checked)}>I agree to the <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy Policy</Link></Checkbox>} />
      </Field>
      <Button type="primary" htmlType="submit" block loading={auth.busy}>Create my account</Button>
    </form>
  );
}

function CheckEmail({ auth, email, onBack }: { auth: UseAuth; email: string; onBack: () => void }) {
  return (
    <Card>
      <Result icon={<MailCheck size={48} {...ICON} />} title="Check your email"
        subTitle={<>We sent a link to <strong>{email}</strong>. Open it to confirm your email, then sign in here.</>}
        extra={[
          <Button key="resend" disabled={auth.resendIn > 0 || auth.busy} onClick={() => auth.resendVerification(email)}>
            {auth.resendIn > 0 ? `Send again in ${auth.resendIn}s` : 'Send the email again'}
          </Button>,
          <Button key="back" type="link" onClick={onBack}>Back to sign in</Button>,
        ]} />
    </Card>
  );
}

const forgotSchema = z.object({ email: emailField });
function Forgot({ auth, initial, onBack }: { auth: UseAuth; initial: string; onBack: () => void }) {
  const [sent, setSent] = useState('');
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof forgotSchema>>({ resolver: zodResolver(forgotSchema), defaultValues: { email: initial } });
  if (sent) {
    return (
      <Card>
        <Result icon={<MailCheck size={48} {...ICON} />} title="Check your email"
          subTitle={<>If <strong>{sent}</strong> has an account, we sent a link to choose a new password.</>}
          extra={[
            <Button key="again" disabled={auth.resendIn > 0 || auth.busy} onClick={() => auth.sendPasswordReset(sent)}>{auth.resendIn > 0 ? `Send again in ${auth.resendIn}s` : 'Send the email again'}</Button>,
            <Button key="back" type="link" onClick={onBack}>Back to sign in</Button>,
          ]} />
      </Card>
    );
  }
  return (
    <Block title="Forgot your password?" description="Type your email. We’ll send you a link to choose a new one.">
      <form noValidate onSubmit={handleSubmit(async v => { const r = await auth.sendPasswordReset(v.email); if (r.ok) setSent(v.email.trim()); })} name="forgot" aria-label="Reset my password" className="flex flex-col gap-4">
        <Field id="fg-email" label="Email" error={errors.email?.message}><Input id="fg-email" autoComplete="email" inputMode="email" aria-invalid={!!errors.email} {...register('email')} /></Field>
        <Button type="primary" htmlType="submit" block loading={auth.busy}>Send me a link</Button>
        <Button type="link" onClick={onBack}>Back to sign in</Button>
      </form>
    </Block>
  );
}

const mfaSchema = z.object({ code: z.string().trim().min(1, 'Type the 6 numbers.') });
function MfaChallenge({ auth }: { auth: UseAuth }) {
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof mfaSchema>>({ resolver: zodResolver(mfaSchema), defaultValues: { code: '' } });
  return (
    <Block title="Type your 6-digit code" description="Open your authenticator app and type the code it shows for PerkPilot.">
      <form noValidate onSubmit={handleSubmit(v => auth.mfa.challengeAndVerify(v.code))} name="mfa" aria-label="Two-step sign-in" className="flex flex-col gap-4">
        <Field id="mfa-challenge" label="Code" error={errors.code?.message}><Input id="mfa-challenge" autoComplete="one-time-code" inputMode="numeric" maxLength={7} aria-invalid={!!errors.code} {...register('code')} /></Field>
        <Button type="primary" htmlType="submit" block loading={auth.busy}>Continue</Button>
        <Button type="link" onClick={() => auth.signOut()}>Cancel and sign out</Button>
      </form>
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
        <Flex align="center" gap={12}><Typography.Text strong><ShieldCheck size={16} {...ICON} /> On</Typography.Text>
          <Button loading={auth.busy} onClick={() => auth.mfa.unenroll(verified.id)}>Turn off</Button></Flex>
      ) : enr ? (
        <Flex vertical gap={8} align="flex-start">
          <ol style={{ margin: 0, paddingInlineStart: 18 }}>
            <li>Open an authenticator app (like Google Authenticator or 1Password) and scan this code.</li>
            <li>Type the 6 numbers it shows.</li>
          </ol>
          <img src={enr.qrSvg} alt="QR code to add PerkPilot to your authenticator app" width={176} height={176} />
          <Typography.Text type="secondary">Can’t scan? Type this key: <code>{enr.secret}</code></Typography.Text>
          <label htmlFor="mfa-code">6-digit code</label>
          <Input id="mfa-code" value={code} onChange={e => setCode(e.target.value)} autoComplete="one-time-code" inputMode="numeric" maxLength={7} onKeyDown={e => { if (e.key === 'Enter') void finish(); }} />
          <Flex gap={8}><Button loading={auth.busy} onClick={finish} disabled={code.replace(/\D/g, '').length !== 6}>Turn on</Button><Button type="link" onClick={() => setEnr(null)}>Cancel</Button></Flex>
        </Flex>
      ) : (
        <Button icon={<KeyRound size={18} {...ICON} />} loading={auth.busy} onClick={start}>Set up two-step sign-in</Button>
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
      <Button danger icon={<Trash2 size={18} {...ICON} />} onClick={() => setOpen(true)}>Delete my account and data</Button>
      <Modal open={open} onCancel={close} title="Delete your account?" width={440}
        footer={<Flex vertical gap={8}>
          <Button danger type="primary" block disabled={!ok} loading={auth.busy} onClick={async () => { const r = await auth.deleteAccount(); if (r.ok) close(); }}>Delete forever</Button>
          <Button block onClick={close}>Keep my account</Button>
        </Flex>}>
        <Typography.Paragraph type="secondary">This can’t be undone. Type <strong>{DELETE_WORD}</strong> to confirm.</Typography.Paragraph>
        <label htmlFor="del-confirm">Type “{DELETE_WORD}”</label>
        <Input id="del-confirm" value={typed} onChange={e => setTyped(e.target.value)} autoComplete="off" />
        {auth.error && <Typography.Text type="danger" role="alert">{auth.error}</Typography.Text>}
      </Modal>
    </Block>
  );
}

function SignedIn({ auth }: { auth: UseAuth }) {
  const sync = useSync();
  return (
    <Flex vertical gap={16}>
      <AnswerPanel>
        <Typography.Text strong style={{ color: 'var(--brand-text)' }}>Signed in as</Typography.Text>
        <Typography.Title level={2} className="h-display" style={{ fontSize: 22, margin: 0, overflowWrap: 'anywhere' }}>{auth.user?.email}</Typography.Title>
        <Typography.Paragraph type="secondary" role="status" style={{ marginTop: 4 }}><CloudCheck size={16} {...ICON} /> {syncLine(sync)}</Typography.Paragraph>
        <Flex gap={8} wrap>
          <Button type="primary" icon={<RefreshCw size={18} {...ICON} />} loading={sync.status === 'syncing'} onClick={() => sync.syncNow()} disabled={!sync.enabled}>Save now</Button>
          <Button ghost icon={<LogOut size={18} {...ICON} />} onClick={() => auth.signOut()}>Sign out</Button>
        </Flex>
      </AnswerPanel>
      <TwoStep auth={auth} />
      <DeleteAccount auth={auth} />
    </Flex>
  );
}

type View = { k: 'tabs'; tab: 'in' | 'up' } | { k: 'sent'; email: string } | { k: 'forgot'; email: string };

export default function AccountPage() {
  const auth = useAuth();
  const [view, setView] = useState<View>({ k: 'tabs', tab: 'in' });
  const go = (v: View) => { auth.clearMessages(); setView(v); };
  let body: React.ReactNode;
  if (auth.loading) body = <Block><Typography.Text type="secondary" role="status">Checking your account…</Typography.Text></Block>;
  else if (auth.user && auth.mfa.needsChallenge) body = <MfaChallenge auth={auth} />;
  else if (auth.user) body = <SignedIn auth={auth} />;
  else if (view.k === 'sent') body = <CheckEmail auth={auth} email={view.email} onBack={() => go({ k: 'tabs', tab: 'in' })} />;
  else if (view.k === 'forgot') body = <Forgot auth={auth} initial={view.email} onBack={() => go({ k: 'tabs', tab: 'in' })} />;
  else body = (
    <Card>
      <Tabs activeKey={view.tab} onChange={k => go({ k: 'tabs', tab: k as 'in' | 'up' })} centered items={[
        { key: 'in', label: 'Sign in', children: <SignInForm auth={auth} onForgot={email => go({ k: 'forgot', email })} /> },
        { key: 'up', label: 'Create an account', children: <SignUpForm auth={auth} onSent={email => setView({ k: 'sent', email })} /> },
      ]} />
    </Card>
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
      <Card>
        <Result status="success" title="Your email is confirmed" subTitle={auth.user ? 'You’re signed in. Your cards will sync to your account.' : 'You can sign in now.'}
          extra={<LinkButton to={auth.user ? '/' : '/account'} type="primary">{auth.user ? 'Go to my cards' : 'Sign in'}</LinkButton>} />
      </Card>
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
      <Page narrow><Card>
        <Result status="success" title="Your new password is saved" extra={<LinkButton to="/" type="primary">Go to my cards</LinkButton>} />
      </Card></Page>
    );
  }
  return (
    <Page narrow>
      <PageHeader title="Choose a new password" what="Pick a new password for your account." />
      <Messages auth={auth} />
      {auth.loading ? <Block><Typography.Text type="secondary" role="status">Checking your link…</Typography.Text></Block> : !auth.user ? (
        <Card>
          <Result status="warning" title="This link has expired" subTitle="Reset links work once and only for a short time. Ask for a new one."
            extra={<LinkButton to="/account" type="primary">Back to sign in</LinkButton>} />
        </Card>
      ) : (
        <Card>
          <form noValidate name="reset" aria-label="New password" className="flex flex-col gap-4" onSubmit={handleSubmit(async v => { const r = await auth.updatePassword(v.password); if (r.ok) setDone(true); })}>
            <Field id="rs-password" label="New password" error={errors.password?.message} hint={<PasswordMeter password={password} email={email} />}>
              <Input.Password id="rs-password" autoComplete="new-password" aria-invalid={!!errors.password} {...register('password')} />
            </Field>
            <Button type="primary" htmlType="submit" block loading={auth.busy}>Save my new password</Button>
          </form>
        </Card>
      )}
    </Page>
  );
}
