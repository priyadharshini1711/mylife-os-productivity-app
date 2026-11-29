import { Check, ChevronLeft, ChevronRight, CreditCard, HandCoins, RotateCcw, Settings2, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { EntryType, PayMethod, Spend } from '../api/types';
import { SyncMark } from '../components/bits';
import { BarList, ChartCard, ColumnChart } from '../components/charts';
import { accountsFor, AccountsEditor, EntryForm, METHODS, RefundWho, useRefundPeople } from '../components/MoneyEntry';
import { Card, Empty, Field, Modal, PageHeader, Progress, Segmented, Select } from '../components/ui';
import { fmtDate, fmtDateLong, fmtMoney, fmtMonth, spendCategories } from '../lib/format';
import { Logic } from '../lib/logic';
import { confirmSpend, deleteSpend, markRefundReceived, saveSettings, updateSpend } from '../store/actions';
import { useStore, useToday } from '../store/useStore';

const SERIES = { key: 'Spent', label: 'Spent', color: 'var(--s1)' };

function EntryModal({ spend, onClose }: { spend: Spend; onClose: () => void }) {
  const tables = useStore((s) => s.tables);
  const [f, setF] = useState({ type: (spend.type || 'Expense') as EntryType, amount: String(spend.amount), merchant: spend.merchant, date: spend.date, categoryId: spend.categoryId, method: spend.method as PayMethod | '', accountId: spend.accountId, notes: spend.notes, refundFrom: spend.refundFrom || '', refundStatus: spend.refundStatus || '' });
  const people = useRefundPeople();
  const set = (p: Partial<typeof f>) => setF((c) => ({ ...c, ...p }));
  const save = () => {
    const values = { ...f, amount: +f.amount, merchant: f.merchant.trim() };
    const changes: Partial<Spend> = {};
    (Object.keys(values) as (keyof typeof values)[]).forEach((k) => { if (values[k] !== (k === 'type' ? spend.type || 'Expense' : spend[k])) (changes as any)[k] = values[k]; });
    if (Object.keys(changes).length) updateSpend(spend, changes);
    onClose();
  };
  return (
    <Modal title={f.type === 'Income' ? 'Money in' : 'Money out'} onClose={onClose} footer={<>
      <button className="btn-danger mr-auto" onClick={() => { deleteSpend(spend.id); onClose(); }}>Delete</button>
      <button className="btn-ghost" onClick={onClose}>Cancel</button>
      <button className="btn-primary" disabled={!(+f.amount > 0) || !f.date} onClick={save}>Save</button>
    </>}>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2"><Segmented value={f.type} onChange={(v) => set({ type: v, categoryId: '' })} ariaLabel="Money out or in" options={[{ value: 'Expense', label: 'Spent' }, { value: 'Income', label: 'Came in' }]} /></div>
        <Field label="Amount (₹)"><input type="number" inputMode="decimal" min={0} step="0.01" className="field" value={f.amount} onChange={(e) => set({ amount: e.target.value })} /></Field>
        <Field label="Date"><input type="date" className="field" value={f.date} onChange={(e) => set({ date: e.target.value })} /></Field>
        <div className="col-span-2"><Field label={f.type === 'Income' ? 'From where' : 'What on'}><input className="field" value={f.merchant} onChange={(e) => set({ merchant: e.target.value })} /></Field></div>
        <div className="col-span-2"><Field label="Category"><Select value={f.categoryId} onChange={(v) => set({ categoryId: v })} options={[{ value: '', label: 'No category' }, ...spendCategories(tables, f.type === 'Income' ? 'Income' : 'Spend').map((c) => ({ value: c.id, label: c.name }))]} /></Field></div>
        <Field label="Paid by"><Select value={f.method} onChange={(v) => set({ method: v as PayMethod })} options={[{ value: '', label: 'Not set' }, ...METHODS.map((m) => ({ value: m, label: m }))]} /></Field>
        <Field label="Account"><Select value={f.accountId} onChange={(v) => set({ accountId: v })} options={[{ value: '', label: 'Not set' }, ...accountsFor(tables, f.method).map((a) => ({ value: a.id, label: a.name }))]} /></Field>
        <div className="col-span-2"><Field label="Notes"><input className="field" value={f.notes} onChange={(e) => set({ notes: e.target.value })} /></Field></div>
        {f.type === 'Expense' && (
          <div className="col-span-2 rounded-lg bg-sunken p-3 space-y-2">
            <span className="label !mb-0">Who pays you back?</span>
            <RefundWho value={f.refundFrom} onChange={(v) => set({ refundFrom: v, refundStatus: v.trim() ? (f.refundStatus || 'Pending') : '' })} people={people} />
            {f.refundFrom.trim() && <Segmented value={(f.refundStatus || 'Pending') as 'Pending' | 'Received'} onChange={(v) => set({ refundStatus: v })} ariaLabel="Refund status" options={[{ value: 'Pending', label: 'Still owed' }, { value: 'Received', label: 'Received' }]} />}
            {f.refundFrom && <button type="button" className="text-xs text-muted underline" onClick={() => set({ refundFrom: '', refundStatus: '' })}>Not refundable</button>}
          </div>
        )}
      </div>
      {spend.rawText && <p className="text-xs text-faint mt-3 break-words">Bank message: {spend.rawText}</p>}
    </Modal>
  );
}

function EntryRow({ s, showDate, onOpen }: { s: Spend; showDate?: boolean; onOpen: () => void }) {
  const tables = useStore((st) => st.tables);
  const today = useToday();
  const cat = tables.categories.find((c) => c.id === s.categoryId);
  const acc = tables.accounts.find((a) => a.id === s.accountId);
  const income = s.type === 'Income';
  const refund = s.refundFrom ? (s.refundStatus === 'Received' ? `${s.refundFrom} paid back` : `${s.refundFrom} owes`) : '';
  const bits = [showDate ? fmtDate(s.date, today) : '', refund, cat ? cat.name : 'No category', [s.method, acc && acc.name !== s.method ? acc.name : ''].filter(Boolean).join(' · '), s.status === 'Review' ? 'to review' : ''].filter(Boolean);
  return (
    <li>
      <button className="flex w-full items-center justify-between gap-3 py-2 text-left" onClick={onOpen}>
        <span className="min-w-0">
          <span className="block text-sm truncate">{s.merchant || s.notes || (income ? 'Money in' : 'Spend')}</span>
          <span className="block text-xs text-muted truncate">{bits.join(' · ')} <SyncMark id={s.id} /></span>
        </span>
        <span className={`text-sm font-medium tabular-nums shrink-0 ${income ? 'text-good' : s.categoryId === Logic.TRANSFERS ? 'text-faint line-through' : ''}`}>{income ? '+' : ''}{fmtMoney(+s.amount)}</span>
      </button>
    </li>
  );
}

function DayTab({ onOpen }: { onOpen: (s: Spend) => void }) {
  const spends = useStore((s) => s.tables.spends);
  const today = useToday();
  const [date, setDate] = useState(today);
  const day = useMemo(() => Logic.moneyDay(spends, date), [spends, date]);
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1">
        <button className="btn-ghost !min-h-0 !p-1.5" aria-label="Previous day" onClick={() => setDate(Logic.addDays(date, -1))}><ChevronLeft size={17} /></button>
        <span className="font-medium text-sm flex-1 sm:flex-none sm:w-56 text-center">{date === today ? 'Today' : fmtDateLong(date)}</span>
        <button className="btn-ghost !min-h-0 !p-1.5" aria-label="Next day" disabled={date >= today} onClick={() => setDate(Logic.addDays(date, 1))}><ChevronRight size={17} /></button>
      </div>
      <div className="card p-3"><EntryForm date={date} /></div>
      <Card title="This day" action={<span className="text-xs tabular-nums"><span className="font-semibold">{fmtMoney(day.spent)}</span> spent{day.income ? <span className="text-good"> · +{fmtMoney(day.income)}</span> : null}</span>}>
        {day.entries.length === 0 ? <Empty icon={<Wallet size={26} />} title="Nothing entered for this day">Add what you spent and what came in. Do it at night in one go.</Empty>
          : <ul className="divide-y divide-line -my-1">{day.entries.map((s) => <EntryRow key={s.id} s={s} onOpen={() => onOpen(s)} />)}</ul>}
      </Card>
    </div>
  );
}

function BudgetModal({ month, onClose }: { month: string; onClose: () => void }) {
  const tables = useStore((s) => s.tables);
  const settings = useStore((s) => s.settings);
  const current = Logic.budgetFor(settings, month);
  const [total, setTotal] = useState(current.total ? String(current.total) : '');
  const [limits, setLimits] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(current.categories).map(([k, v]) => [k, String(v)])));
  const save = () => {
    const categories: Record<string, number> = {};
    Object.entries(limits).forEach(([k, v]) => { if (+v > 0) categories[k] = +v; });
    saveSettings({ budgets: { ...(settings.budgets || {}), [month]: { total: Math.max(0, +total || 0), categories } } });
    onClose();
  };
  return (
    <Modal title={`Budget for ${fmtMonth(month)}`} onClose={onClose} footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={save}>Save</button></>}>
      <p className="text-xs text-muted mb-3">Later months keep this budget until you set a new one.</p>
      <Field label="Monthly budget (₹)"><input autoFocus type="number" min={0} inputMode="numeric" className="field" value={total} onChange={(e) => setTotal(e.target.value)} /></Field>
      <h3 className="label mt-4">How you want to split it (optional)</h3>
      <div className="space-y-2">
        {spendCategories(tables).filter((c) => c.id !== Logic.TRANSFERS).map((c) => (
          <label key={c.id} className="flex items-center gap-3 text-sm">
            <span className="flex-1 min-w-0 truncate">{c.name}</span>
            <input type="number" min={0} inputMode="numeric" className="field !w-28 !min-h-0 !py-1.5" aria-label={`${c.name} limit`} placeholder="No limit" value={limits[c.id] || ''} onChange={(e) => setLimits({ ...limits, [c.id]: e.target.value })} />
          </label>
        ))}
      </div>
      <p className="text-xs text-muted mt-3">Split so far: {fmtMoney(Object.values(limits).reduce((n, v) => n + (+v || 0), 0))}{+total ? ` of ${fmtMoney(+total)}` : ''}</p>
    </Modal>
  );
}

function ReviewCard({ onOpen }: { onOpen: (s: Spend) => void }) {
  const tables = useStore((s) => s.tables);
  const today = useToday();
  const queue = useMemo(() => Logic.reviewQueue(tables.spends), [tables.spends]);
  const cats = spendCategories(tables);
  if (!queue.length) return null;
  return (
    <Card title={`From bank messages: to review (${queue.length})`} action={<button className="btn-ghost !min-h-0 !py-1 !px-2 text-xs" onClick={() => queue.filter((s) => s.categoryId).forEach(confirmSpend)}><Check size={13} /> Confirm all</button>}>
      <ul className="space-y-4">
        {queue.slice(0, 10).map((s) => (
          <li key={s.id}>
            <button className="flex w-full justify-between gap-2 text-sm text-left" onClick={() => onOpen(s)}>
              <span className="min-w-0"><span className="block truncate font-medium">{s.merchant || 'Unknown'}</span><span className="block text-xs text-muted">{fmtDate(s.date, today)}</span></span>
              <span className="font-semibold tabular-nums shrink-0">{fmtMoney(+s.amount)}</span>
            </button>
            <div className="flex flex-wrap gap-1 mt-1.5">
              {cats.map((c) => (
                <button key={c.id} aria-pressed={s.categoryId === c.id} className={`chip ${s.categoryId === c.id ? '!bg-accent-soft !text-ink ring-1 ring-accent' : 'hover:bg-accent-soft/60'}`}
                  onClick={() => (s.categoryId === c.id ? confirmSpend(s) : updateSpend(s, { categoryId: c.id }))}>{c.name}</button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function MonthTab({ onOpen }: { onOpen: (s: Spend) => void }) {
  const tables = useStore((s) => s.tables);
  const settings = useStore((s) => s.settings);
  const today = useToday();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [budgetOpen, setBudgetOpen] = useState(false);
  const m = useMemo(() => Logic.buildMoney(tables, { today, settings, month }), [tables, today, settings, month]);
  const groups = useMemo(() => {
    const map = new Map<string, Spend[]>();
    tables.spends.filter((s) => !s.deletedAt && s.date.slice(0, 7) === month).sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? 1 : -1) : a.date < b.date ? 1 : -1))
      .forEach((s) => { if (!map.has(s.date)) map.set(s.date, []); map.get(s.date)!.push(s); });
    return Array.from(map.entries());
  }, [tables.spends, month]);
  const shift = (n: number) => setMonth(Logic.addMonths(`${month}-01`, n).slice(0, 7));
  const spentOnDay = (list: Spend[]) => list.filter((s) => s.type !== 'Income' && s.categoryId !== Logic.TRANSFERS).reduce((n, s) => n + (+s.amount || 0), 0);

  return (
    <div className="space-y-4">
      <ReviewCard onOpen={onOpen} />
      <div className="flex items-center gap-1">
        <button className="btn-ghost !min-h-0 !p-1.5" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft size={17} /></button>
        <span className="font-medium w-40 text-center">{fmtMonth(month)}</span>
        <button className="btn-ghost !min-h-0 !p-1.5" aria-label="Next month" disabled={month >= today.slice(0, 7)} onClick={() => shift(1)}><ChevronRight size={17} /></button>
      </div>

      <div className="card p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div><span className="text-2xl font-semibold tracking-tight tabular-nums">{fmtMoney(m.spent)}</span><span className="text-sm text-muted"> spent{m.budget ? ` of ${fmtMoney(m.budget)}` : ''}</span></div>
          <button className="btn-ghost !min-h-0 !py-1 !px-2 text-xs" onClick={() => setBudgetOpen(true)}><Settings2 size={13} /> {m.budget ? 'Budget' : 'Set a budget'}</button>
        </div>
        {m.budget > 0 && <div className="mt-2"><Progress value={(m.spent / m.budget) * 100} label="Budget used" /></div>}
        <dl className="grid grid-cols-3 gap-2 mt-3 text-center">
          <div><dd className="font-semibold tabular-nums text-good">{fmtMoney(m.income)}</dd><dt className="text-xs text-muted">Came in</dt></div>
          <div><dd className={`font-semibold tabular-nums ${m.net < 0 ? 'text-critical' : ''}`}>{m.net < 0 ? '−' : ''}{fmtMoney(Math.abs(m.net))}</dd><dt className="text-xs text-muted">Left over</dt></div>
          <div><dd className="font-semibold tabular-nums">{fmtMoney(m.dailyAverage)}</dd><dt className="text-xs text-muted">Average a day</dt></div>
        </dl>
        {m.refundable > 0 && <p className="text-xs text-muted mt-3 text-center">{fmtMoney(m.refundable)} of this is refundable, so your own spend is {fmtMoney(m.spent - m.refundable)}.</p>}
        {m.budget > 0 && month === today.slice(0, 7) && <p className="text-xs text-muted mt-3 text-center">{m.left < 0 ? `${fmtMoney(-m.left)} over budget` : `${fmtMoney(m.safePerDay)} a day keeps you within budget`}</p>}
      </div>

      {m.byCategory.length > 0 && (
        <Card title="By category">
          <ul className="space-y-2.5">
            {m.byCategory.map((c) => {
              const over = c.limit > 0 && c.amount > c.limit;
              const max = Math.max(c.limit, m.byCategory[0].amount, 1);
              return (
                <li key={c.categoryId}>
                  <div className="flex justify-between gap-2 text-xs mb-0.5">
                    <span className="truncate text-muted">{c.name}</span>
                    <span className={`tabular-nums shrink-0 ${over ? 'text-critical font-medium' : ''}`}>{fmtMoney(c.amount)}{c.limit ? <span className="text-faint"> / {fmtMoney(c.limit)}</span> : null}</span>
                  </div>
                  <div className="relative h-1.5 rounded-full bg-sunken overflow-hidden">
                    <div className={`h-full rounded-r-full ${over ? 'bg-critical' : ''}`} style={{ width: `${(c.amount / max) * 100}%`, background: over ? undefined : 'var(--s1)', minWidth: c.amount ? 3 : 0 }} />
                    {c.limit > 0 && <div className="absolute top-0 bottom-0 w-px bg-ink/50" style={{ left: `${(c.limit / max) * 100}%` }} aria-hidden />}
                  </div>
                </li>
              );
            })}
          </ul>
          {m.transfers > 0 && <p className="text-xs text-faint mt-3">{fmtMoney(m.transfers)} in transfers isn’t counted.</p>}
        </Card>
      )}
      {m.spent > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card title="By how you paid"><BarList format={fmtMoney} rows={m.byMethod.map((x) => ({ key: x.method, label: x.method, value: x.amount }))} /></Card>
          <Card title="By account"><BarList format={fmtMoney} color="var(--s3)" rows={m.byAccount.map((x) => ({ key: x.accountId, label: x.name, value: x.amount }))} /></Card>
        </div>
      )}
      {m.spent > 0 && <ChartCard title="Spent each day" series={[SERIES]} rows={m.days}><ColumnChart rows={m.days} series={[SERIES]} /></ChartCard>}

      <Card title="Every entry">
        {groups.length === 0 ? <Empty icon={<Wallet size={26} />} title="Nothing this month" /> : groups.map(([date, list]) => (
          <div key={date} className="mb-3 last:mb-0">
            <div className="flex justify-between text-xs font-medium text-muted border-b border-line pb-1"><span>{fmtDateLong(date)}</span><span className="tabular-nums">{fmtMoney(spentOnDay(list))}</span></div>
            <ul className="divide-y divide-line">{list.map((s) => <EntryRow key={s.id} s={s} onOpen={() => onOpen(s)} />)}</ul>
          </div>
        ))}
      </Card>
      {budgetOpen && <BudgetModal month={month} onClose={() => setBudgetOpen(false)} />}
    </div>
  );
}

function RefundsTab({ onOpen }: { onOpen: (s: Spend) => void }) {
  const spends = useStore((s) => s.tables.spends);
  const today = useToday();
  const onlineCall = useStore((s) => s.online_call);
  const toast = useStore((s) => s.toast);
  const r = useMemo(() => Logic.refunds(spends), [spends]);
  const received = useMemo(() => spends.filter((s) => !s.deletedAt && s.refundFrom && s.refundStatus === 'Received').sort((a, b) => (a.refundedAt < b.refundedAt ? 1 : -1)).slice(0, 15), [spends]);
  const byId = (id: string) => spends.find((s) => s.id === id)!;
  const allBack = async (ids: string[], name: string) => {
    try { await onlineCall('markRefundsReceived', { ids }); toast(`Marked everything from ${name} as received`, { tone: 'success' }); }
    catch (e) { toast((e as Error).message, { tone: 'error' }); }
  };
  return (
    <div className="space-y-4">
      <div className="card p-4 text-center">
        <div className="text-2xl font-semibold tabular-nums">{fmtMoney(r.total)}</div>
        <div className="text-xs text-muted">to get back</div>
      </div>
      {r.people.length === 0 && <Card><Empty icon={<HandCoins size={26} />} title="Nobody owes you anything">When you add an expense, tick “Someone will pay me back” to track it here.</Empty></Card>}
      {r.people.map((p) => (
        <Card key={p.name} title={`${p.name} · ${fmtMoney(p.total)}`} action={<button className="btn-ghost !min-h-0 !py-1 !px-2 text-xs" onClick={() => allBack(p.ids, p.name)}><Check size={13} /> All received</button>}>
          <ul className="divide-y divide-line -my-1">
            {p.ids.map(byId).map((s) => (
              <li key={s.id} className="flex items-center gap-2 py-2">
                <button className="flex-1 min-w-0 text-left" onClick={() => onOpen(s)}>
                  <span className="block text-sm truncate">{s.merchant || s.notes || 'Expense'}</span>
                  <span className="block text-xs text-muted">{fmtDate(s.date, today)} <SyncMark id={s.id} /></span>
                </button>
                <span className="text-sm font-medium tabular-nums shrink-0">{fmtMoney(+s.amount)}</span>
                <button className="btn-outline !min-h-0 !py-1 !px-2 text-xs shrink-0" onClick={() => markRefundReceived(s)}>Received</button>
              </li>
            ))}
          </ul>
        </Card>
      ))}
      {received.length > 0 && (
        <Card title="Paid back">
          <ul className="divide-y divide-line -my-1">
            {received.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 py-1.5 text-sm text-muted">
                <span className="min-w-0 truncate">{s.refundFrom} · {s.merchant || 'Expense'}</span>
                <span className="flex items-center gap-2 shrink-0"><span className="tabular-nums">{fmtMoney(+s.amount)}</span>
                  <button className="btn-ghost !min-h-0 !p-1" aria-label={`Mark ${s.merchant} as still owed`} title="Still owed" onClick={() => updateSpend(s, { refundStatus: 'Pending' })}><RotateCcw size={13} /></button></span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

export default function MoneyPage() {
  const review = useStore((s) => Logic.reviewQueue(s.tables.spends).length);
  const owed = useStore((s) => Logic.refunds(s.tables.spends).total);
  const [tab, setTab] = useState<'day' | 'month' | 'refunds'>('day');
  const [editing, setEditing] = useState<Spend | null>(null);
  const [accountsOpen, setAccountsOpen] = useState(false);
  return (
    <div className="space-y-4">
      <PageHeader title="Money" actions={<button className="btn-outline" onClick={() => setAccountsOpen(true)}><CreditCard size={15} /> Accounts</button>} />
      <Segmented value={tab} onChange={setTab} ariaLabel="View" options={[{ value: 'day', label: 'Day' }, { value: 'month', label: review ? `Month · ${review}` : 'Month' }, { value: 'refunds', label: owed ? `Refunds · ${fmtMoney(owed)}` : 'Refunds' }]} />
      {tab === 'day' ? <DayTab onOpen={setEditing} /> : tab === 'month' ? <MonthTab onOpen={setEditing} /> : <RefundsTab onOpen={setEditing} />}
      {editing && <EntryModal key={editing.id} spend={editing} onClose={() => setEditing(null)} />}
      {accountsOpen && <Modal title="Accounts and cards" onClose={() => setAccountsOpen(false)}><AccountsEditor /></Modal>}
    </div>
  );
}
