// Plain HTML stand-ins for Ionic, used by unit tests only (jsdom can't draw web components).
import { createContext, useContext, useId, useState, type ReactNode } from 'react';

type P = Record<string, unknown> & { children?: ReactNode };
const KEEP = /^(id|className|style|role|tabIndex|title|name|type|disabled|placeholder|href|target|rel|download|form|min|max|step|ref|aria-.*|data-.*|on(Click|KeyDown|MouseDown|Submit))$/;
const html = (p: P) => Object.fromEntries(Object.entries(p).filter(([k, v]) => KEEP.test(k) && v !== undefined));
const box = (Tag: 'div' | 'span' | 'h1' | 'header' | 'footer' | 'hr') => (p: P) => <Tag {...html(p)}>{p.children}</Tag>;
const div = box('div');
export const IonApp = div, IonButtons = div, IonCard = div, IonCardContent = div, IonCol = div, IonRow = div, IonContent = div, IonHeader = div, IonFooter = div, IonLabel = div, IonList = div, IonMenu = div, IonSplitPane = div, IonToolbar = div;
export const IonTitle = box('h1'), IonBadge = box('span'), IonChip = box('span'), IonSkeletonText = box('span'), IonSpinner = box('span');
export const IonIcon = (p: P) => <span {...html(p)} />;
export const setupIonicReact = () => {};

export const IonButton = (p: P) => (p.href ? <a {...html(p)}>{p.children}</a> : <button type="button" {...html(p)}>{p.children}</button>);
export const IonItem = (p: P) => (p.href ? <a {...html(p)}>{p.children}</a> : p.button ? <button type="button" {...html(p)}>{p.children}</button> : <div {...html(p)}>{p.children}</div>);
export const IonProgressBar = (p: P) => <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Number(p.value) * 100)} {...html(p)} />;

const fire = (f: unknown, detail: unknown) => { const e = { detail, target: 1, currentTarget: 1 }; (f as ((e: unknown) => void) | undefined)?.(e); };
/** Label, box and help line, wired the way Ionic wires them. `value` left out = the box keeps its own text. */
function field(Tag: 'input' | 'textarea' | 'select') {
  return function Field(p: P) {
    const gen = useId(), id = (p.id as string) ?? gen, own = html(p), help = (p.errorText ?? p.helperText) as string | undefined;
    const send = (v: string) => { fire(p.onIonInput, { value: v }); fire(p.onIonChange, { value: v }); };
    const shared = { ...own, id, readOnly: p.readonly as boolean, autoComplete: p.autocomplete as string, maxLength: p.maxlength as number, inputMode: p.inputmode as 'text', 'aria-invalid': p.errorText ? true : undefined, 'aria-describedby': help ? `${id}-help` : undefined, onBlur: p.onIonBlur as () => void, onFocus: p.onIonFocus as () => void, ...('value' in p ? { value: p.value as string } : {}) };
    return (
      <div>
        {p.label ? <label htmlFor={id}>{p.label as string}</label> : null}
        {Tag === 'select' ? <select {...shared} onChange={e => send(e.target.value)}>{p.children}</select>
          : Tag === 'textarea' ? <textarea {...shared} onChange={e => send(e.target.value)} />
          : <><input {...shared} onChange={e => send(e.target.value)} />{p.children}</>}
        {help && <div id={`${id}-help`}>{help}</div>}
      </div>
    );
  };
}
export const IonInput = field('input'), IonTextarea = field('textarea'), IonSelect = field('select');
export const IonSelectOption = (p: P) => <option value={p.value as string} disabled={p.disabled as boolean}>{p.children}</option>;
export const IonRange = (p: P) => <input type="range" {...html(p)} value={p.value as number} onChange={e => fire(p.onIonInput, { value: Number(e.target.value) })} />;

const tick = (role?: string) => (p: P) => <label><input type="checkbox" role={role} {...html(p)} checked={!!p.checked} onChange={e => fire(p.onIonChange, { checked: e.target.checked })} />{p.children}</label>;
export const IonToggle = tick('switch'), IonCheckbox = tick();

const Pick = createContext<{ value?: unknown; set: (v: unknown) => void }>({ set: () => {} });
const group = (role: string) => (p: P) => <Pick.Provider value={{ value: p.value, set: v => fire(p.onIonChange, { value: v }) }}><div role={role} {...html(p)}>{p.children}</div></Pick.Provider>;
export const IonRadioGroup = group('radiogroup'), IonSegment = group('tablist');
export const IonRadio = (p: P) => { const g = useContext(Pick); return <label><input type="radio" checked={g.value === p.value} onChange={() => g.set(p.value)} />{p.children}</label>; };
export const IonSegmentButton = (p: P) => { const g = useContext(Pick); return <button type="button" role="tab" aria-selected={g.value === p.value} onClick={() => g.set(p.value)}>{p.children}</button>; };

export function IonAccordionGroup(p: P) {
  const [own, setOwn] = useState<unknown>();
  const value = 'value' in p ? p.value : own;
  return <Pick.Provider value={{ value, set: v => { setOwn(v); fire(p.onIonChange, { value: v }); } }}><div {...html(p)}>{p.children}</div></Pick.Provider>;
}
export function IonAccordion(p: P) {
  const g = useContext(Pick), open = g.value === p.value, [head, body] = p.children as [ReactNode, ReactNode];
  return <div><button type="button" aria-expanded={open} onClick={() => g.set(open ? undefined : p.value)}>{head}</button><div hidden={!open}>{body}</div></div>;
}
const overlay = (p: P) => (p.isOpen ? <div role="dialog" {...html(p)}>{p.children}</div> : null);
export const IonModal = overlay, IonPopover = overlay;
export const IonActionSheet = (p: P) => (p.isOpen ? <div role="dialog">{(p.buttons as { text: string; handler?: () => void }[]).map(b => <button key={b.text} onClick={() => { b.handler?.(); (p.onDidDismiss as () => void)(); }}>{b.text}</button>)}</div> : null);
