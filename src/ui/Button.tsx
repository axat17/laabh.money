import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { cx } from './cx';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';
interface Common { variant?: ButtonVariant; size?: ButtonSize; icon?: ReactNode; iconRight?: ReactNode; wide?: boolean }
/** Class string shared by <Button> and <ButtonLink>. Primary = plain `.btn` (only ONE per screen — docs/UX-SPEC.md). */
export const btnClass = ({ variant = 'primary', size = 'md', wide }: Common, extra?: string) =>
  cx('btn', variant !== 'primary' && variant, size === 'sm' && 'sm', size === 'lg' && 'big', wide && 'wide', extra);

export type ButtonProps = Common & ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean };
/** <Button variant="secondary" size="lg" icon={<Plus />} loading>Save</Button> */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant, size, icon, iconRight, wide, loading, className, children, disabled, type = 'button', ...rest }, ref) {
  return (
    <button ref={ref} type={type} className={btnClass({ variant, size, wide }, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? <span className="btn-spinner" aria-hidden="true" /> : icon && <span className="btn-icon" aria-hidden="true">{icon}</span>}
      {children}
      {iconRight && <span className="btn-icon" aria-hidden="true">{iconRight}</span>}
    </button>
  );
});

/** Router link that looks like a button: <ButtonLink to="/free-money">See my free money</ButtonLink> */
export function ButtonLink({ variant, size, icon, iconRight, wide, className, children, ...rest }: Common & LinkProps) {
  return (
    <Link className={btnClass({ variant, size, wide }, className)} {...rest}>
      {icon && <span className="btn-icon" aria-hidden="true">{icon}</span>}
      {children}
      {iconRight && <span className="btn-icon" aria-hidden="true">{iconRight}</span>}
    </Link>
  );
}

export type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & { label: string; icon: ReactNode; size?: 'sm' | 'md'; variant?: 'ghost' | 'outline' | 'solid' };
/** Square icon-only button; `label` becomes the accessible name. Always ≥44px tap area. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton({ label, icon, size = 'md', variant = 'ghost', className, type = 'button', ...rest }, ref) {
  return <button ref={ref} type={type} aria-label={label} className={cx('ui-iconbtn', `is-${variant}`, size === 'sm' && 'is-sm', className)} {...rest}><span aria-hidden="true">{icon}</span></button>;
});
