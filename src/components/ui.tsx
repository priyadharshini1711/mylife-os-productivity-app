import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const panel = ref.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      if (e.key === 'Tab' && panel) {
        const items = panel.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled])');
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    if (panel && !panel.contains(document.activeElement)) panel.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      if (prev && prev.focus) prev.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 fade-in" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId}
        className={`sheet-in w-full ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'} max-h-[92dvh] flex flex-col bg-surface rounded-t-2xl sm:rounded-2xl shadow-pop outline-none`}>
        <div className="flex items-center justify-between gap-3 px-4 pt-3 pb-2 sm:pt-4">
          <h2 id={titleId} className="font-semibold tracking-tight truncate">{title}</h2>
          <button type="button" className="btn-ghost !min-h-0 !p-1.5 -mr-1" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="px-4 pb-4 overflow-y-auto flex-1">{children}</div>
        {footer && <div className="px-4 py-3 border-t border-line flex flex-wrap justify-end gap-2 safe-bottom">{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="block text-xs text-faint mt-1">{hint}</span>}
    </label>
  );
}

export function Select<T extends string>({ value, onChange, options, ariaLabel, className = '' }: {
  value: T; onChange: (v: T) => void; options: (T | { value: T; label: string })[]; ariaLabel?: string; className?: string;
}) {
  return (
    <select aria-label={ariaLabel} className={`field ${className}`} value={value} onChange={(e) => onChange(e.target.value as T)}>
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.value;
        const l = typeof o === 'string' ? o : o.label;
        return <option key={v} value={v}>{l}</option>;
      })}
    </select>
  );
}

export function Segmented<T extends string>({ value, onChange, options, ariaLabel }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; ariaLabel?: string }) {
  return (
    <div className="segmented scrollbar-none" role="group" aria-label={ariaLabel}>
      {options.map((o) => <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>{o.label}</button>)}
    </div>
  );
}

export function Empty({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center text-center py-10 px-4">
      {icon && <div className="text-faint mb-3" aria-hidden>{icon}</div>}
      <p className="font-medium">{title}</p>
      {children && <p className="text-sm text-muted mt-1 max-w-sm">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Progress({ value, label }: { value: number; label?: string }) {
  const v = Math.max(0, Math.min(100, value || 0));
  return (
    <div className="h-1.5 w-full rounded-full bg-sunken overflow-hidden" role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label || 'Progress'}>
      <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${v}%` }} />
    </div>
  );
}

export function DomainDot({ domain }: { domain: string }) {
  return <span title={domain} aria-label={domain} className={`inline-block h-2 w-2 rounded-full shrink-0 ${domain === 'Professional' ? 'bg-professional' : 'bg-personal'}`} />;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
      <div className="min-w-0">
        <h1 className="h-page">{title}</h1>
        {subtitle && <p className="text-sm text-muted mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, action, children, className = '' }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card p-4 ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="h-card">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function ListEditor({ initial = [], placeholder, onChange }: { initial?: string[]; placeholder: string; onChange: (items: string[]) => void }) {
  const [items, setItems] = useState<string[]>(initial.length ? initial : ['']);
  const update = (next: string[]) => { setItems(next); onChange(next.map((s) => s.trim()).filter(Boolean)); };
  return (
    <div className="space-y-2">
      {items.map((v, i) => (
        <input key={i} className="field" placeholder={placeholder} value={v} aria-label={`${placeholder} ${i + 1}`}
          onChange={(e) => {
            const next = items.slice(); next[i] = e.target.value;
            if (i === items.length - 1 && e.target.value) next.push('');
            update(next);
          }} />
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode }) {
  return (
    <label className="flex items-center gap-2 text-sm cursor-pointer min-h-[32px]">
      <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--accent))]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}
