import { ExternalLink, ShoppingCart } from 'lucide-react';
import { useState } from 'react';
import type { BuyItem, Horizon, Priority } from '../api/types';
import { AddRow, SyncMark } from '../components/bits';
import { Card, Empty, Field, Modal, PageHeader, Segmented, Select } from '../components/ui';
import { fmtDate, fmtMoney, spendCategories } from '../lib/format';
import { createBuyItem, deleteBuyItem, updateBuyItem } from '../store/actions';
import { useStore, useToday } from '../store/useStore';

const RANK: Record<string, number> = { High: 0, Medium: 1, Low: 2 };

function ItemModal({ item, onClose }: { item: BuyItem; onClose: () => void }) {
  const [f, setF] = useState({ name: item.name, horizon: (item.horizon || 'Short') as Horizon, price: item.price === '' ? '' : String(item.price), priority: item.priority, link: item.link, notes: item.notes });
  const save = () => {
    updateBuyItem(item.id, { name: f.name.trim(), horizon: f.horizon, price: f.price === '' ? '' : +f.price, priority: f.priority, link: f.link.trim(), notes: f.notes });
    onClose();
  };
  return (
    <Modal title="Item" onClose={onClose} footer={<>
      <button className="btn-danger mr-auto" onClick={() => { deleteBuyItem(item.id); onClose(); }}>Delete</button>
      <button className="btn-ghost" onClick={onClose}>Cancel</button>
      <button className="btn-primary" disabled={!f.name.trim()} onClick={save}>Save</button>
    </>}>
      <div className="space-y-3">
        <Field label="Item"><input className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="When"><Segmented value={f.horizon} onChange={(v) => setF({ ...f, horizon: v })} ariaLabel="Term" options={[{ value: 'Short', label: 'Short-term' }, { value: 'Long', label: 'Long-term' }]} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Price (₹)"><input type="number" min={0} inputMode="decimal" className="field" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></Field>
          <Field label="Priority"><Select<Priority> value={f.priority} onChange={(v) => setF({ ...f, priority: v })} options={['High', 'Medium', 'Low']} /></Field>
        </div>
        <Field label="Link"><input type="url" className="field" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} placeholder="https://" /></Field>
        <Field label="Notes"><textarea rows={2} className="field" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

function BoughtModal({ item, onClose }: { item: BuyItem; onClose: () => void }) {
  const tables = useStore((s) => s.tables);
  const onlineCall = useStore((s) => s.online_call);
  const toast = useStore((s) => s.toast);
  const [amount, setAmount] = useState(item.price === '' ? '' : String(item.price));
  const [category, setCategory] = useState('cat_spend_shopping');
  const [busy, setBusy] = useState(false);
  const finish = async (recordSpend: boolean) => {
    setBusy(true);
    try {
      await onlineCall('markBought', { id: item.id, recordSpend, amount: +amount, categoryId: category });
      toast(recordSpend ? 'Bought, and added to Money' : 'Marked as bought', { tone: 'success' });
      onClose();
    } catch (e) { toast((e as Error).message, { tone: 'error' }); }
    finally { setBusy(false); }
  };
  return (
    <Modal title={`Bought “${item.name}”`} onClose={onClose} footer={<>
      <button className="btn-ghost" disabled={busy} onClick={() => finish(false)}>Just mark bought</button>
      <button className="btn-primary" disabled={busy || !(+amount > 0)} onClick={() => finish(true)}>Add to Money</button>
    </>}>
      <p className="text-sm text-muted mb-3">Record what it cost as a spend?</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount (₹)"><input type="number" min={0} inputMode="decimal" className="field" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="Category"><Select value={category} onChange={setCategory} options={spendCategories(tables).map((c) => ({ value: c.id, label: c.name }))} /></Field>
      </div>
    </Modal>
  );
}

export default function BuyListPage() {
  const items = useStore((s) => s.tables.buyList);
  const today = useToday();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [editing, setEditing] = useState<BuyItem | null>(null);
  const [buying, setBuying] = useState<BuyItem | null>(null);
  const [tab, setTab] = useState<Horizon>('Short');
  const live = items.filter((i) => !i.deletedAt && (i.horizon || 'Short') === tab);
  const toBuy = live.filter((i) => i.status === 'To buy').sort((a, b) => RANK[a.priority] - RANK[b.priority] || (a.createdAt < b.createdAt ? -1 : 1));
  const bought = live.filter((i) => i.status === 'Bought').sort((a, b) => (a.boughtAt < b.boughtAt ? 1 : -1)).slice(0, 15);
  const total = toBuy.reduce((n, i) => n + (+i.price || 0), 0);

  return (
    <div className="space-y-4">
      <PageHeader title="Buy List" subtitle={toBuy.length ? `${toBuy.length} to buy${total ? ` · about ${fmtMoney(total)}` : ''}` : undefined} />
      <Segmented value={tab} onChange={setTab} ariaLabel="Term" options={[{ value: 'Short', label: 'Short-term' }, { value: 'Long', label: 'Long-term' }]} />
      <div className="card p-3">
        <AddRow value={name} onChange={setName} placeholder={tab === 'Short' ? 'Something to buy soon' : 'Something to save up for'} onSubmit={() => { createBuyItem(name.trim(), price === '' ? '' : +price, 'Medium', tab); setName(''); setPrice(''); }}>
          <input type="number" min={0} inputMode="decimal" className="field !w-24" placeholder="₹" aria-label="Price" value={price} onChange={(e) => setPrice(e.target.value)} />
        </AddRow>
      </div>
      {toBuy.length === 0 && <Card><Empty icon={<ShoppingCart size={26} />} title={tab === 'Short' ? 'Nothing to buy soon' : 'No long-term buys yet'} /></Card>}
      {toBuy.length > 0 && (
        <div className="card p-2">
          {toBuy.map((i) => (
            <div key={i.id} className="flex items-center gap-3 px-2 py-2.5 rounded-lg hover:bg-sunken/70 cursor-pointer" onClick={() => setEditing(i)}>
              <span className="min-w-0 flex-1">
                <span className="block text-sm break-words">{i.name}</span>
                <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                  <span className={i.priority === 'High' ? 'text-serious font-medium' : ''}>{i.priority}</span>
                  {i.price !== '' && <span className="tabular-nums">{fmtMoney(+i.price)}</span>}
                  {/^https?:\/\//i.test(i.link) && <a href={i.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 underline" onClick={(e) => e.stopPropagation()}><ExternalLink size={11} aria-hidden /> Link</a>}
                  <SyncMark id={i.id} />
                </span>
              </span>
              <button className="btn-outline !min-h-0 !py-1.5 shrink-0" onClick={(e) => { e.stopPropagation(); setBuying(i); }}>Bought</button>
            </div>
          ))}
        </div>
      )}
      {bought.length > 0 && (
        <Card title="Recently bought">
          <ul className="divide-y divide-line">
            {bought.map((i) => <li key={i.id} className="flex justify-between gap-3 py-1.5 text-sm text-muted"><span className="min-w-0 truncate">{i.name}</span><span className="shrink-0 text-xs">{fmtDate(i.boughtAt.slice(0, 10), today)}</span></li>)}
          </ul>
        </Card>
      )}
      {editing && <ItemModal key={editing.id} item={editing} onClose={() => setEditing(null)} />}
      {buying && <BoughtModal key={buying.id} item={buying} onClose={() => setBuying(null)} />}
    </div>
  );
}
