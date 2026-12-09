// Compatibility layer: the older tools pages import these names. They now render antd Buttons (src/theme) so every screen matches.
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Button as AntButton } from 'antd';
import type { LinkProps } from 'react-router-dom';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';
interface Common { variant?: ButtonVariant; size?: ButtonSize; icon?: ReactNode; iconRight?: ReactNode; wide?: boolean }
const antProps = ({ variant = 'primary', size = 'md', icon, iconRight, wide }: Common) => ({
  type: variant === 'primary' ? 'primary' as const : variant === 'ghost' ? 'text' as const : 'default' as const,
  danger: variant === 'danger', size: size === 'lg' ? 'large' as const : 'middle' as const, block: wide,
  icon: icon ?? iconRight, iconPlacement: !icon && iconRight ? 'end' as const : 'start' as const,
});

export type ButtonProps = Common & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> & { loading?: boolean; type?: 'button' | 'submit' | 'reset' };
/** <Button variant="secondary" size="lg" icon={<Plus />} loading>Save</Button> — only ONE primary per screen (docs/UX-SPEC.md). */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant, size, icon, iconRight, wide, loading, type = 'button', color: _c, ...rest }, ref) {
  return <AntButton ref={ref} htmlType={type} loading={loading} {...antProps({ variant, size, icon, iconRight, wide })} {...(rest as object)} />;
});

/** Router link that looks like a button (HashRouter: href="#/route"). */
export function ButtonLink({ variant, size, icon, iconRight, wide, to, className, children, onClick, 'aria-label': al }: Common & Pick<LinkProps, 'to' | 'className' | 'children' | 'onClick' | 'aria-label'>) {
  return <AntButton href={`#${typeof to === 'string' ? to : to.pathname ?? '/'}`} className={className} onClick={onClick as never} aria-label={al} {...antProps({ variant, size, icon, iconRight, wide })}>{children as ReactNode}</AntButton>;
}

export type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'type' | 'color'> & { label: string; icon: ReactNode; size?: 'sm' | 'md'; variant?: 'ghost' | 'outline' | 'solid' };
/** Round icon-only button; `label` is the accessible name. 44px. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton({ label, icon, variant = 'ghost', size: _s, ...rest }, ref) {
  return <AntButton ref={ref} shape="circle" className="pp-iconbtn" aria-label={label} type={variant === 'solid' ? 'primary' : variant === 'outline' ? 'default' : 'text'} icon={<span aria-hidden="true">{icon}</span>} {...(rest as object)} />;
});
