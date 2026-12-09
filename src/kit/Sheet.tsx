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
export function Sheet({ open, onClose, title, description, children, footer, role = 'dialog', width = 480, className }: SheetProps) {
  const screens = Grid.useBreakpoint();
  const phone = !screens.md;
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
