// Accounts UI: sign up / sign in, email confirmation, password reset, 2-step sign-in, sync, delete.
// Only routed when `authEnabled` (Supabase env present). Copy follows docs/UX-SPEC.md (plain words, one primary per screen).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Checkbox, Form, Input, Modal, Progress, Result, Tabs } from 'antd';
import { CloudCheck, KeyRound, LogOut, MailCheck, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { useAuth, type MfaEnrollment, type UseAuth } from '../../lib/auth';
import { checkPassword, PASSWORD_MIN_LENGTH } from '../../lib/auth/password';
import { useSync, type UseSync } from '../../lib/sync';
import { PageHeader } from '../../kit/PageHeader';
import { Panel } from '../../kit/Panel';
import { LinkButton } from '../../kit/LinkButton';

const ICON = { 'aria-hidden': true, strokeWidth: 1.5 } as const;
export const DELETE_WORD = 'delete';

function Messages({ auth }: { auth: UseAuth }) {
  return (
    <>
      {auth.error && <Alert className="acc-msg" type="error" showIcon role="alert" title={auth.error} />}
      {auth.notice && <Alert className="acc-msg" type="success" showIcon role="status" title={auth.notice} />}
    </>
  );
}

/** Live password strength (4-step meter + the first things to fix). */
export function PasswordMeter({ password, email }: { password: string; email?: string }) {
  if (!password) return <p className="pp-small pp-muted acc-meter-hint">At least {PASSWORD_MIN_LENGTH} characters, with a capital, a number and a symbol.</p>;
  const c = checkPassword(password, email);
  const color = c.score <= 1 ? 'var(--danger)' : c.score === 2 ? 'var(--warning)' : 'var(--success)';
  return (
    <div className="acc-meter" aria-live="polite">
      <Progress percent={(c.score + 1) * 20} steps={5} showInfo={false} strokeColor={color} aria-hidden="true" />
      <p className="pp-small"><strong>Password strength: {c.label}</strong></p>
      {c.problems.length > 0 && <ul className="pp-small acc-problems">{c.problems.slice(0, 3).map(p => <li key={p}>{p}</li>)}</ul>}
    </div>
  );
}

function SignInForm({ auth, onForgot }: { auth: UseAuth; onForgot: (email: string) => void }) {
  const [form] = Form.useForm<{ email: string; password: string }>();
  return (
    <Form form={form} layout="vertical" onFinish={v => auth.signIn(v.email, v.password)} name="signin" className="acc-form" aria-label="Sign in">
      <Form.Item label="Email" name="email" rules={[{ required: true, message: 'Type your email.' }, { type: 'email', message: 'That email address does not look right.' }]}>
        <Input autoComplete="email" inputMode="email" size="large" />
      </Form.Item>
      <Form.Item label="Password" name="password" rules={[{ required: true, message: 'Type your password.' }]}>
        <Input.Password autoComplete="current-password" size="large" />
      </Form.Item>
      <Button type="primary" htmlType="submit" size="large" block loading={auth.busy}>Sign in</Button>
      <Button type="link" className="acc-forgot" onClick={() => onForgot(form.getFieldValue('email') ?? '')}>I forgot my password</Button>
    </Form>
  );
}

function SignUpForm({ auth, onSent }: { auth: UseAuth; onSent: (email: string) => void }) {
  const [form] = Form.useForm<{ email: string; password: string; agree: boolean }>();
  const password = Form.useWatch('password', form) ?? '';
  const email = Form.useWatch('email', form) ?? '';
  const submit = async (v: { email: string; password: string }) => {
    const r = await auth.signUp(v.email, v.password);
    if (r.ok && r.needsVerification) onSent(v.email.trim());
  };
  return (
    <Form form={form} layout="vertical" onFinish={submit} name="signup" className="acc-form" aria-label="Create an account">
      <Form.Item label="Email" name="email" rules={[{ required: true, message: 'Type your email.' }, { type: 'email', message: 'That email address does not look right.' }]}>
        <Input autoComplete="email" inputMode="email" size="large" />
      </Form.Item>
      <Form.Item label="Choose a password" name="password" extra={<PasswordMeter password={password} email={email} />}
        rules={[{ required: true, message: 'Choose a password.' }, { validator: (_, v: string) => (!v || checkPassword(v, email).ok ? Promise.resolve() : Promise.reject(new Error(checkPassword(v, email).problems[0]))) }]}>
        <Input.Password autoComplete="new-password" size="large" />
      </Form.Item>
      <Form.Item name="agree" valuePropName="checked" rules={[{ validator: (_, v) => (v ? Promise.resolve() : Promise.reject(new Error('Please agree to continue.'))) }]}>
        <Checkbox>I agree to the <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy Policy</Link></Checkbox>
      </Form.Item>
      <Button type="primary" htmlType="submit" size="large" block loading={auth.busy}>Create my account</Button>
    </Form>
  );
}

function CheckEmail({ auth, email, onBack }: { auth: UseAuth; email: string; onBack: () => void }) {
  return (
    <Panel className="acc-card">
      <Result icon={<MailCheck size={48} {...ICON} className="acc-result-icon" />} title="Check your email"
        subTitle={<>We sent a link to <strong>{email}</strong>. Open it to confirm your email, then sign in here.</>}
        extra={[
          <Button key="resend" size="large" disabled={auth.resendIn > 0 || auth.busy} onClick={() => auth.resendVerification(email)}>
            {auth.resendIn > 0 ? `Send again in ${auth.resendIn}s` : 'Send the email again'}
          </Button>,
          <Button key="back" type="link" onClick={onBack}>Back to sign in</Button>,
        ]} />
    </Panel>
  );
}

function Forgot({ auth, initial, onBack }: { auth: UseAuth; initial: string; onBack: () => void }) {
  const [sent, setSent] = useState('');
  if (sent) {
    return (
      <Panel className="acc-card">
        <Result icon={<MailCheck size={48} {...ICON} className="acc-result-icon" />} title="Check your email"
          subTitle={<>If <strong>{sent}</strong> has an account, we sent a link to choose a new password.</>}
          extra={[
            <Button key="again" size="large" disabled={auth.resendIn > 0 || auth.busy} onClick={() => auth.sendPasswordReset(sent)}>{auth.resendIn > 0 ? `Send again in ${auth.resendIn}s` : 'Send the email again'}</Button>,
            <Button key="back" type="link" onClick={onBack}>Back to sign in</Button>,
          ]} />
      </Panel>
    );
  }
  return (
    <Panel className="acc-card" title="Forgot your password?" titleAs="h2">
      <p className="pp-muted">Type your email. We’ll send you a link to choose a new one.</p>
      <Form layout="vertical" initialValues={{ email: initial }} onFinish={async (v: { email: string }) => { const r = await auth.sendPasswordReset(v.email); if (r.ok) setSent(v.email.trim()); }} name="forgot" aria-label="Reset my password">
        <Form.Item label="Email" name="email" rules={[{ required: true, message: 'Type your email.' }, { type: 'email', message: 'That email address does not look right.' }]}>
          <Input autoComplete="email" inputMode="email" size="large" />
        </Form.Item>
        <Button type="primary" htmlType="submit" size="large" block loading={auth.busy}>Send me a link</Button>
        <Button type="link" className="acc-forgot" onClick={onBack}>Back to sign in</Button>
      </Form>
    </Panel>
  );
}

function MfaChallenge({ auth }: { auth: UseAuth }) {
  return (
    <Panel className="acc-card" title="Type your 6-digit code" titleAs="h2">
      <p className="pp-muted">Open your authenticator app and type the code it shows for PerkPilot.</p>
      <Form layout="vertical" onFinish={(v: { code: string }) => auth.mfa.challengeAndVerify(v.code)} name="mfa" aria-label="Two-step sign-in">
        <Form.Item label="Code" name="code" rules={[{ required: true, message: 'Type the 6 numbers.' }]}>
          <Input autoComplete="one-time-code" inputMode="numeric" maxLength={7} size="large" className="acc-code" />
        </Form.Item>
        <Button type="primary" htmlType="submit" size="large" block loading={auth.busy}>Continue</Button>
        <Button type="link" className="acc-forgot" onClick={() => auth.signOut()}>Cancel and sign out</Button>
      </Form>
    </Panel>
  );
}

export function syncLine(sync: Pick<UseSync, 'status' | 'lastSyncedAt' | 'pending'>, now = Date.now()): string {
  if (sync.status === 'syncing') return 'Saving to your account…';
  if (sync.status === 'offline') return 'You’re offline. We’ll save when you’re back online.';
  if (sync.status === 'error') return 'We couldn’t save just now. Try “Sync now”.';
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
    <Panel title="Two-step sign-in" titleAs="h2" description="Ask for a code from an authenticator app when you sign in. Optional, but safer.">
      {auth.mfa.enrolled && verified ? (
        <div className="acc-row"><span className="acc-ok"><ShieldCheck size={18} {...ICON} />On</span>
          <Button size="large" loading={auth.busy} onClick={() => auth.mfa.unenroll(verified.id)}>Turn off</Button></div>
      ) : enr ? (
        <div className="acc-enroll">
          <ol className="acc-steps">
            <li>Open an authenticator app (like Google Authenticator or 1Password) and scan this code.</li>
            <li>Type the 6 numbers it shows.</li>
          </ol>
          <img className="acc-qr" src={enr.qrSvg} alt="QR code to add PerkPilot to your authenticator app" width={176} height={176} />
          <p className="pp-small pp-muted">Can’t scan? Type this key: <code className="acc-secret">{enr.secret}</code></p>
          <label className="pp-field-label" htmlFor="mfa-code">6-digit code</label>
          <Input id="mfa-code" value={code} onChange={e => setCode(e.target.value)} autoComplete="one-time-code" inputMode="numeric" maxLength={7} size="large" className="acc-code" onPressEnter={finish} />
          <div className="acc-row"><Button size="large" loading={auth.busy} onClick={finish} disabled={code.replace(/\D/g, '').length !== 6}>Turn on</Button><Button type="link" onClick={() => setEnr(null)}>Cancel</Button></div>
        </div>
      ) : (
        <Button size="large" icon={<KeyRound size={18} {...ICON} />} loading={auth.busy} onClick={start}>Set up two-step sign-in</Button>
      )}
    </Panel>
  );
}

function DeleteAccount({ auth }: { auth: UseAuth }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const ok = typed.trim().toLowerCase() === DELETE_WORD;
  const close = () => { setOpen(false); setTyped(''); };
  return (
    <Panel tone="soft" title="Delete my account and data" titleAs="h2" description="Deletes your account and the cards saved in it. Cards on this device stay until you remove them.">
      <Button danger size="large" icon={<Trash2 size={18} {...ICON} />} onClick={() => setOpen(true)}>Delete my account and data</Button>
      <Modal open={open} onCancel={close} title="Delete your account?" centered width={440} destroyOnHidden closable={{ 'aria-label': 'Close' }}
        footer={<div className="pp-sheet-foot">
          <Button danger type="primary" size="large" block disabled={!ok} loading={auth.busy} onClick={async () => { const r = await auth.deleteAccount(); if (r.ok) close(); }}>Delete forever</Button>
          <Button size="large" block onClick={close}>Keep my account</Button>
        </div>}>
        <p className="pp-sheet-desc">This can’t be undone. Type <strong>{DELETE_WORD}</strong> to confirm.</p>
        <label className="pp-field-label" htmlFor="del-confirm">Type “{DELETE_WORD}”</label>
        <Input id="del-confirm" size="large" value={typed} onChange={e => setTyped(e.target.value)} autoComplete="off" />
        {auth.error && <p className="pp-form-error" role="alert">{auth.error}</p>}
      </Modal>
    </Panel>
  );
}

function SignedIn({ auth }: { auth: UseAuth }) {
  const sync = useSync();
  return (
    <div className="acc-stack">
      <Panel tone="velvet" className="acc-hero">
        <p className="pp-eyebrow">Signed in as</p>
        <p className="acc-email">{auth.user?.email}</p>
        <p className="acc-sync" role="status"><CloudCheck size={18} {...ICON} />{syncLine(sync)}</p>
        <div className="acc-row">
          <Button type="primary" size="large" icon={<RefreshCw size={18} {...ICON} />} loading={sync.status === 'syncing'} onClick={() => sync.syncNow()} disabled={!sync.enabled}>Sync now</Button>
          <Button size="large" ghost icon={<LogOut size={18} {...ICON} />} onClick={() => auth.signOut()}>Sign out</Button>
        </div>
      </Panel>
      <TwoStep auth={auth} />
      <DeleteAccount auth={auth} />
    </div>
  );
}

type View = { k: 'tabs'; tab: 'in' | 'up' } | { k: 'sent'; email: string } | { k: 'forgot'; email: string };

export default function AccountPage() {
  const auth = useAuth();
  const [view, setView] = useState<View>({ k: 'tabs', tab: 'in' });
  const go = (v: View) => { auth.clearMessages(); setView(v); };
  let body: React.ReactNode;
  if (auth.loading) body = <Panel><p className="pp-muted" role="status">Checking your account…</p></Panel>;
  else if (auth.user && auth.mfa.needsChallenge) body = <MfaChallenge auth={auth} />;
  else if (auth.user) body = <SignedIn auth={auth} />;
  else if (view.k === 'sent') body = <CheckEmail auth={auth} email={view.email} onBack={() => go({ k: 'tabs', tab: 'in' })} />;
  else if (view.k === 'forgot') body = <Forgot auth={auth} initial={view.email} onBack={() => go({ k: 'tabs', tab: 'in' })} />;
  else body = (
    <Panel className="acc-card">
      <Tabs activeKey={view.tab} onChange={k => go({ k: 'tabs', tab: k as 'in' | 'up' })} centered size="large" items={[
        { key: 'in', label: 'Sign in', children: <SignInForm auth={auth} onForgot={email => go({ k: 'forgot', email })} /> },
        { key: 'up', label: 'Create an account', children: <SignUpForm auth={auth} onSent={email => setView({ k: 'sent', email })} /> },
      ]} />
    </Panel>
  );
  return (
    <div className="page page-narrow">
      <PageHeader title="My account" what={auth.user ? 'Your cards are saved to your account and sync to your other devices.' : 'Optional. Sign in to keep your cards in sync on all your devices. Without an account, cards stay on this device.'} />
      <Messages auth={auth} />
      {body}
    </div>
  );
}

/** #/account/verified — the email confirmation link lands here. */
export function VerifiedPage() {
  const auth = useAuth();
  return (
    <div className="page page-narrow">
      <Panel className="acc-card">
        <Result status="success" title="Your email is confirmed" subTitle={auth.user ? 'You’re signed in. Your cards will sync to your account.' : 'You can sign in now.'}
          extra={<LinkButton to={auth.user ? '/' : '/account'} type="primary" size="large">{auth.user ? 'Go to my cards' : 'Sign in'}</LinkButton>} />
      </Panel>
    </div>
  );
}

/** #/account/reset — the password-reset link lands here. */
export function ResetPage() {
  const auth = useAuth();
  const [done, setDone] = useState(false);
  const [form] = Form.useForm<{ password: string }>();
  const password = Form.useWatch('password', form) ?? '';
  const email = auth.user?.email ?? '';
  if (done) {
    return (
      <div className="page page-narrow"><Panel className="acc-card">
        <Result status="success" title="Your new password is saved" extra={<LinkButton to="/" type="primary" size="large">Go to my cards</LinkButton>} />
      </Panel></div>
    );
  }
  return (
    <div className="page page-narrow">
      <PageHeader title="Choose a new password" what="Pick a new password for your account." />
      <Messages auth={auth} />
      {auth.loading ? <Panel><p className="pp-muted" role="status">Checking your link…</p></Panel> : !auth.user ? (
        <Panel className="acc-card">
          <Result status="warning" title="This link has expired" subTitle="Reset links work once and only for a short time. Ask for a new one."
            extra={<LinkButton to="/account" type="primary" size="large">Back to sign in</LinkButton>} />
        </Panel>
      ) : (
        <Panel className="acc-card">
          <Form form={form} layout="vertical" name="reset" aria-label="New password" onFinish={async v => { const r = await auth.updatePassword(v.password); if (r.ok) setDone(true); }}>
            <Form.Item label="New password" name="password" extra={<PasswordMeter password={password} email={email} />}
              rules={[{ required: true, message: 'Choose a password.' }, { validator: (_, v: string) => (!v || checkPassword(v, email).ok ? Promise.resolve() : Promise.reject(new Error(checkPassword(v, email).problems[0]))) }]}>
              <Input.Password autoComplete="new-password" size="large" />
            </Form.Item>
            <Button type="primary" htmlType="submit" size="large" block loading={auth.busy}>Save my new password</Button>
          </Form>
        </Panel>
      )}
    </div>
  );
}
