// "Tell us" links + the in-app feedback form (lazy). Hidden entirely when the Supabase project is not configured.
import { createContext, lazy, Suspense, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Button } from 'antd';
import { feedbackEnabled, type FeedbackKind } from '../lib/feedback';

export interface FeedbackOpen { kind?: FeedbackKind; context?: string }
const Ctx = createContext<((o?: FeedbackOpen) => void) | null>(null);
const FeedbackDialog = lazy(() => import('./FeedbackDialog'));

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<(FeedbackOpen & { open: boolean; n: number }) | null>(null);
  const open = useCallback((o: FeedbackOpen = {}) => setState(s => ({ ...o, open: true, n: (s?.n ?? 0) + 1 })), []);
  const value = useMemo(() => (feedbackEnabled ? open : null), [open]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {feedbackEnabled && state && <Suspense fallback={null}>
        <FeedbackDialog key={state.n} open={state.open} kind={state.kind} context={state.context} onClose={() => setState(s => s && { ...s, open: false })} />
      </Suspense>}
    </Ctx.Provider>
  );
}
/** open({ kind: 'missing-card', context: 'home' }) — null when feedback is not available in this build. */
export const useFeedback = () => useContext(Ctx);

/** A quiet link-style button that opens the form. Renders nothing when feedback is not available. */
export function TellUs({ kind, context, children }: FeedbackOpen & { children: ReactNode; className?: string }) {
  const open = useFeedback();
  if (!open) return null;
  return <Button type="link" size="small" style={{ padding: 0, height: 'auto' }} onClick={() => open({ kind, context })}>{children}</Button>;
}
