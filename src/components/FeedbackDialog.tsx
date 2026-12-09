import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useLocation } from 'react-router-dom';
import { Button, Input, Result, Select, Typography } from './kit';
import { Field } from './ui/field';
import { CONTEXT_MAX, FEEDBACK_KINDS, KIND_LABELS, MESSAGE_MAX, sendFeedback, type FeedbackKind } from '../lib/feedback';
import { Sheet } from './blocks';

const schema = z.object({
  kind: z.enum(FEEDBACK_KINDS, { error: 'Please pick what this is about.' }),
  message: z.string().trim().min(1, 'Please write a short message.').max(MESSAGE_MAX, `Please keep it under ${MESSAGE_MAX} characters.`),
  context: z.string().max(CONTEXT_MAX).optional(),
  website: z.string().optional(),
});
type Values = z.infer<typeof schema>;

/** The "Tell us" form: what it's about, a message, optional context (pre-filled), a hidden honeypot. No name or email. */
export default function FeedbackDialog({ open, onClose, kind = 'other', context }: { open: boolean; onClose: () => void; kind?: FeedbackKind; context?: string }) {
  const { pathname } = useLocation();
  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema), defaultValues: { kind, context: (context ?? `page ${pathname}`).slice(0, CONTEXT_MAX), message: '', website: '' },
  });
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);
  const message = watch('message') ?? '';
  const submit = async (v: Values) => {
    setState('sending'); setError(null);
    const r = await sendFeedback({ kind: v.kind, message: v.message, context: v.context, website: v.website });
    if (r.ok) setState('sent'); else { setState('idle'); setError(r.error); }
  };
  return (
    <Sheet open={open} onClose={onClose} title={state === 'sent' ? 'Thank you' : 'Tell us'}
      description={state === 'sent' ? undefined : 'Missing a card or store, or something looks wrong? We read every message.'}
      footer={state === 'sent'
        ? <Button type="primary" block onClick={onClose}>Close</Button>
        : <><Button type="primary" block htmlType="submit" form="feedback-form" loading={state === 'sending'}>Send</Button><Button type="text" block onClick={onClose}>Cancel</Button></>}>
      {state === 'sent' ? (
        <Result status="success" title="Message sent" subTitle="Thanks for helping us get it right." />
      ) : (
        <form id="feedback-form" noValidate onSubmit={handleSubmit(submit)} className="flex flex-col gap-4">
          <Field id="fb-kind" label="What is it about?" error={errors.kind?.message}>
            <Select id="fb-kind" value={watch('kind')} onChange={v => setValue('kind', v as FeedbackKind)} options={FEEDBACK_KINDS.map(k => ({ value: k, label: KIND_LABELS[k] }))} />
          </Field>
          <Field id="fb-message" label="Your message" error={errors.message?.message} hint="Don’t include personal info.">
            <Input.TextArea id="fb-message" rows={4} maxLength={MESSAGE_MAX} showCount placeholder="For example: the Bilt card is missing." aria-invalid={!!errors.message} aria-describedby="fb-message-hint" {...register('message')} value={message} />
          </Field>
          <Field id="fb-context" label="Where (filled in for you)"><Input id="fb-context" maxLength={CONTEXT_MAX} {...register('context')} /></Field>
          <div aria-hidden="true" style={{ position: 'absolute', left: -9999, width: 1, height: 1, overflow: 'hidden' }}>
            <label htmlFor="fb-website">Leave this empty</label><Input id="fb-website" tabIndex={-1} autoComplete="off" {...register('website')} />
          </div>
          {error && <Typography.Text type="danger" role="alert">{error}</Typography.Text>}
        </form>
      )}
    </Sheet>
  );
}
