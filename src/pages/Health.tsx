import { ChevronLeft, ChevronRight, Settings2, UtensilsCrossed } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Meal, Settings } from '../api/types';
import { DeleteButton, SyncMark } from '../components/bits';
import { ChartCard, LineChart } from '../components/charts';
import { Card, Empty, Field, Modal, PageHeader, Progress, Select } from '../components/ui';
import { fmtDate, fmtDateLong } from '../lib/format';
import { Logic } from '../lib/logic';
import { createFood, deleteFood, deleteWeight, logWeight, saveSettings } from '../store/actions';
import { useStore, useToday } from '../store/useStore';

const MEALS: Meal[] = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
const SERIES = { key: 'Weight', label: 'Weight (kg)', color: 'var(--s1)' };
function mealNow(): Meal { const h = new Date().getHours(); return h < 11 ? 'Breakfast' : h < 16 ? 'Lunch' : h < 18 ? 'Snack' : 'Dinner'; }

function GoalModal({ onClose }: { onClose: () => void }) {
  const health = useStore((s) => s.settings.health);
  const [f, setF] = useState({ startWeight: String(health.startWeight || ''), goalWeight: String(health.goalWeight || ''), goalDate: health.goalDate || '', calorieTarget: String(health.calorieTarget || ''), proteinTarget: String(health.proteinTarget || '') });
  const save = () => {
    const next: Settings['health'] = { startWeight: f.startWeight === '' ? '' : +f.startWeight, goalWeight: f.goalWeight === '' ? '' : +f.goalWeight, goalDate: f.goalDate, calorieTarget: +f.calorieTarget || 0, proteinTarget: +f.proteinTarget || 0 };
    saveSettings({ health: next });
    onClose();
  };
  const num = (k: keyof typeof f, label: string) => <Field label={label}><input type="number" min={0} step="0.1" inputMode="decimal" className="field" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>;
  return (
    <Modal title="Health goals" onClose={onClose} footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={save}>Save</button></>}>
      <div className="grid grid-cols-2 gap-3">
        {num('startWeight', 'Starting weight (kg)')}
        {num('goalWeight', 'Goal weight (kg)')}
        <div className="col-span-2"><Field label="Reach it by"><input type="date" className="field" value={f.goalDate} onChange={(e) => setF({ ...f, goalDate: e.target.value })} /></Field></div>
        {num('calorieTarget', 'Calories a day')}
        {num('proteinTarget', 'Protein a day (g)')}
      </div>
    </Modal>
  );
}

export default function HealthPage() {
  const tables = useStore((s) => s.tables);
  const settings = useStore((s) => s.settings);
  const today = useToday();
  const [date, setDate] = useState(today);
  const [goalOpen, setGoalOpen] = useState(false);
  const [weight, setWeight] = useState('');
  const [food, setFood] = useState({ item: '', meal: mealNow(), calories: '', protein: '' });
  const h = useMemo(() => Logic.buildHealth(tables, { today, settings, date }), [tables, today, settings, date]);
  const foods = useMemo(() => tables.foodLog.filter((f) => !f.deletedAt), [tables.foodLog]);
  const day = foods.filter((f) => f.date === date);
  // Foods logged before fill in their calories and protein.
  const known = useMemo(() => {
    const map = new Map<string, { calories: number | ''; protein: number | '' }>();
    foods.forEach((f) => map.set(f.item.toLowerCase(), { calories: f.calories, protein: f.protein }));
    return { map, names: Array.from(new Set(foods.map((f) => f.item))) };
  }, [foods]);
  const weights = tables.weightLog.filter((w) => !w.deletedAt).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5);

  const addFood = (e: React.FormEvent) => {
    e.preventDefault();
    if (!food.item.trim()) return;
    createFood({ item: food.item.trim(), meal: food.meal, calories: food.calories === '' ? '' : +food.calories, protein: food.protein === '' ? '' : +food.protein, date });
    setFood({ ...food, item: '', calories: '', protein: '' });
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Health" actions={<button className="btn-outline" onClick={() => setGoalOpen(true)}><Settings2 size={15} /> Goals</button>} />

      <div className="card p-4">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div><div className="text-xl font-semibold tabular-nums">{h.latest ?? '–'}</div><div className="text-xs text-muted">Now (kg)</div></div>
          <div><div className="text-xl font-semibold tabular-nums">{h.goal ?? '–'}</div><div className="text-xs text-muted">Goal (kg)</div></div>
          <div><div className="text-xl font-semibold tabular-nums">{h.toGo === null ? '–' : h.toGo <= 0 ? 'Reached' : h.toGo}</div><div className="text-xs text-muted">{h.toGo !== null && h.toGo > 0 ? 'To go (kg)' : 'Status'}</div></div>
        </div>
        {h.progress !== null && <div className="mt-3"><div className="flex justify-between text-xs text-muted mb-1"><span>From {h.start} kg</span><span>{h.progress}%</span></div><Progress value={h.progress} label="Progress to goal weight" /></div>}
        {!h.goal && <button className="text-xs text-muted underline mt-3" onClick={() => setGoalOpen(true)}>Set a goal weight and daily targets</button>}
        <form className="flex gap-2 mt-3" onSubmit={(e) => { e.preventDefault(); if (+weight > 0) { logWeight(+weight); setWeight(''); } }}>
          <input type="number" min={20} max={400} step="0.1" inputMode="decimal" className="field flex-1" placeholder="Today’s weight (kg)" aria-label="Today's weight in kg" value={weight} onChange={(e) => setWeight(e.target.value)} />
          <button className="btn-primary" disabled={!(+weight > 0)}>Log</button>
        </form>
      </div>

      {h.series.length > 1 && <ChartCard title="Weight trend" series={[SERIES]} rows={h.series}><LineChart rows={h.series} series={[SERIES]} /></ChartCard>}
      {weights.length > 0 && (
        <Card title="Recent weigh-ins">
          <ul className="divide-y divide-line">
            {weights.map((w) => <li key={w.id} className="flex items-center justify-between gap-2 py-1.5 text-sm"><span>{fmtDate(w.date, today)}</span><span className="flex items-center gap-2"><span className="tabular-nums">{w.weight} kg</span><SyncMark id={w.id} /><DeleteButton label={`Delete weigh-in on ${w.date}`} onClick={() => deleteWeight(w.id)} /></span></li>)}
          </ul>
        </Card>
      )}

      <div className="flex items-center gap-1 pt-2">
        <button className="btn-ghost !min-h-0 !p-1.5" aria-label="Previous day" onClick={() => setDate(Logic.addDays(date, -1))}><ChevronLeft size={17} /></button>
        <span className="font-medium text-sm flex-1 sm:flex-none sm:w-56 text-center">Food · {date === today ? 'Today' : fmtDateLong(date)}</span>
        <button className="btn-ghost !min-h-0 !p-1.5" aria-label="Next day" disabled={date >= today} onClick={() => setDate(Logic.addDays(date, 1))}><ChevronRight size={17} /></button>
      </div>

      <div className="card p-4 grid grid-cols-2 gap-4">
        {[['Calories', h.calories, h.calorieTarget, 'kcal'], ['Protein', h.protein, h.proteinTarget, 'g']].map(([label, value, target, unit]) => (
          <div key={label as string}>
            <div className="text-xs text-muted">{label}</div>
            <div className="text-lg font-semibold tabular-nums">{value as number}<span className="text-xs text-muted font-normal"> {target ? `of ${target}` : ''} {unit}</span></div>
            {(target as number) > 0 && <div className="mt-1"><Progress value={((value as number) / (target as number)) * 100} label={`${label} against target`} /></div>}
          </div>
        ))}
      </div>

      <form className="card p-3 space-y-2" onSubmit={addFood}>
        <input className="field" list="foods" placeholder="What did you eat?" aria-label="What did you eat?" value={food.item}
          onChange={(e) => {
            const k = known.map.get(e.target.value.toLowerCase());
            setFood({ ...food, item: e.target.value, ...(k ? { calories: String(k.calories), protein: String(k.protein) } : {}) });
          }} />
        <datalist id="foods">{known.names.map((n) => <option key={n} value={n} />)}</datalist>
        <div className="grid grid-cols-3 gap-2">
          <Select<Meal> ariaLabel="Meal" value={food.meal} options={MEALS} onChange={(v) => setFood({ ...food, meal: v })} />
          <input type="number" min={0} inputMode="numeric" className="field" placeholder="kcal" aria-label="Calories" value={food.calories} onChange={(e) => setFood({ ...food, calories: e.target.value })} />
          <input type="number" min={0} inputMode="numeric" className="field" placeholder="Protein g" aria-label="Protein in grams" value={food.protein} onChange={(e) => setFood({ ...food, protein: e.target.value })} />
        </div>
        <button className="btn-primary w-full" disabled={!food.item.trim()}>Add food</button>
      </form>

      {day.length === 0 && <Card><Empty icon={<UtensilsCrossed size={26} />} title="Nothing logged for this day" /></Card>}
      {MEALS.map((meal) => {
        const rows = day.filter((f) => f.meal === meal);
        if (!rows.length) return null;
        const kcal = rows.reduce((n, f) => n + (+f.calories || 0), 0);
        return (
          <Card key={meal} title={meal} action={kcal ? <span className="text-xs text-muted tabular-nums">{kcal} kcal</span> : undefined}>
            <ul className="divide-y divide-line -my-1">
              {rows.map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-3 py-1.5 text-sm">
                  <span className="min-w-0 break-words">{f.item} <SyncMark id={f.id} /></span>
                  <span className="flex items-center gap-2 shrink-0 text-xs text-muted tabular-nums">
                    {f.calories !== '' && <span>{f.calories} kcal</span>}{f.protein !== '' && <span>{f.protein} g</span>}
                    <DeleteButton label={`Delete ${f.item}`} onClick={() => deleteFood(f.id)} />
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
      {goalOpen && <GoalModal onClose={() => setGoalOpen(false)} />}
    </div>
  );
}
