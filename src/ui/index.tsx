// The app's building blocks: thin names over stock Ionic components (iOS look), so every page says the same thing the same way.
import { Children, cloneElement, createContext, Fragment, isValidElement, useContext, useEffect, useRef, useState, type AriaRole, type CSSProperties, type FormEventHandler, type MouseEvent, type MouseEventHandler, type ReactElement, type ReactNode, type Ref } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  IonAccordion, IonAccordionGroup, IonBadge, IonButton, IonCard, IonCardContent, IonCheckbox, IonChip, IonCol, IonContent, IonFooter, IonHeader, IonInput, IonItem, IonLabel, IonList,
  IonModal, IonPopover, IonProgressBar, IonRadio, IonRadioGroup, IonRange, IonRow, IonSegment, IonSegmentButton, IonSelect, IonSelectOption, IonSkeletonText, IonSpinner, IonTextarea, IonTitle, IonToggle, IonToolbar,
} from '@ionic/react';
import { ErrorIcon, InfoIcon, SearchIcon, SuccessIcon, WarningIcon } from './icons';

export type Tone = 'primary' | 'success' | 'warning' | 'error' | 'info' | 'secondary' | 'inherit' | 'default';
const ION: Partial<Record<Tone, string>> = { primary: 'primary', success: 'success', warning: 'warning', error: 'danger', info: 'primary', secondary: 'medium', inherit: 'dark' };
export const ionColor = (t?: Tone) => (t ? ION[t] : undefined);
const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ') || undefined;

interface Base {
  children?: ReactNode; id?: string; className?: string; style?: CSSProperties; role?: AriaRole; tabIndex?: number; title?: string;
  'aria-label'?: string; 'aria-labelledby'?: string; 'aria-describedby'?: string; 'aria-live'?: 'polite' | 'off' | 'assertive'; 'aria-atomic'?: boolean | 'true'; 'aria-hidden'?: boolean | 'true';
  'data-testid'?: string; [data: `data-${string}`]: unknown;
}
type Tag = keyof React.JSX.IntrinsicElements;

// ---------------------------------------------------------------- links
type Click = MouseEventHandler<HTMLElement>;
/** A real link (open in a new tab works) that moves inside the app without reloading. */
export function useGo(to?: string, onClick?: Click): { href?: string; onClick?: Click } {
  const nav = useNavigate();
  if (to === undefined) return { onClick };
  const path = to.startsWith('/') ? to : '/' + to;
  return { href: '#' + path, onClick: (e: MouseEvent<HTMLElement>) => { onClick?.(e); if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); nav(path); } };
}

/** Ionic copies aria-* onto its inner button only once. This keeps them right when they change (pressed, open, a new name). */
function useAria<T extends object>(props: T, hostRole?: string): [Ref<never>, T] {
  const ref = useRef<HTMLElement>(null);
  const mine = Object.entries(props).filter(([k]) => k.startsWith('aria-') && k !== 'aria-hidden'), key = JSON.stringify(mine);
  useEffect(() => {
    const el = ref.current; let live = !!el;
    const set = (tries = 0) => {
      if (!live) return;
      const inner = el!.shadowRoot?.querySelector('button, a') ?? (el!.tagName.startsWith('ION-') ? null : el!);
      if (!inner) { if (tries < 60) requestAnimationFrame(() => set(tries + 1)); return; } // not drawn yet
      if (hostRole) el!.setAttribute('role', hostRole);
      for (const [k, v] of mine) if (v === undefined) inner.removeAttribute(k); else inner.setAttribute(k, String(v));
    };
    set();
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return [ref as Ref<never>, Object.fromEntries(Object.entries(props).filter(([k]) => !mine.some(m => m[0] === k))) as T];
}

// ---------------------------------------------------------------- text and layout
type Variant = 'h1' | 'h2' | 'h3' | 'h4' | 'body1' | 'body2' | 'caption';
const TAG: Record<Variant, Tag> = { h1: 'h1', h2: 'h2', h3: 'h3', h4: 'h4', body1: 'p', body2: 'p', caption: 'span' };
export function Text({ variant = 'body1', component, color, noWrap, className, ref, htmlFor, dateTime, ...rest }: Base & { variant?: Variant; component?: Tag; color?: Tone; noWrap?: boolean; ref?: Ref<HTMLElement>; htmlFor?: string; dateTime?: string }) {
  const C = (component ?? TAG[variant]) as 'p';
  return <C ref={ref as Ref<HTMLParagraphElement>} {...({ htmlFor, dateTime } as object)} className={cx(`t-${variant === 'body1' ? 'body' : variant}`, color && color !== 'inherit' && `c-${color === 'secondary' ? 'muted' : color}`, noWrap && 'nowrap', className)} {...rest} />;
}
export function Box({ component = 'div', ref, ...rest }: Base & { component?: Tag; ref?: Ref<HTMLElement>; onClick?: Click; onKeyDown?: React.KeyboardEventHandler; [k: string]: unknown }) {
  const C = component as 'div';
  return <C ref={ref as Ref<HTMLDivElement>} {...rest} />;
}
/** Things in a column (or a row) with even gaps. */
export function Stack({ component = 'div', direction = 'column', spacing = 0, className, style, ref, ...rest }: Base & { component?: Tag; direction?: 'row' | 'column'; spacing?: number; ref?: Ref<HTMLElement>; onSubmit?: FormEventHandler; noValidate?: boolean; name?: string; hidden?: boolean }) {
  const C = component as 'div';
  return <C ref={ref as Ref<HTMLDivElement>} className={cx('stack', className)} style={{ display: 'flex', flexDirection: direction, gap: spacing * 8, ...style }} {...rest} />;
}
type Span = number | 'auto' | 'grow';
export function Grid({ container, size, component, className, style, role, children, ...rest }: Base & { container?: boolean; spacing?: unknown; wrap?: 'nowrap'; component?: 'ul' | 'li' | 'dl'; size?: Span | { xs?: Span; sm?: Span; md?: Span; lg?: Span; xl?: Span } }) {
  const s = typeof size === 'object' ? size : { xs: size }, v = (x?: Span) => (x === undefined || x === 'grow' ? undefined : String(x));
  if (container) return <IonRow role={role ?? (component === 'ul' ? 'list' : undefined)} className={className} style={{ margin: '0 -5px', ...style }} {...rest}>{children}</IonRow>;
  return <IonCol role={role ?? (component === 'li' ? 'listitem' : undefined)} size={v(s.xs)} sizeSm={v(s.sm)} sizeMd={v(s.md)} sizeLg={v(s.lg)} className={className} style={style} {...rest}>{children}</IonCol>;
}
/** A thin line. With text inside ("or"), the line runs on both sides of it. */
export const Divider = ({ children, ...p }: Base) => children
  ? <div {...p} className={cx('divider', p.className)}><hr /><Text component="span" variant="body2" color="secondary">{children}</Text><hr /></div>
  : <hr {...p} />;
export const Skeleton = ({ width, height = 20, ...rest }: Base & { width?: number | string; height?: number | string }) => <IonSkeletonText animated {...rest} style={{ width, height, borderRadius: 8 }} />;
export const Spinner = () => <IonSpinner aria-hidden="true" />;

// ---------------------------------------------------------------- buttons
interface BtnProps extends Base {
  variant?: 'contained' | 'outlined' | 'text'; color?: Tone; size?: 'small' | 'medium' | 'large'; startIcon?: ReactNode; endIcon?: ReactNode; loading?: boolean; disabled?: boolean; fullWidth?: boolean; round?: boolean;
  to?: string; href?: string; target?: string; rel?: string; download?: string; type?: 'button' | 'submit' | 'reset'; onClick?: Click; form?: string; autoFocus?: boolean;
  'aria-expanded'?: boolean; 'aria-pressed'?: boolean; 'aria-haspopup'?: 'menu' | 'dialog' | 'true'; 'aria-controls'?: string; 'aria-current'?: 'page'; 'aria-keyshortcuts'?: string;
}
export function Button({ variant = 'text', color, size, startIcon, endIcon, loading, disabled, fullWidth, round, to, href, onClick, children, autoFocus, ...rest }: BtnProps) {
  const go = useGo(to, onClick), [ref, own] = useAria(rest);
  const slot = (n: ReactNode, name: string) => (isValidElement(n) ? cloneElement(n as ReactElement<{ slot?: string }>, { slot: name }) : n);
  return (
    <IonButton fill={variant === 'contained' ? 'solid' : variant === 'outlined' ? 'outline' : 'clear'} color={ionColor(color)} size={size === 'small' ? 'small' : size === 'large' ? 'large' : 'default'} shape={round ? 'round' : undefined}
      expand={fullWidth ? 'block' : undefined} disabled={disabled || loading} data-autofocus={autoFocus ? '' : undefined} {...own} ref={ref} href={go.href ?? href} onClick={go.onClick as never}>
      {loading ? <IonSpinner slot="start" name="crescent" /> : slot(startIcon, 'start')}{children}{slot(endIcon, 'end')}
    </IonButton>
  );
}
export function IconButton({ children, size, ...rest }: Omit<BtnProps, 'variant'>) {
  return <Button size={size} round {...rest}>{isValidElement(children) ? cloneElement(children as ReactElement<{ slot?: string }>, { slot: 'icon-only' }) : children}</Button>;
}
/** A round pick-me button: filled when on. */
export const ToggleChip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) => <Button round size="small" variant={on ? 'contained' : 'outlined'} aria-pressed={on} onClick={onClick}>{children}</Button>;
/** A small label. With onClick it is a small round button. */
export function Chip({ label, color, icon, onClick, variant, size: _s, ...rest }: Base & { label: ReactNode; color?: Tone; icon?: ReactElement; onClick?: () => void; variant?: 'outlined' | 'filled'; size?: 'small'; 'aria-pressed'?: boolean }) {
  if (onClick) return <Button round size="small" variant={variant === 'filled' ? 'contained' : 'outlined'} color={color} startIcon={icon} onClick={onClick} {...rest}>{label}</Button>;
  return <IonChip outline={variant !== 'filled'} color={ionColor(color)} style={{ pointerEvents: 'none', margin: 0 }} {...rest}>{icon}<IonLabel>{label}</IonLabel></IonChip>;
}
export const Badge = ({ color = 'primary', ...rest }: Base & { color?: Tone }) => <IonBadge color={ionColor(color)} {...rest} />;

// ---------------------------------------------------------------- cards, notices, lists
export function Card({ component, role, 'aria-label': al, 'aria-labelledby': ab, ...rest }: Base & { component?: Tag; to?: string; ref?: Ref<HTMLIonCardElement> }) {
  const card = <IonCard {...rest} />;
  // Ionic drops names put on the card itself, so a card with a name gets a named box around it.
  return al || ab || role ? <div role={role ?? (component === 'nav' ? 'navigation' : 'region')} aria-label={al} aria-labelledby={ab}>{card}</div> : card;
}
export const CardContent = (p: Base) => <IonCardContent {...p} />;
/** A whole card you can tap. */
export function CardAction({ to, onClick, children, ...rest }: Base & { to?: string; onClick?: () => void; 'aria-pressed'?: boolean }) {
  const go = useGo(to, onClick as Click | undefined), [ref, own] = useAria(rest);
  return <IonItem button lines="none" detail={!!to} {...own} ref={ref} href={go.href} onClick={go.onClick as never}>{children}</IonItem>;
}
const NOTE = { info: [InfoIcon, 'primary'], success: [SuccessIcon, 'success'], warning: [WarningIcon, 'warning'], error: [ErrorIcon, 'error'] } as const;
export function Alert({ severity = 'info', icon, action, onClose, children, className, ...rest }: Base & { severity?: keyof typeof NOTE; icon?: ReactNode; action?: ReactNode; onClose?: () => void }) {
  const [I, tone] = NOTE[severity];
  return <div className={cx('note', className)} {...rest}>{icon ?? <I color={tone} />}<div>{children}</div>{action}{onClose && !action && <Button size="small" onClick={onClose}>Dismiss</Button>}</div>;
}

/** Ionic puts everything in a row side by side. Icons and ListText are made for that; anything else goes in one block that fills the row. */
function rowContent(children: ReactNode): ReactNode {
  const all = Children.toArray(children), side = (c: ReactNode) => isValidElement(c) && (c.type === ListIcon || !!(c.props as { slot?: string }).slot);
  const rest = all.filter(c => !side(c));
  if (!rest.length || rest.some(c => isValidElement(c) && (c.type === ListText || c.type === Fragment))) return children;
  return <>{all.filter(side)}<div className="row-block">{rest}</div></>;
}
const Lines = createContext<{ lines?: 'inset' | 'none'; shared?: boolean }>({});
export function List({ inset, className, children, component: _c, disablePadding: _d, ...rest }: Base & { inset?: boolean; component?: Tag; disablePadding?: boolean; onMouseDown?: () => void }) {
  return <IonList role="list" className={cx(inset && 'inset', className)} {...rest}>{children}</IonList>;
}
/** One row. `flush` rows hold a ListButton (a row you can tap) plus an optional button at the end. */
export function ListItem({ divider, flush, secondaryAction, children, disableGutters: _g, className, ...rest }: Base & { divider?: boolean; flush?: boolean; disableGutters?: boolean; secondaryAction?: ReactNode; ref?: Ref<HTMLElement> }) {
  const lines = divider ? 'inset' : 'none';
  if (flush) return <Lines.Provider value={{ lines, shared: !!secondaryAction }}><div role={secondaryAction ? 'listitem' : undefined} className={cx('li', className)} {...rest as object}>{children}{secondaryAction && <div className="li-end">{secondaryAction}</div>}</div></Lines.Provider>;
  return <IonItem role="listitem" lines={lines} className={className} {...rest as object}>{rowContent(children)}{secondaryAction && <div slot="end">{secondaryAction}</div>}</IonItem>;
}
export function ListButton({ to, onClick, selected, divider, children, detail, ...rest }: Base & { to?: string; onClick?: (e: MouseEvent<HTMLElement>) => void; selected?: boolean; divider?: boolean; detail?: boolean; onMouseDown?: Click; onMouseMove?: Click; 'aria-current'?: 'page'; 'aria-selected'?: boolean }) {
  const go = useGo(to, onClick), ctx = useContext(Lines), [ref, own] = useAria(rest, ctx.shared ? 'none' : undefined); // with a second button in the row, the row itself is the list item
  return <IonItem button detail={detail ?? !!to} color={selected ? 'light' : undefined} lines={divider ? 'inset' : ctx.lines ?? 'none'} {...own as object} ref={ref} href={go.href} onClick={go.onClick as never}>{rowContent(children)}</IonItem>;
}
export const ListIcon = ({ children }: Base) => <span slot="start" style={{ display: 'inline-flex', fontSize: 24 }}>{children}</span>;
export function ListText({ primary, secondary, bold, ...rest }: Base & { primary: ReactNode; secondary?: ReactNode; bold?: boolean }) {
  return <IonLabel className="ion-text-wrap" {...rest}><div style={bold ? { fontWeight: 600 } : undefined}>{primary}</div>{secondary && <p>{secondary}</p>}</IonLabel>;
}
export const Progress = ({ value, color = 'primary', ...rest }: Base & { value: number; color?: Tone; 'aria-valuetext'?: string }) => <IonProgressBar value={Math.min(1, Math.max(0, value / 100))} color={ionColor(color)} {...rest} />;

export function Accordion({ expanded, onChange, children, ...rest }: Base & { expanded?: boolean; onChange?: (e: unknown, open: boolean) => void }) {
  return <IonAccordionGroup {...rest} {...(expanded === undefined ? {} : { value: expanded ? 'a' : undefined })} onIonChange={e => { if (e.target === e.currentTarget) onChange?.(e, e.detail.value === 'a'); }}><IonAccordion value="a" style={{ borderRadius: 12, overflow: 'hidden' }}>{children}</IonAccordion></IonAccordionGroup>;
}
export const AccordionSummary = ({ children }: Base) => <IonItem slot="header" lines="none"><IonLabel className="ion-text-wrap">{children}</IonLabel></IonItem>;
export const AccordionDetails = ({ children }: Base) => <div slot="content" className="ion-padding" style={{ background: 'var(--ion-item-background)' }}>{children}</div>;

// ---------------------------------------------------------------- forms
export type FieldEvent = { target: { value: string; name?: string }; type?: string };
export interface FieldProps extends Base {
  label?: ReactNode; value?: string | number | null; onChange?: (e: FieldEvent) => void; onBlur?: (e: FieldEvent) => void; onFocus?: () => void; onKeyDown?: React.KeyboardEventHandler;
  helperText?: ReactNode; error?: boolean; select?: boolean; multiline?: boolean; minRows?: number; type?: 'text' | 'date' | 'email' | 'password' | 'month' | 'time' | 'number' | 'search' | 'tel' | 'url'; placeholder?: string; disabled?: boolean; autoFocus?: boolean; required?: boolean;
  autoComplete?: string; inputMode?: 'decimal' | 'numeric' | 'email' | 'text' | 'search'; maxLength?: number; name?: string; spellCheck?: boolean; readOnly?: boolean; start?: ReactNode; end?: ReactNode; fullWidth?: boolean; ref?: Ref<unknown>; min?: string | number; max?: string | number; step?: string | number; pattern?: string;
}
/** A labelled box to type in, or (with `select`) to choose from. */
export function TextField({ label, value, onChange, onBlur, onFocus, helperText, error, select, multiline, minRows, start, end, autoFocus, autoComplete, maxLength, spellCheck, readOnly, inputMode, fullWidth: _f, children, style, id, ref, type = 'text', name, ...rest }: FieldProps) {
  const text = typeof helperText === 'string' ? helperText.trim() || undefined : undefined;
  const shared = {
    id, label: typeof label === 'string' ? label : undefined, labelPlacement: 'stacked' as const, name, ...(value === undefined ? {} : { value: String(value ?? '') }), helperText: error ? undefined : text, errorText: error ? text : undefined, className: error ? 'ion-invalid ion-touched' : undefined,
    // Forms that don't pass `value` (react-hook-form) read it from this event, so it must be the box's real text.
    onIonBlur: (e: { target: unknown }) => onBlur?.({ type: 'blur', target: { name, value: String(value ?? (e.target as { value?: string | null } | null)?.value ?? '') } }), onIonFocus: onFocus, 'data-autofocus': autoFocus ? '' : undefined, ref: ref as never,
  };
  const fire = (e: { detail: { value?: string | number | null } }) => onChange?.({ target: { name, value: String(e.detail.value ?? '') } });
  // Typing must reach the page's state at once, or fast typing could be overwritten by the letter before.
  const typed: typeof fire = e => flushSync(() => fire(e));
  return (
    <div style={style}>
      <div className="field">
        {select ? <IonSelect {...shared} {...rest as object} interface={Children.toArray(children).length > 8 ? 'modal' : 'popover'} onIonChange={fire}>{children}</IonSelect>
          : multiline ? <IonTextarea {...shared} {...rest as object} readonly={readOnly} autoGrow rows={minRows ?? 3} maxlength={maxLength} onIonInput={typed}>{children}</IonTextarea>
          : <IonInput {...shared} {...rest as object} type={type} inputmode={inputMode} maxlength={maxLength} spellcheck={spellCheck} autocomplete={autoComplete as never} onIonInput={typed}>
              {start && <span slot="start" className="c-muted">{start}</span>}{end && <span slot="end" className="c-muted">{end}</span>}
            </IonInput>}
      </div>
      {helperText && !text && typeof helperText !== 'string' && <Text variant="caption" component="div" color={error ? 'error' : 'secondary'} style={{ padding: '4px 16px 0' }}>{helperText}</Text>}
    </div>
  );
}
export const SelectOption = ({ value, children, disabled }: { value: string | number; children: ReactNode; disabled?: boolean }) => <IonSelectOption value={String(value)} disabled={disabled}>{children}</IonSelectOption>;

/** A search box with a list of matches under it. Tapping one picks it; Enter picks the first. With `free`, any text is fine and the list is only a shortcut. */
export function SearchPick<T>({ value, onChange, found, row, keyOf, onPick, none, listLabel = 'Matches', free, always, below, ...rest }: Omit<FieldProps, 'value' | 'onChange' | 'children'> & {
  value: string; onChange: (v: string) => void; found: T[]; row: (x: T) => ReactNode; keyOf: (x: T) => string; onPick: (x: T) => void; none?: ReactNode; listLabel?: string; free?: boolean; always?: boolean; /** Shown under the matches while something is typed. */ below?: ReactNode;
}) {
  const typed = value.trim().length > 0;
  return (
    <div>
      <TextField autoComplete="off" spellCheck={false} start={free ? undefined : <SearchIcon />} {...rest} value={value} onChange={e => onChange(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && found[0] !== undefined && typed && !free) { e.preventDefault(); onPick(found[0]); } if (e.key === 'Escape' && typed && !free) onChange(''); }} />
      {(typed || free || always) && found.length > 0 && <List inset aria-label={listLabel} style={{ marginTop: 8, maxHeight: 360, overflowY: 'auto' }}>
        {found.map((x, i) => <ListItem key={keyOf(x)} flush divider={i < found.length - 1}><ListButton onClick={() => onPick(x)}>{row(x)}</ListButton></ListItem>)}
      </List>}
      {typed && !found.length && none && <Text color="secondary" variant="body2" style={{ padding: '8px 16px' }}>{none}</Text>}
      {typed && below}
      {!free && <div className="sr-only" role="status" aria-live="polite">{typed ? (found.length === 1 ? '1 match' : `${found.length} matches`) : ''}</div>}
    </div>
  );
}

interface Check { checked?: boolean; onChange?: (e: { target: { checked: boolean } }, checked: boolean) => void; disabled?: boolean; children?: ReactNode; id?: string; 'aria-label'?: string; className?: string; style?: CSSProperties; 'data-testid'?: string }
const check = (f: Check['onChange']) => (e: { detail: { checked: boolean } }) => f?.({ target: { checked: e.detail.checked } }, e.detail.checked);
export const Switch = ({ onChange, children, ...p }: Check) => <IonToggle justify="space-between" {...p} style={children ? p.style : { flex: 'none', width: 'auto' }} onIonChange={check(onChange)}>{children}</IonToggle>;
export const Checkbox = ({ onChange, children, ...p }: Check) => <IonCheckbox labelPlacement="end" justify="start" {...p} onIonChange={check(onChange)}>{children}</IonCheckbox>;
export const RadioGroup = ({ value, onChange, children, style, ...rest }: Base & { value: string; onChange: (e: unknown, v: string) => void }) => <IonRadioGroup value={value} onIonChange={e => onChange(e, e.detail.value)} {...rest}><div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, ...style }}>{children}</div></IonRadioGroup>;
export const Radio = ({ value, children, disabled }: { value: string; children: ReactNode; disabled?: boolean }) => <IonRadio value={value} disabled={disabled} labelPlacement="end">{children}</IonRadio>;
/** Two to five choices side by side. */
export const Segment = ({ value, onChange, children, scrollable, ...rest }: Base & { value: string | number; onChange: (e: unknown, v: never) => void; scrollable?: boolean }) => <IonSegment value={value} scrollable={scrollable} onIonChange={e => onChange(e, e.detail.value as never)} {...rest}>{children}</IonSegment>;
export const SegmentButton = ({ value, children, ...rest }: Base & { value: string | number }) => <IonSegmentButton value={value} {...rest}><IonLabel>{children}</IonLabel></IonSegmentButton>;
export const Slider = ({ value, onChange, min, max, step, ...rest }: Base & { value: number; min: number; max: number; step: number; onChange: (e: unknown, v: number) => void }) => <IonRange value={value} min={min} max={max} step={step} onIonInput={e => onChange(e, e.detail.value as number)} {...rest} />;

// ---------------------------------------------------------------- sheets (slide up on phones, centered on computers)
export function Dialog({ open, onClose, children, 'aria-label': al }: Base & { open: boolean; onClose?: () => void }) {
  const ref = useRef<HTMLIonModalElement>(null);
  const [label, setLabel] = useState(al);
  // The sheet's name for screen readers is its title; the field marked autoFocus gets the cursor.
  const ready = () => {
    const el = ref.current; if (!el) return;
    const name = al ?? el.querySelector('ion-title')?.textContent ?? undefined; setLabel(name);
    if (name) el.shadowRoot?.querySelector('[role="dialog"]')?.setAttribute('aria-label', name);
    const f = el.querySelector('[data-autofocus]') as (HTMLElement & { setFocus?: () => Promise<void> }) | null; void (f?.setFocus?.() ?? f?.focus());
  };
  useEffect(() => { if (al) setLabel(al); }, [al]);
  // Tell "the page closed it" from "the person swiped it away": only the second one needs reporting. Matters when a sheet is reopened while it is still closing.
  const byPage = useRef(false);
  useEffect(() => { if (!open) byPage.current = true; }, [open]);
  return <IonModal ref={ref} isOpen={open} aria-label={label} onWillPresent={() => { byPage.current = false; }} onDidPresent={ready} onDidDismiss={() => { if (!byPage.current) onClose?.(); byPage.current = false; }}>{children}</IonModal>;
}
export const DialogTitle = ({ children, id }: Base) => <IonHeader><IonToolbar><IonTitle id={id}>{children}</IonTitle></IonToolbar></IonHeader>;
export const DialogContent = ({ children }: Base) => <IonContent className="ion-padding">{children}</IonContent>;
export const DialogText = Text;
export const DialogActions = ({ children }: Base) => <IonFooter><IonToolbar><div className="actions">{children}</div></IonToolbar></IonFooter>;

/** A small bubble of help next to the button that opened it. */
export const Popover = ({ event, onClose, children, 'aria-label': al }: Base & { event: Event | undefined; onClose: () => void }) => <IonPopover isOpen={!!event} event={event} onDidDismiss={onClose} aria-label={al}><div className="ion-padding">{children}</div></IonPopover>;

// ---------------------------------------------------------------- tables (only where numbers really need columns)
export const Table = ({ children, wrap, ...rest }: Base & { wrap?: string }) => <div className="table-wrap" {...(wrap ? { role: 'region', tabIndex: 0, 'aria-label': wrap } : {})}><table className="table" {...rest}>{children}</table></div>;

/** True on screens wide enough for the sidebar. */
export function useWide(): boolean {
  const q = '(min-width: 992px)';
  const [wide, set] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const m = window.matchMedia(q), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return wide;
}
