import { useState } from 'react';
import { Button, Form, Input, Result, Select } from 'antd';
import { useLocation } from 'react-router-dom';
import { CONTEXT_MAX, FEEDBACK_KINDS, KIND_LABELS, MESSAGE_MAX, sendFeedback, type FeedbackKind } from '../lib/feedback';
import { Sheet } from '../kit/Sheet';

interface Values { kind: FeedbackKind; message: string; context?: string; website?: string }

/** The "Tell us" form: what it's about, a message, optional context (pre-filled), a hidden honeypot. No name or email. */
export default function FeedbackDialog({ open, onClose, kind = 'other', context }: { open: boolean; onClose: () => void; kind?: FeedbackKind; context?: string }) {
  const { pathname } = useLocation();
  const [form] = Form.useForm<Values>();
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);
  const submit = async (v: Values) => {
    setState('sending'); setError(null);
    const r = await sendFeedback({ kind: v.kind, message: v.message, context: v.context, website: v.website });
    if (r.ok) setState('sent'); else { setState('idle'); setError(r.error); }
  };
  return (
    <Sheet open={open} onClose={onClose} title={state === 'sent' ? 'Thank you' : 'Tell us'} className="pp-feedback"
      description={state === 'sent' ? undefined : 'Missing a card or store, or something looks wrong? We read every message.'}
      footer={state === 'sent'
        ? <Button type="primary" size="large" block onClick={onClose}>Close</Button>
        : <><Button type="primary" size="large" block loading={state === 'sending'} onClick={() => form.submit()}>Send</Button><Button type="text" size="large" block onClick={onClose}>Cancel</Button></>}>
      {state === 'sent' ? (
        <Result status="success" title="Message sent" subTitle="Thanks for helping us get it right." />
      ) : (
        <Form form={form} layout="vertical" onFinish={submit} initialValues={{ kind, context: (context ?? `page ${pathname}`).slice(0, CONTEXT_MAX), message: '' }}>
          <Form.Item name="kind" label="What is it about?" rules={[{ required: true }]}>
            <Select options={FEEDBACK_KINDS.map(k => ({ value: k, label: KIND_LABELS[k] }))} />
          </Form.Item>
          <Form.Item name="message" label="Your message" rules={[{ required: true, whitespace: true, message: 'Please write a short message.' }, { max: MESSAGE_MAX, message: `Please keep it under ${MESSAGE_MAX} characters.` }]}
            extra="Don’t include personal info.">
            <Input.TextArea rows={4} maxLength={MESSAGE_MAX} showCount placeholder="For example: the Bilt card is missing." />
          </Form.Item>
          <Form.Item name="context" label="Where (filled in for you)">
            <Input maxLength={CONTEXT_MAX} />
          </Form.Item>
          <div className="pp-hp" aria-hidden="true">
            <Form.Item name="website" label="Leave this empty"><Input tabIndex={-1} autoComplete="off" /></Form.Item>
          </div>
          {error && <p className="pp-form-error" role="alert">{error}</p>}
        </Form>
      )}
    </Sheet>
  );
}
