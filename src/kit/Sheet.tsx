import { useEffect } from 'react';
// One API for "a panel over the page": a bottom sheet (antd Drawer, placement bottom) on phones, a centred Modal on bigger screens.
import { Drawer, Grid, Modal } from 'antd';
import type { ReactNode } from 'react';

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  /** One plain line under the title. */
  description?: ReactNode;
  children?: ReactNode;
  /** Buttons, stacked full-width on phones. */
  footer?: ReactNode;
  role?: 'dialog' | 'alertdialog';
  width?: number;
  className?: string;
}

/** <Sheet open title="Load these cards?" description="Nothing changes until you choose." footer={…}>…</Sheet> */
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
/** Keeps Tab / Shift+Tab inside the open sheet (antd's own trap can let focus fall back to the page). */
export function useFocusTrap(open: boolean, selector: string) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const roots = document.querySelectorAll<HTMLElement>(selector);
      const root = roots[roots.length - 1];
      if (!root) return;
      const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => el.offsetParent !== null || el === document.activeElement);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1], act = document.activeElement as HTMLElement | null;
      const inside = !!act && root.contains(act);
      if (e.shiftKey && (act === first || !inside)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (act === last || !inside)) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [open, selector]);
}

export function Sheet({ open, onClose, title, description, children, footer, role = 'dialog', width = 480, className }: SheetProps) {
  const screens = Grid.useBreakpoint();
  const phone = !screens.md;
  useFocusTrap(open, phone ? '.pp-sheet-root .ant-drawer-section' : '.pp-sheet .ant-modal-section, .pp-sheet [role=dialog]');
  const body = <>{description && <p className="pp-sheet-desc">{description}</p>}{children}</>;
  const foot = footer ? <div className="pp-sheet-foot">{footer}</div> : null;
  if (phone) {
    return (
      <Drawer open={open} onClose={onClose} placement="bottom" title={title} footer={foot} size="auto" closable={{ 'aria-label': 'Close' }}
        className={`pp-sheet is-bottom${className ? ' ' + className : ''}`} rootClassName="pp-sheet-root" destroyOnHidden>
        <div role={role === 'alertdialog' ? 'alert' : undefined}>{body}</div>
      </Drawer>
    );
  }
  return (
    <Modal open={open} onCancel={onClose} title={title} footer={foot} width={width} centered closable={{ 'aria-label': 'Close' }}
      className={`pp-sheet${className ? ' ' + className : ''}`} destroyOnHidden>
      {body}
    </Modal>
  );
}
