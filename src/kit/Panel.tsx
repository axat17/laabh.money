import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';

type Tone = 'default' | 'velvet' | 'soft' | 'gold';
export interface PanelProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  title?: ReactNode;
  /** Small line under the title. */
  description?: ReactNode;
  /** Right side of the header (a link, a tag). */
  extra?: ReactNode;
  footer?: ReactNode;
  /** default = white card with hairline; velvet = navy hero (light text); soft = sunken; gold = soft gold wash. */
  tone?: Tone;
  padding?: 'none' | 'md' | 'lg';
  as?: 'section' | 'div' | 'aside' | 'article' | 'nav';
  titleAs?: 'h2' | 'h3';
}

/**
 * The luxury surface every page is built from (a calm card: hairline border, soft long shadow, generous padding).
 *   <Panel title="Coming up" description="Free money that runs out soon." extra={<Link …/>}>…</Panel>
 *   <Panel tone="velvet" padding="lg">hero…</Panel>
 */
export const Panel = forwardRef<HTMLElement, PanelProps>(function Panel(
  { title, description, extra, footer, tone = 'default', padding = 'md', as: As = 'section', titleAs: H = 'h2', className, children, ...rest }, ref,
) {
  const head = title || extra;
  return (
    <As ref={ref as never} className={`pp-panel tone-${tone} pad-${padding}${className ? ' ' + className : ''}`} {...rest}>
      {head && (
        <div className="pp-panel-head">
          <div className="pp-panel-titles">
            {title && <H className="pp-panel-title">{title}</H>}
            {description && <p className="pp-panel-desc">{description}</p>}
          </div>
          {extra && <div className="pp-panel-extra">{extra}</div>}
        </div>
      )}
      {children}
      {footer && <div className="pp-panel-foot">{footer}</div>}
    </As>
  );
});
