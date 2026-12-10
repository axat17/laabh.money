import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useLocation } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { CONTEXT_MAX, FEEDBACK_KINDS, KIND_LABELS, MESSAGE_MAX, sendFeedback, type FeedbackKind } from '../lib/feedback';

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
  const { register, handleSubmit, control, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema), defaultValues: { kind, context: (context ?? `page ${pathname}`).slice(0, CONTEXT_MAX), message: '', website: '' },
  });
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);
  const submit = async (v: Values) => {
    setState('sending'); setError(null);
    const r = await sendFeedback({ kind: v.kind, message: v.message, context: v.context, website: v.website });
    if (r.ok) setState('sent'); else { setState('idle'); setError(r.error); }
  };
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="fb-title">
      <DialogTitle id="fb-title">{state === 'sent' ? 'Thank you' : 'Tell us'}</DialogTitle>
      {state === 'sent' ? (
        <>
          <DialogContent><DialogContentText role="status">Message sent. Thanks for helping us get it right.</DialogContentText></DialogContent>
          <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
        </>
      ) : (
        <>
          <DialogContent>
            <DialogContentText sx={{ mb: 2 }}>Missing a card or store, or something looks wrong? We read every message.</DialogContentText>
            <Stack component="form" id="feedback-form" noValidate spacing={2} onSubmit={handleSubmit(submit)}>
              <Controller name="kind" control={control} render={({ field }) => (
                <TextField select label="What is it about?" {...field} error={!!errors.kind} helperText={errors.kind?.message}>
                  {FEEDBACK_KINDS.map(k => <MenuItem key={k} value={k}>{KIND_LABELS[k]}</MenuItem>)}
                </TextField>
              )} />
              <TextField label="Your message" multiline minRows={4} placeholder="For example: the Bilt card is missing." {...register('message')} error={!!errors.message}
                helperText={errors.message?.message ?? 'Don’t include personal info.'} slotProps={{ htmlInput: { maxLength: MESSAGE_MAX } }} />
              <TextField label="Where (filled in for you)" {...register('context')} slotProps={{ htmlInput: { maxLength: CONTEXT_MAX } }} />
              <div aria-hidden="true" style={{ position: 'absolute', left: -9999, width: '1px', height: '1px', overflow: 'hidden' }}>
                <label htmlFor="fb-website">Leave this empty</label><input id="fb-website" tabIndex={-1} autoComplete="off" {...register('website')} />
              </div>
              {error && <Alert severity="error">{error}</Alert>}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="contained" type="submit" form="feedback-form" disabled={state === 'sending'}>Send</Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
