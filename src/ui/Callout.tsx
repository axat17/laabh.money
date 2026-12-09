// Compatibility layer: a soft note = antd Alert.
import type { ReactNode } from 'react';
import { Alert } from 'antd';

const TYPE = { info: 'info', warning: 'warning', success: 'success', danger: 'error' } as const;
export function Callout({ tone = 'info', title, children, icon, role, className, action }: {
  tone?: 'info' | 'warning' | 'success' | 'danger'; title?: ReactNode; children?: ReactNode; icon?: ReactNode;
  role?: 'status' | 'alert' | 'note'; className?: string; action?: ReactNode;
}) {
  const body = <>{children}{action && <div className="ui-callout-action">{action}</div>}</>;
  return (
    <Alert type={TYPE[tone]} showIcon icon={icon} role={role} className={['ui-callout', className].filter(Boolean).join(' ')}
      title={title ?? body} description={title ? body : undefined} />
  );
}
