import {
  AlertTriangle, Check, CloudOff, FolderKanban, HeartPulse, Sparkles, LoaderCircle, Menu, Plus, Repeat, Settings as SettingsIcon, ShoppingCart, Sun, Target, Wallet, type LucideIcon
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { QuickAddSheet } from './QuickAdd';
import { Modal } from './ui';

interface Item { to: string; label: string; icon: LucideIcon }
const NAV: Item[] = [
  { to: '/', label: 'Today', icon: Sun },
  { to: '/routines', label: 'Routines', icon: Repeat },
  { to: '/goals', label: 'Goals', icon: Target },
  { to: '/money', label: 'Money', icon: Wallet },
  { to: '/buy', label: 'Buy List', icon: ShoppingCart },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/health', label: 'Health', icon: HeartPulse },
  { to: '/affirmations', label: 'Affirmations', icon: Sparkles },
  { to: '/settings', label: 'Settings', icon: SettingsIcon }
];
const BOTTOM = ['/', '/money', '/health'];

function SyncStatus() {
  const queue = useStore((s) => s.queue);
  const online = useStore((s) => s.online);
  const syncing = useStore((s) => s.syncing);
  const refreshing = useStore((s) => s.refreshing);
  const retryOp = useStore((s) => s.retryOp);
  const discardOp = useStore((s) => s.discardOp);
  const [open, setOpen] = useState(false);
  const failed = queue.filter((q) => q.state === 'failed');
  const pending = queue.length - failed.length;
  let icon = <Check size={14} className="text-good" />;
  let text = 'Saved';
  if (failed.length) { icon = <AlertTriangle size={14} className="text-critical" />; text = `${failed.length} not saved`; }
  else if (!online) { icon = <CloudOff size={14} className="text-warning" />; text = pending ? `Offline · ${pending} waiting` : 'Offline'; }
  else if (pending || syncing) { icon = <LoaderCircle size={14} className="animate-spin" />; text = pending ? `Syncing ${pending}` : 'Syncing'; }
  else if (refreshing) { icon = <LoaderCircle size={14} className="animate-spin text-faint" />; text = 'Updating'; }
  return (
    <>
      <button type="button" className="btn-ghost !min-h-0 !px-2 !py-1 text-xs" onClick={() => setOpen(true)} aria-live="polite" aria-label={`Sync status: ${text}`}>{icon}<span>{text}</span></button>
      {open && (
        <Modal title="Sync status" onClose={() => setOpen(false)}>
          <p className="text-sm text-muted mb-3">{queue.length ? 'These changes are on this device. They count as saved only after Google Sheets confirms them.' : 'Everything on this device has been confirmed by Google Sheets.'}</p>
          <ul className="space-y-2">
            {queue.map((q) => (
              <li key={q.requestId} className="rounded-lg border border-line p-2.5 text-sm">
                <div className="flex items-center gap-2">
                  {q.state === 'failed' ? <AlertTriangle size={14} className="text-critical shrink-0" /> : <CloudOff size={14} className="text-faint shrink-0" />}
                  <span className="min-w-0 break-words">{q.label}</span>
                </div>
                {q.error && <p className="text-xs text-muted mt-1">{q.error.message}</p>}
                {q.state === 'failed' && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {q.error && q.error.code === 'CONFLICT'
                      ? <><button className="btn-outline" onClick={() => retryOp(q.requestId, { force: true })}>Keep my change</button><button className="btn-ghost" onClick={() => discardOp(q.requestId)}>Use the other version</button></>
                      : <><button className="btn-outline" onClick={() => retryOp(q.requestId)}>Retry</button><button className="btn-ghost" onClick={() => discardOp(q.requestId)}>Discard</button></>}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </>
  );
}

function SideLink({ item, onClick }: { item: Item; onClick?: () => void }) {
  return (
    <NavLink to={item.to} end={item.to === '/'} onClick={onClick}
      className={({ isActive }) => `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors ${isActive ? 'bg-sunken text-ink font-medium' : 'text-muted hover:bg-sunken/70 hover:text-ink'}`}>
      <item.icon size={17} aria-hidden /><span className="flex-1 truncate">{item.label}</span>
    </NavLink>
  );
}
function BottomLink({ item }: { item: Item }) {
  return (
    <NavLink to={item.to} end={item.to === '/'} className={({ isActive }) => `flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] min-h-[52px] ${isActive ? 'text-accent font-medium' : 'text-muted'}`}>
      <item.icon size={20} aria-hidden /><span>{item.label}</span>
    </NavLink>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismissToast);
  const openCapture = useStore((s) => s.openCapture);
  const captureOpen = useStore((s) => s.captureOpen);
  const loadError = useStore((s) => s.loadError);
  const online = useStore((s) => s.online);
  const [moreOpen, setMoreOpen] = useState(false);
  const location = useLocation();
  const bottom = BOTTOM.map((p) => NAV.find((n) => n.to === p)!);

  useEffect(() => { window.scrollTo(0, 0); }, [location.pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
      if (e.key === 'n') { e.preventDefault(); openCapture(true); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [openCapture]);

  return (
    <div className="min-h-full lg:pl-56">
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-56 flex-col border-r border-line bg-surface">
        <Link to="/" className="flex items-center gap-2.5 px-4 h-14 font-semibold tracking-tight"><img src="./icons/icon.svg" alt="" className="h-6 w-6" /> MyLife OS</Link>
        <nav className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5" aria-label="Main">{NAV.map((i) => <SideLink key={i.to} item={i} />)}</nav>
        <div className="p-3 border-t border-line"><button type="button" className="btn-primary w-full" onClick={() => openCapture(true)}><Plus size={16} /> Add</button></div>
      </aside>

      <header className="sticky top-0 z-20 bg-bg/90 backdrop-blur border-b border-line safe-top">
        <div className="flex items-center justify-between gap-2 px-4 lg:px-6 h-12">
          <Link to="/" className="lg:hidden flex items-center gap-2 font-semibold tracking-tight text-sm"><img src="./icons/icon.svg" alt="" className="h-6 w-6" /> MyLife</Link>
          <span className="hidden lg:block" />
          <SyncStatus />
        </div>
      </header>

      {!online && <div className="px-4 lg:px-6 py-1.5 bg-sunken text-xs text-muted" role="status">You are offline. Changes are kept on this device and sync when you reconnect.</div>}
      {online && loadError && <div className="px-4 lg:px-6 py-1.5 bg-sunken text-xs text-muted" role="status">Could not refresh: {loadError} Showing your last synced data.</div>}

      <main className="mx-auto max-w-3xl px-4 lg:px-6 pt-5 pb-28 lg:pb-12">{children}</main>

      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur border-t border-line safe-bottom" aria-label="Main">
        <div className="flex items-center">
          <BottomLink item={bottom[0]} />
          <BottomLink item={bottom[1]} />
          <div className="flex-1 flex justify-center">
            <button type="button" className="-mt-5 h-[52px] w-[52px] flex items-center justify-center rounded-full bg-accent text-accent-ink shadow-pop active:scale-95 transition-transform" aria-label="Add" onClick={() => openCapture(true)}><Plus size={26} /></button>
          </div>
          <BottomLink item={bottom[2]} />
          <button type="button" className="flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] min-h-[52px] text-muted" onClick={() => setMoreOpen(true)}><Menu size={20} aria-hidden /><span>More</span></button>
        </div>
      </nav>

      {moreOpen && (
        <Modal title="Go to" onClose={() => setMoreOpen(false)}>
          <nav className="grid grid-cols-2 gap-1" aria-label="All sections">{NAV.filter((n) => !BOTTOM.includes(n.to)).map((i) => <SideLink key={i.to} item={i} onClick={() => setMoreOpen(false)} />)}</nav>
        </Modal>
      )}
      {captureOpen && <QuickAddSheet />}

      <div className="fixed z-[60] bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 w-[min(92vw,420px)] space-y-2 pointer-events-none" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="sheet-in pointer-events-auto flex items-center justify-between gap-3 rounded-lg bg-ink text-bg px-3.5 py-2.5 text-sm shadow-pop">
            <span className="min-w-0 break-words">{t.message}</span>
            {t.action ? <button className="font-semibold underline shrink-0" onClick={() => { t.action!.run(); dismiss(t.id); }}>{t.action.label}</button>
              : t.tone === 'error' ? <button className="shrink-0 underline" onClick={() => dismiss(t.id)}>Dismiss</button> : null}
          </div>
        ))}
      </div>
    </div>
  );
}
