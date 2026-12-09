// The small layout + control layer every page builds on: shadcn/ui primitives (src/components/ui) wrapped with a few app-friendly props.
// No theme logic here: colours and sizes come from the CSS variables in src/styles/theme.css.
import {
  createContext, useContext, useEffect, useId, useRef, useState,
  type CSSProperties, type ElementType, type HTMLAttributes, type ReactNode,
} from 'react';
import { Check, ChevronDown, Eye, EyeOff, Info, OctagonAlert, Search, TriangleAlert, X, CircleCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import * as Collapsible from '@radix-ui/react-collapsible';
import { cn } from '@/lib/utils';
import { Button as UiButton, type ButtonProps as UiButtonProps } from './ui/button';
import { Badge } from './ui/badge';
import { Alert as UiAlert, AlertDescription, AlertTitle } from './ui/alert';
import { Card as UiCard } from './ui/card';
import { Input as UiInput, Textarea as UiTextarea } from './ui/input';
import { NativeSelect } from './ui/select';
import { Switch as UiSwitch } from './ui/switch';
import { Checkbox as UiCheckbox } from './ui/checkbox';
import { Slider as UiSlider } from './ui/slider';
import { Tabs as UiTabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { Popover as UiPopover, PopoverContent, PopoverTrigger, PopoverClose } from './ui/popover';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';
import { Table as UiTable, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Skeleton as UiSkeleton } from './ui/skeleton';

type Gap = number | string;
const px = (n: Gap | undefined) => (typeof n === 'number' ? `${n}px` : n);

// ------------------------------------------------------------------ layout
interface FlexProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  vertical?: boolean; gap?: Gap; align?: string; justify?: string; wrap?: boolean; component?: ElementType; children?: ReactNode; flex?: CSSProperties['flex'];
}
const ALIGN: Record<string, string> = { middle: 'center', start: 'flex-start', end: 'flex-end' };
export function Flex({ vertical, gap, align, justify, wrap, component: C = 'div', style, children, flex, ...rest }: FlexProps) {
  return (
    <C {...rest} style={{ display: 'flex', flexDirection: vertical ? 'column' : 'row', gap: px(gap), alignItems: ALIGN[align ?? ''] ?? align, justifyContent: justify, flexWrap: wrap ? 'wrap' : undefined, flex, ...style }}>{children}</C>
  );
}

export function Row({ gutter = 0, align, children, className, style, ...rest }: { gutter?: number | [number, number]; align?: string; children: ReactNode; className?: string; style?: CSSProperties } & Omit<HTMLAttributes<HTMLDivElement>, 'children'>) {
  const [gx, gy] = Array.isArray(gutter) ? gutter : [gutter, 0];
  return <div {...rest} className={cn('pp-row', className)} style={{ ['--gx' as string]: `${gx}px`, ['--gy' as string]: `${gy}px`, alignItems: align === 'middle' ? 'center' : align, ...style }}>{children}</div>;
}
type Span = number | undefined;
export function Col({ xs, sm, md, lg, xl, span, children, className, style, ...rest }: { xs?: Span; sm?: Span; md?: Span; lg?: Span; xl?: Span; span?: Span; children?: ReactNode; className?: string; style?: CSSProperties } & Omit<HTMLAttributes<HTMLDivElement>, 'children'>) {
  // fill forward: a breakpoint without a value keeps the previous one (xs defaults to 24 = full width)
  const v: Record<string, number> = {}; let last = span ?? 24;
  for (const [k, s] of [['xs', xs], ['sm', sm], ['md', md], ['lg', lg], ['xl', xl]] as const) { last = s ?? last; v[`--c-${k}`] = last; }
  return <div {...rest} className={cn('pp-col', className)} style={{ ...v, ...style }}>{children}</div>;
}

const BP = { sm: 576, md: 768, lg: 992, xl: 1200 } as const;
type Screens = { xs: boolean; sm: boolean; md: boolean; lg: boolean; xl: boolean };
const read = (): Screens => {
  const w = typeof window === 'undefined' ? 1280 : window.innerWidth;
  return { xs: true, sm: w >= BP.sm, md: w >= BP.md, lg: w >= BP.lg, xl: w >= BP.xl };
};
/** Which breakpoints are on right now (same names and widths as the old Grid.useBreakpoint). */
function useBreakpoint(): Screens {
  const [s, set] = useState(read);
  useEffect(() => {
    const on = () => set(prev => { const n = read(); return (Object.keys(n) as (keyof Screens)[]).every(k => n[k] === prev[k]) ? prev : n; });
    window.addEventListener('resize', on);
    on();
    return () => window.removeEventListener('resize', on);
  }, []);
  return s;
}
export const Grid = { useBreakpoint };

export function Space({ wrap, size = 8, children, direction, ...rest }: { wrap?: boolean; size?: number; direction?: 'vertical'; children?: ReactNode } & HTMLAttributes<HTMLDivElement>) {
  return <Flex {...rest} wrap={wrap} gap={size} vertical={direction === 'vertical'} align="center">{children}</Flex>;
}
/** Input + button glued together. */
Space.Compact = function Compact({ children, block, style }: { children: ReactNode; block?: boolean; style?: CSSProperties }) {
  return <div className="flex [&>*:not(:first-child)]:rounded-s-none [&>*:not(:last-child)]:rounded-e-none [&>*:not(:first-child)]:-ms-px [&>*]:min-w-0" style={{ width: block ? '100%' : undefined, ...style }}>{children}</div>;
};
export function Divider({ style, className }: { style?: CSSProperties; className?: string }) {
  return <hr role="separator" className={cn('my-2 h-px border-0 bg-border', className)} style={style} />;
}

/** Sticks to the bottom of the screen while the page is longer than the screen (used for "Done" buttons). */
export function StickyBar({ offset = 16, children }: { offset?: number; children: ReactNode }) {
  return <div className="sticky z-20" style={{ bottom: `calc(${offset}px + env(safe-area-inset-bottom))` }}>{children}</div>;
}

// ------------------------------------------------------------------ text
const TONE = { secondary: 'text-muted-foreground', danger: 'text-destructive', success: 'text-success', warning: 'text-warning' } as const;
type Tone = keyof typeof TONE;
interface TextProps extends HTMLAttributes<HTMLElement> { type?: Tone; strong?: boolean; ellipsis?: boolean; code?: boolean }
function Text({ type, strong, ellipsis, code, className, ...rest }: TextProps) {
  const T = strong ? 'strong' : 'span';
  return <T className={cn(type && TONE[type], strong && 'font-semibold', ellipsis && 'block truncate', code && 'rounded bg-muted px-1 font-mono text-[.9em]', className)} {...rest} />;
}
const TITLE_CLASS = ['', 'text-[28px] leading-9 font-semibold tracking-tight md:text-4xl md:leading-[44px]', 'text-xl leading-7 font-semibold md:text-2xl md:leading-8', 'text-lg leading-6 font-semibold', 'text-base font-semibold'];
function Title({ level = 1, className, ...rest }: HTMLAttributes<HTMLHeadingElement> & { level?: 1 | 2 | 3 | 4 }) {
  const H = `h${level}` as 'h1';
  return <H className={cn(TITLE_CLASS[level], className)} {...rest} />;
}
function Paragraph({ type, strong, className, ...rest }: HTMLAttributes<HTMLParagraphElement> & { type?: Tone; strong?: boolean }) {
  return <p className={cn(type && TONE[type], strong && 'font-semibold', className)} {...rest} />;
}
/** `<Typography>` wraps long-form text (legal pages, About): headings, lists, links and tables get reading styles from .prose-pp. */
function TypographyRoot({ className, ...rest }: HTMLAttributes<HTMLDivElement>) { return <div className={cn('prose-pp', className)} {...rest} />; }
export const Typography = Object.assign(TypographyRoot, { Text, Title, Paragraph });

// ------------------------------------------------------------------ buttons, tags, alerts
export interface ButtonProps extends Omit<UiButtonProps, 'variant' | 'size' | 'type' | 'color'> {
  type?: 'primary' | 'default' | 'text' | 'link' | 'dashed' | 'gold'; size?: 'small' | 'middle' | 'large'; block?: boolean; danger?: boolean; ghost?: boolean; loading?: boolean;
  icon?: ReactNode; iconPlacement?: 'start' | 'end'; href?: string; shape?: 'round'; htmlType?: 'button' | 'submit' | 'reset';
}
/** Button with a friendly prop set: type (primary / default / text / link), size, block, danger, icon, loading, href. */
export function Button({ type = 'default', size = 'middle', block, danger, ghost, loading, icon, iconPlacement = 'start', href, shape, htmlType, className, children, disabled, onClick, ...rest }: ButtonProps) {
  const variant = type === 'primary' ? (ghost ? (danger ? 'outline-destructive' : 'outline') : danger ? 'destructive' : 'default')
    : type === 'gold' ? 'gold' : type === 'text' ? (danger ? 'ghost-destructive' : 'ghost') : type === 'link' ? 'link' : danger ? 'outline-destructive' : 'outline';
  const cls = cn(size === 'large' && 'h-12 px-6 text-base', size === 'small' && 'h-9 px-3', block && 'w-full', shape === 'round' && 'rounded-full', type === 'dashed' && 'border-dashed', type === 'link' && 'h-auto min-h-11 px-1', className);
  const content = <>{iconPlacement === 'start' && (loading ? <Spinner /> : icon)}{children}{iconPlacement === 'end' && (loading ? <Spinner /> : icon)}</>;
  if (href !== undefined) {
    const external = /^https?:|^mailto:|^tel:/.test(href);
    return <UiButton asChild variant={variant} className={cls}>{external ? <a href={href} {...(rest as object)}>{content}</a> : <a href={href} onClick={onClick as never} {...(rest as object)}>{content}</a>}</UiButton>;
  }
  return <UiButton variant={variant} className={cls} type={htmlType ?? 'button'} disabled={disabled || loading} aria-busy={loading || undefined} onClick={onClick} {...rest}>{content}</UiButton>;
}
const Spinner = () => <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />;

const TAG_COLOR: Record<string, 'success' | 'warning' | 'gold' | 'default' | 'destructive'> = { success: 'success', green: 'success', warning: 'warning', gold: 'gold', error: 'destructive', red: 'destructive', default: 'default', blue: 'default', processing: 'default' };
export function Tag({ color, icon, children, className, style }: { bordered?: boolean; variant?: string; color?: string; icon?: ReactNode; children?: ReactNode; className?: string; style?: CSSProperties }) {
  return <Badge variant={TAG_COLOR[color ?? 'default'] ?? 'default'} className={className} style={style}>{icon}{children}</Badge>;
}

const ALERT_ICON = { info: Info, success: CircleCheck, warning: TriangleAlert, error: OctagonAlert } as const;
export function Alert({ type = 'info', showIcon, icon, title, description, banner, role, className, style, action, closable }: {
  closable?: { onClose?: () => void };
  type?: 'info' | 'success' | 'warning' | 'error'; showIcon?: boolean; icon?: ReactNode; title?: ReactNode; description?: ReactNode; banner?: boolean; role?: string; className?: string; style?: CSSProperties; action?: ReactNode;
}) {
  const I = ALERT_ICON[type];
  const tone = type === 'success' ? 'text-success' : type === 'warning' ? 'text-warning' : type === 'error' ? 'text-destructive' : 'text-foreground';
  return (
    <UiAlert variant={type === 'error' ? 'destructive' : type} role={role ?? (type === 'error' ? 'alert' : undefined)} className={cn(banner && 'rounded-none border-x-0 border-t-0 px-4 py-3', className)} style={style}>
      {(showIcon || banner) && <span className={cn('mt-0.5 shrink-0', tone)}>{icon ?? <I size={18} aria-hidden="true" />}</span>}
      <div className="min-w-0 flex-1">
        {title && <AlertTitle>{title}</AlertTitle>}
        {description && <AlertDescription className={title ? 'mt-1' : undefined}>{description}</AlertDescription>}
      </div>
      {action}
      {closable && <button type="button" aria-label="Close" onClick={closable.onClose} className="-m-2 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-accent"><X size={16} aria-hidden="true" /></button>}
    </UiAlert>
  );
}

// ------------------------------------------------------------------ cards, lists, stats
export function Card({ title, extra, size, children, className, style, styles, ...rest }: {
  title?: ReactNode; extra?: ReactNode; size?: 'small' | 'default'; children?: ReactNode; className?: string; style?: CSSProperties; styles?: { body?: CSSProperties };
} & Omit<HTMLAttributes<HTMLDivElement>, 'title'>) {
  const pad = size === 'small' ? 'p-4' : 'p-5 sm:p-6';
  return (
    <UiCard className={className} style={style} {...rest}>
      {(title || extra) && <div className={cn('flex items-center justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6', size === 'small' && 'px-4 pt-4 sm:px-4 sm:pt-4')}><div className="min-w-0">{title}</div>{extra && <div className="shrink-0 text-sm">{extra}</div>}</div>}
      <div className={cn(pad, (title || extra) && 'pt-3 sm:pt-3')} style={styles?.body}>{children}</div>
    </UiCard>
  );
}

interface ListProps<T> { dataSource: T[]; renderItem: (item: T, i: number) => ReactNode; 'aria-label'?: string; className?: string; style?: CSSProperties }
export function List<T>({ dataSource, renderItem, className, ...rest }: ListProps<T>) {
  return <ul className={cn('m-0 list-none divide-y divide-border p-0', className)} {...rest}>{dataSource.map((it, i) => renderItem(it, i))}</ul>;
}
function ListItem({ children, actions, extra, className, ...rest }: { children?: ReactNode; actions?: ReactNode[]; extra?: ReactNode; className?: string } & Omit<HTMLAttributes<HTMLLIElement>, 'children'>) {
  return (
    <li {...rest} className={cn('pp-li flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-3', className)}>
      <div className="min-w-0 flex-1 basis-56">{children}</div>
      {extra && <div data-row-extra="" className="max-w-full min-w-0 text-end">{extra}</div>}
      {actions && actions.length > 0 && <div data-row-extra="" className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </li>
  );
}
function ListMeta({ avatar, title, description }: { avatar?: ReactNode; title?: ReactNode; description?: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      {avatar && <div className="shrink-0">{avatar}</div>}
      <div className="min-w-0 flex-1">
        {title && <div className="font-semibold leading-6 [&_a]:inline-flex [&_a]:min-h-6 [&_a]:items-center [&_a]:after:absolute [&_a]:after:inset-0 [&_a]:after:content-['']">{title}</div>}
        {description && <div className="text-sm text-muted-foreground">{description}</div>}
      </div>
    </div>
  );
}
ListItem.Meta = ListMeta;
List.Item = ListItem;

export function Statistic({ title, value, className, ...rest }: { title?: ReactNode; value: ReactNode; className?: string } & Omit<HTMLAttributes<HTMLDivElement>, 'title'>) {
  return (
    <div className={cn('min-w-0', className)} {...rest}>
      {title && <div className="text-sm text-muted-foreground">{title}</div>}
      <div className="text-2xl leading-8 font-semibold tabular-nums">{value}</div>
    </div>
  );
}

export function Descriptions({ items, column = 1, size }: { items: { key: string; label: ReactNode; children: ReactNode }[]; column?: number | { xs?: number; sm?: number }; size?: string }) {
  const s = useBreakpoint();
  const cols = typeof column === 'number' ? column : s.sm ? column.sm ?? column.xs ?? 1 : column.xs ?? 1;
  return (
    <dl className={cn('m-0 grid gap-x-6 gap-y-3', size === 'small' && 'text-sm')} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {items.map(i => <div key={i.key} className="min-w-0"><dt className="text-muted-foreground">{i.label}</dt><dd className="m-0 font-medium">{i.children}</dd></div>)}
    </dl>
  );
}

export function Timeline({ items }: { items: { key?: string; color?: string; content?: ReactNode; children?: ReactNode }[] }) {
  return (
    <ol className="m-0 list-none p-0">
      {items.map((it, i) => (
        <li key={it.key ?? i} className="relative flex gap-3 pb-4 last:pb-0">
          <span className="relative flex w-3 shrink-0 justify-center" aria-hidden="true">
            <span className={cn('z-10 mt-1.5 size-3 rounded-full border-2 bg-card', it.color === 'orange' ? 'border-warning' : 'border-gold')} />
            {i < items.length - 1 && <span className="absolute top-5 -bottom-4 w-px bg-border" />}
          </span>
          <div className="min-w-0 flex-1">{it.content ?? it.children}</div>
        </li>
      ))}
    </ol>
  );
}

export function Steps({ items, current = 0, ...rest }: { items: { title: ReactNode; icon?: ReactNode }[]; current?: number; size?: string; responsive?: boolean; 'aria-label'?: string }) {
  return (
    <ol className="m-0 flex list-none flex-wrap gap-x-6 gap-y-2 p-0" aria-label={rest['aria-label']}>
      {items.map((it, i) => (
        <li key={i} aria-current={i === current ? 'step' : undefined} className={cn('flex items-center gap-2 text-sm', i <= current ? 'text-panel-foreground' : 'text-panel-muted')}>
          <span className={cn('flex size-7 items-center justify-center rounded-full border border-panel-accent/60', i < current && 'bg-panel-accent text-gold-foreground', i === current && 'text-panel-accent')}>{i < current ? <Check size={14} aria-hidden="true" /> : it.icon ?? i + 1}</span>
          {it.title}
        </li>
      ))}
    </ol>
  );
}

export function Result({ status, title, subTitle, icon, extra }: { status?: 'success' | 'warning' | 'error' | 'info'; title: ReactNode; subTitle?: ReactNode; icon?: ReactNode; extra?: ReactNode }) {
  const I = status === 'success' ? CircleCheck : status === 'warning' ? TriangleAlert : status === 'error' ? OctagonAlert : Info;
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-6 text-center" role="status">
      <span className={status === 'success' ? 'text-success' : status === 'warning' ? 'text-warning' : status === 'error' ? 'text-destructive' : 'text-gold-text'}>{icon ?? <I size={48} aria-hidden="true" />}</span>
      <h2 className="text-xl font-semibold">{title}</h2>
      {subTitle && <p className="text-muted-foreground">{subTitle}</p>}
      {extra && <div className="mt-2 flex flex-wrap justify-center gap-2">{extra}</div>}
    </div>
  );
}

export function Skeleton({ rows: r, paragraph, avatar, active: _a }: { rows?: number; paragraph?: { rows: number }; avatar?: boolean; active?: boolean }) {
  const rows = paragraph?.rows ?? r ?? 3;
  return (
    <div role="status" aria-label="Loading" className="flex gap-3">
      {avatar && <UiSkeleton className="size-10 rounded-full" />}
      <div className="flex flex-1 flex-col gap-2">{Array.from({ length: rows }, (_, i) => <UiSkeleton key={i} className="h-4" style={{ width: i === rows - 1 ? '60%' : '100%' }} />)}</div>
    </div>
  );
}

Skeleton.Node = function SkeletonNode({ style, children }: { style?: CSSProperties; children?: ReactNode; active?: boolean }) {
  return <div role="status" className="skel flex items-center justify-center text-sm text-muted-foreground" style={style}>{children}</div>;
};

// ------------------------------------------------------------------ progress
export function Progress({ percent = 0, showInfo = true, size, type, status, format, className, style, ...aria }: {
  percent?: number; showInfo?: boolean; size?: 'small' | number; type?: 'line' | 'circle'; status?: 'success' | 'normal'; format?: () => ReactNode; className?: string; style?: CSSProperties;
  'aria-label'?: string; 'aria-valuetext'?: string; 'aria-hidden'?: boolean | 'true';
}) {
  const p = Math.max(0, Math.min(100, percent));
  if (type === 'circle') {
    const d = typeof size === 'number' ? size : 80, r = d / 2 - 6, c = 2 * Math.PI * r;
    return (
      <div role="progressbar" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100} className={cn('relative shrink-0', className)} style={{ width: d, height: d, ...style }} {...aria}>
        <svg width={d} height={d} viewBox={`0 0 ${d} ${d}`} aria-hidden="true">
          <circle cx={d / 2} cy={d / 2} r={r} fill="none" strokeWidth="8" className="stroke-muted" />
          <circle cx={d / 2} cy={d / 2} r={r} fill="none" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(p / 100) * c} ${c}`} transform={`rotate(-90 ${d / 2} ${d / 2})`} className={status === 'success' ? 'stroke-success' : 'stroke-gold'} />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-xl font-semibold" aria-hidden="true">{format ? format() : `${Math.round(p)}%`}</span>
      </div>
    );
  }
  return (
    <div className={cn('flex items-center gap-3', className)} style={style}>
      <div role="progressbar" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100} className={cn('relative w-full overflow-hidden rounded-full bg-muted', size === 'small' ? 'h-1.5' : 'h-2')} {...aria}>
        <div className={cn('h-full rounded-full transition-[width] duration-300', status === 'success' ? 'bg-success' : 'bg-gold')} style={{ width: `${p}%` }} />
      </div>
      {showInfo && <span className="w-10 shrink-0 text-end text-sm" aria-hidden="true">{Math.round(p)}%</span>}
    </div>
  );
}

// ------------------------------------------------------------------ collapse
export function Collapse({ items, ghost, size: _s }: { items: { key: string; label: ReactNode; children: ReactNode }[]; ghost?: boolean; size?: string }) {
  return (
    <div className={cn('overflow-hidden', !ghost && 'rounded-2xl border bg-card shadow-[var(--shadow-card)]')}>
      {items.map((it, i) => (
        <Collapsible.Root key={it.key} className={cn(!ghost && i > 0 && 'border-t')}>
          <Collapsible.Trigger className={cn('group flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 py-3 text-start text-base font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring', ghost ? 'px-0' : 'px-5')}>
            <span className="min-w-0">{it.label}</span>
            <ChevronDown aria-hidden="true" size={18} className="shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
          </Collapsible.Trigger>
          <Collapsible.Content className={cn('pb-4 text-sm', ghost ? 'px-0' : 'px-5')}>{it.children}</Collapsible.Content>
        </Collapsible.Root>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ form controls
interface InputExtra { prefix?: ReactNode; suffix?: ReactNode; allowClear?: boolean; size?: 'large' | 'middle' | 'small'; status?: 'error' }
type InputProps = InputExtra & Omit<React.ComponentProps<'input'>, 'size' | 'prefix'>;
export function Input({ prefix, suffix, allowClear, size, status, className, style, value, onChange, ...rest }: InputProps) {
  if (status === 'error') rest['aria-invalid'] = true;
  const clearable = allowClear && value !== undefined && String(value).length > 0;
  const clear = () => { const el = { target: { value: '' }, currentTarget: { value: '' } } as unknown as React.ChangeEvent<HTMLInputElement>; onChange?.(el); };
  const bare = !prefix && !suffix && !allowClear;
  if (bare) return <UiInput className={cn(size === 'large' && 'h-12', className)} style={style} value={value} onChange={onChange} {...rest} />;
  return (
    <div className="relative w-full" style={style}>
      {prefix && <span className="pointer-events-none absolute start-3 top-1/2 flex -translate-y-1/2 items-center text-muted-foreground">{prefix}</span>}
      <UiInput className={cn(prefix ? 'ps-9' : undefined, (suffix || allowClear) && 'pe-10', size === 'large' && 'h-12', className)} value={value} onChange={onChange} {...rest} />
      {clearable && !suffix && <button type="button" aria-label="Clear" onClick={clear} className="absolute end-1 top-1/2 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:text-foreground"><X size={16} aria-hidden="true" /></button>}
      {suffix && <span className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground">{suffix}</span>}
    </div>
  );
}
Input.TextArea = function TextArea({ rows, maxLength, showCount, autoSize, className, ...rest }: React.ComponentProps<'textarea'> & { showCount?: boolean; autoSize?: { minRows?: number; maxRows?: number } }) {
  const len = String(rest.value ?? '').length;
  return <div className="w-full"><UiTextarea rows={rows ?? autoSize?.minRows ?? 3} maxLength={maxLength} className={className} {...rest} />{showCount && maxLength && <div className="mt-1 text-end text-xs text-muted-foreground" aria-hidden="true">{len} / {maxLength}</div>}</div>;
};
Input.Password = function Password(props: Omit<InputProps, 'type'>) {
  const [show, setShow] = useState(false);
  return <Input {...props} type={show ? 'text' : 'password'} suffix={<button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(s => !s)} className="-me-2 flex size-9 cursor-pointer items-center justify-center rounded-md hover:text-foreground">{show ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}</button>} />;
};
Input.Search = function SearchInput(props: InputProps) { return <Input {...props} prefix={<Search size={16} aria-hidden="true" />} />; };

const fmtNum = (v: number | null | undefined, precision?: number) => (v === null || v === undefined || Number.isNaN(v) ? '' : precision !== undefined ? v.toFixed(precision) : String(v));
export function InputNumber({ value, onChange, min, max, precision, step: _step, prefix, suffix, size, controls: _c, changeOnWheel: _w, style, className, ...rest }: {
  value?: number | null; onChange?: (v: number | null) => void; min?: number; max?: number; precision?: number; step?: number; prefix?: ReactNode; suffix?: ReactNode; size?: 'large' | 'middle'; controls?: boolean; changeOnWheel?: boolean;
  style?: CSSProperties; className?: string; id?: string; disabled?: boolean; inputMode?: 'decimal' | 'numeric'; 'aria-label'?: string; 'aria-describedby'?: string; 'aria-labelledby'?: string;
}) {
  const [text, setText] = useState(() => fmtNum(value, undefined));
  const editing = useRef(false);
  useEffect(() => { if (!editing.current) setText(fmtNum(value, precision)); }, [value, precision]);
  const parse = (t: string) => { const n = Number(t.replace(/[,\s$%]/g, '')); return t.trim() === '' || !Number.isFinite(n) ? null : n; };
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
  return (
    <Input {...rest} type="text" inputMode={rest.inputMode ?? 'decimal'} autoComplete="off" value={text} prefix={prefix} suffix={suffix} size={size} className={className} style={{ width: '100%', ...style }}
      onFocus={() => { editing.current = true; }}
      onChange={e => { const t = e.target.value.replace(/[^0-9.,\-]/g, ''); setText(t); onChange?.(parse(t)); }}
      onBlur={() => { editing.current = false; const n = parse(text); if (n === null) { setText(''); return; } const c = clamp(n); setText(fmtNum(c, precision)); if (c !== n) onChange?.(c); }} />
  );
}

type Opt<T> = { value: T; label: string; disabled?: boolean };
export function Select<T extends string | number = string>({ options, value, onChange, placeholder, id, style, className, disabled, ...aria }: {
  options: (Opt<T> | T)[]; value?: T | null; onChange?: (v: T) => void; placeholder?: string; id?: string; style?: CSSProperties; className?: string; disabled?: boolean;
  popupMatchSelectWidth?: boolean; size?: string; 'aria-label'?: string; 'aria-labelledby'?: string; 'aria-describedby'?: string;
}) {
  const { popupMatchSelectWidth: _p, size: _z, ...a } = aria;
  const opts = options.map(o => (typeof o === 'object' ? o : { value: o, label: String(o) }) as Opt<T>);
  return (
    <NativeSelect id={id} disabled={disabled} wrapperClassName={className} wrapperStyle={style} value={value === undefined || value === null ? '' : String(value)}
      onChange={e => { const o = opts.find(x => String(x.value) === e.target.value); if (o) onChange?.(o.value); }} {...a}>
      {(value === undefined || value === null) && <option value="" disabled hidden>{placeholder ?? 'Choose…'}</option>}
      {opts.map(o => <option key={String(o.value)} value={String(o.value)} disabled={o.disabled}>{o.label}</option>)}
    </NativeSelect>
  );
}

export function Switch({ checked, onChange, ...rest }: { checked?: boolean; onChange?: (v: boolean) => void; id?: string; disabled?: boolean; className?: string; style?: CSSProperties; 'aria-label'?: string; 'aria-labelledby'?: string }) {
  return <UiSwitch checked={checked} onCheckedChange={onChange} {...rest} />;
}

const GroupCtx = createContext<{ value: (string | number)[]; toggle: (v: string | number) => void } | null>(null);
export function Checkbox({ checked, onChange, value, children, id, disabled }: { checked?: boolean; onChange?: (e: { target: { checked: boolean } }) => void; value?: string | number; children?: ReactNode; id?: string; disabled?: boolean }) {
  const g = useContext(GroupCtx);
  const auto = useId();
  const cid = id ?? auto;
  const on = g && value !== undefined ? g.value.includes(value) : !!checked;
  return (
    <div className="inline-flex min-h-11 items-center gap-3">
      <UiCheckbox id={cid} checked={on} disabled={disabled} onCheckedChange={c => { if (g && value !== undefined) g.toggle(value); else onChange?.({ target: { checked: c === true } }); }} />
      {children && <label htmlFor={cid} className="cursor-pointer">{children}</label>}
    </div>
  );
}
Checkbox.Group = function CheckboxGroup({ value = [], onChange, options }: { value?: (string | number)[]; onChange?: (v: (string | number)[]) => void; options: { value: string | number; label: ReactNode }[] }) {
  const toggle = (v: string | number) => onChange?.(value.includes(v) ? value.filter(x => x !== v) : [...value, v]);
  return <GroupCtx.Provider value={{ value, toggle }}><div role="group" className="flex flex-wrap gap-x-6">{options.map(o => <Checkbox key={o.value} value={o.value}>{o.label}</Checkbox>)}</div></GroupCtx.Provider>;
};

export function Slider({ value, onChange, min = 0, max = 100, step = 1, style, className, ...aria }: {
  value: number; onChange?: (v: number) => void; min?: number; max?: number; step?: number; style?: CSSProperties; className?: string; 'aria-label'?: string; 'aria-labelledby'?: string; ariaLabelForHandle?: string; tooltip?: unknown;
}) {
  return <UiSlider className={className} style={style} min={min} max={max} step={step} value={[value]} onValueChange={v => onChange?.(v[0])} thumbLabel={aria.ariaLabelForHandle ?? aria['aria-label']} labelledBy={aria['aria-labelledby']} />;
}

export function Segmented<T extends string | number>({ options, value, onChange, block, style, ...aria }: {
  options: { value: T; label: ReactNode; icon?: ReactNode }[]; value: T; onChange?: (v: T) => void; block?: boolean; size?: string; style?: CSSProperties; 'aria-label'?: string; 'aria-labelledby'?: string;
}) {
  return (
    <ToggleGroup type="single" value={String(value)} onValueChange={(v: string) => { const o = options.find(x => String(x.value) === v); if (o) onChange?.(o.value); }} className={block ? 'flex w-full' : undefined} style={style} aria-label={aria['aria-label']} aria-labelledby={aria['aria-labelledby']}>
      {options.map(o => <ToggleGroupItem key={String(o.value)} value={String(o.value)} aria-label={typeof o.label === 'string' ? o.label : undefined}>{o.icon}{o.label}</ToggleGroupItem>)}
    </ToggleGroup>
  );
}

/** A pressable option tile (aria-pressed): used for "pick a starting point" style choices. */
export function OptionButton({ pressed, icon, children, onClick }: { pressed: boolean; icon?: ReactNode; children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={pressed} onClick={onClick}
      className={cn('flex min-h-12 w-full cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-start text-sm font-medium transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring', pressed ? 'border-gold bg-accent ring-1 ring-gold' : 'bg-card')}>
      {icon && <span aria-hidden="true" className="shrink-0 text-gold-text">{icon}</span>}{children}
    </button>
  );
}

export function Tabs({ items, activeKey, defaultActiveKey, onChange, centered: _c }: { items: { key: string; label: ReactNode; children: ReactNode }[]; activeKey?: string; defaultActiveKey?: string; onChange?: (k: string) => void; centered?: boolean }) {
  const many = items.length > 3;
  const [own, setOwn] = useState(defaultActiveKey ?? items[0]?.key);
  const value = activeKey ?? own;
  const pick = (k: string) => { setOwn(k); onChange?.(k); };
  return (
    <UiTabs value={value} onValueChange={pick}>
      <TabsList className={many ? 'justify-start overflow-x-auto' : undefined}>
        {/* onClick as well as Radix's pointer-down: a plain click (assistive tech, scripts) switches tabs too */}
        {items.map(i => <TabsTrigger key={i.key} value={i.key} onClick={() => pick(i.key)} className={many ? 'flex-none' : undefined}>{i.label}</TabsTrigger>)}
      </TabsList>
      {items.map(i => <TabsContent key={i.key} value={i.key}>{i.children}</TabsContent>)}
    </UiTabs>
  );
}

// ------------------------------------------------------------------ overlays
export function Modal({ open, onCancel, title, footer, width = 480, children, 'aria-label': ariaLabel, srTitle, sheet }: {
  open: boolean; onCancel: () => void; title?: ReactNode; footer?: ReactNode; width?: number; children?: ReactNode; 'aria-label'?: string; srTitle?: boolean; sheet?: boolean; centered?: boolean; closable?: unknown; destroyOnHidden?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onCancel(); }}>
      <DialogContent sheet={sheet} aria-describedby={undefined} aria-label={ariaLabel} style={{ ['--dlg-w' as string]: `${width}px` }}>
        <DialogHeader><DialogTitle className={cn('text-lg font-semibold', srTitle && 'sr-only')}>{title}</DialogTitle></DialogHeader>
        {children}
        {footer && <DialogFooter>{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}

export function Popover({ title, content, children }: { title?: ReactNode; content: ReactNode; children: ReactNode; trigger?: string[]; placement?: string }) {
  return (
    <UiPopover>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent>{title && <div className="mb-2 font-semibold">{title}</div>}{content}</PopoverContent>
    </UiPopover>
  );
}

/** Asks "are you sure?" next to the button. */
export function Popconfirm({ title, okText = 'OK', cancelText = 'Cancel', okButtonProps, onConfirm, children }: { title: ReactNode; okText?: string; cancelText?: string; okButtonProps?: { danger?: boolean }; onConfirm: () => void; children: ReactNode }) {
  return (
    <UiPopover>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent role="alertdialog" aria-label={typeof title === 'string' ? title : undefined}>
        <p className="mb-3 font-medium">{title}</p>
        <div className="flex justify-end gap-2">
          <PopoverClose asChild><Button size="small">{cancelText}</Button></PopoverClose>
          <PopoverClose asChild><Button size="small" type="primary" danger={okButtonProps?.danger} onClick={onConfirm}>{okText}</Button></PopoverClose>
        </div>
      </PopoverContent>
    </UiPopover>
  );
}

export interface MenuItem { key: string; label: ReactNode; icon?: ReactNode; danger?: boolean; onClick?: () => void }
export function Dropdown({ items, children, align = 'end' }: { items: MenuItem[]; children: ReactNode; align?: 'start' | 'end' }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align={align}>
        {items.map(i => <DropdownMenuItem key={i.key} danger={i.danger} onSelect={() => i.onClick?.()} asChild={i.onClick ? undefined : true}>{i.onClick ? <>{i.icon}{i.label}</> : <div className="flex items-center gap-2">{i.icon}{i.label}</div>}</DropdownMenuItem>)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ------------------------------------------------------------------ table
export interface Column<T> { title: ReactNode; dataIndex?: keyof T & string; key?: string; // eslint-disable-next-line @typescript-eslint/no-explicit-any
  render?: (value: any, row: T, index: number) => ReactNode; align?: 'start' | 'end' | 'center' | 'right' | 'left'; width?: number; responsive?: string[] }
export function Table<T extends object>({ columns, dataSource, rowKey, pagination, loading, locale, showHeader = true, size: _s, scroll: _sc, onRow, ...aria }: {
  onRow?: (r: T) => { onClick?: () => void; style?: CSSProperties };
  columns: Column<T>[]; dataSource: T[]; rowKey: string | ((r: T, i: number) => string); pagination?: false | { pageSize?: number; showSizeChanger?: boolean; hideOnSinglePage?: boolean };
  loading?: boolean; locale?: { emptyText?: ReactNode }; showHeader?: boolean; size?: string; scroll?: unknown; 'aria-label'?: string;
}) {
  const [page, setPage] = useState(0);
  const pageSize = pagination ? pagination.pageSize ?? 10 : Infinity;
  const pages = Math.max(1, Math.ceil(dataSource.length / pageSize));
  useEffect(() => { if (page >= pages) setPage(pages - 1); }, [page, pages]);
  const rows = pagination ? dataSource.slice(page * pageSize, (page + 1) * pageSize) : dataSource;
  const keyOf = (r: T, i: number) => (typeof rowKey === 'function' ? rowKey(r, i) : String((r as Record<string, unknown>)[rowKey]));
  return (
    <div className="flex flex-col gap-3" aria-busy={loading || undefined}>
      <UiTable aria-label={aria['aria-label']}>
        {showHeader && <TableHeader><TableRow>{columns.map((c, i) => <TableHead key={c.key ?? c.dataIndex ?? i} className={(c.align === 'end' || c.align === 'right') ? 'text-end' : c.align === 'center' ? 'text-center' : undefined}>{c.title}</TableHead>)}</TableRow></TableHeader>}
        <TableBody>
          {rows.length === 0 && <TableRow><TableCell colSpan={columns.length} className="py-6 text-center text-muted-foreground">{loading ? 'Loading…' : locale?.emptyText ?? 'Nothing here.'}</TableCell></TableRow>}
          {rows.map((r, i) => (
            <TableRow key={keyOf(r, page * (pagination ? pageSize : 0) + i)} {...onRow?.(r)}>
              {columns.map((c, j) => { const v = c.dataIndex ? (r as Record<string, unknown>)[c.dataIndex] : undefined; return <TableCell key={c.key ?? c.dataIndex ?? j} className={(c.align === 'end' || c.align === 'right') ? 'text-end' : c.align === 'center' ? 'text-center' : undefined}>{c.render ? c.render(v, r, i) : (v as ReactNode)}</TableCell>; })}
            </TableRow>
          ))}
        </TableBody>
      </UiTable>
      {pagination && !(pagination.hideOnSinglePage && pages <= 1) && pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-2 text-sm">
          <Button size="small" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</Button>
          <span aria-live="polite">Page {page + 1} of {pages}</span>
          <Button size="small" disabled={page >= pages - 1} onClick={() => setPage(p => p + 1)}>Next</Button>
        </nav>
      )}
    </div>
  );
}

/** A link (or plain text) styled for use in lists. Kept here so pages need no extra imports. */
export const RowLink = ({ to, children }: { to: string; children: ReactNode }) => <Link to={to} data-row-link="">{children}</Link>;

