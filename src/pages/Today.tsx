import { ChevronLeft, ChevronRight, Repeat, Sparkles, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Todo, TodoList } from '../api/types';
import { AddRow, CheckButton, DeleteButton, SyncMark } from '../components/bits';
import { Card, Empty, Field, Modal, Progress, Segmented } from '../components/ui';
import { fmtDate, fmtDateLong, greeting } from '../lib/format';
import { Logic } from '../lib/logic';
import { createTodo, deleteTodo, logRoutine, setTodoDone, updateTodo } from '../store/actions';
import { useStore, useToday, useTz } from '../store/useStore';

function TodoModal({ todo, onClose }: { todo: Todo; onClose: () => void }) {
  const [f, setF] = useState({ title: todo.title, list: todo.list, date: todo.date, notes: todo.notes });
  const save = () => {
    const changes: Partial<Todo> = {};
    (Object.keys(f) as (keyof typeof f)[]).forEach((k) => { if (f[k] !== todo[k]) (changes as any)[k] = f[k]; });
    if (Object.keys(changes).length) updateTodo(todo.id, changes);
    onClose();
  };
  return (
    <Modal title="To-do" onClose={onClose} footer={<>
      <button className="btn-danger mr-auto" onClick={() => { deleteTodo(todo.id); onClose(); }}>Delete</button>
      <button className="btn-ghost" onClick={onClose}>Cancel</button>
      <button className="btn-primary" disabled={!f.title.trim()} onClick={save}>Save</button>
    </>}>
      <div className="space-y-3">
        <Field label="To-do"><input className="field" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="List"><Segmented value={f.list} onChange={(v) => setF({ ...f, list: v })} ariaLabel="List" options={[{ value: 'Personal', label: 'Personal' }, { value: 'Technical', label: 'Technical' }]} /></Field>
        <Field label="Day"><input type="date" className="field" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Notes"><textarea rows={3} className="field" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

function TodoCard({ list, date, today }: { list: TodoList; date: string; today: string }) {
  const todos = useStore((s) => s.tables.todos);
  const tz = useTz();
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<Todo | null>(null);
  const rows = useMemo(() => Logic.todosFor(todos, list, date, today, tz), [todos, list, date, today, tz]);
  const open = rows.filter((t) => !t.done).length;
  return (
    <Card title={`${list} to-dos`} action={<span className="text-xs text-muted">{open ? `${open} open` : rows.length ? 'All done' : ''}</span>}>
      {rows.length === 0 && <p className="text-sm text-muted mb-2">Nothing here{date === today ? ' yet' : ''}.</p>}
      <ul className="-mx-2 mb-2">
        {rows.map((t) => (
          <li key={t.id} className="flex items-start gap-3 px-2 py-2 rounded-lg hover:bg-sunken/70 cursor-pointer" onClick={() => setEditing(t)}>
            <span className="pt-0.5"><CheckButton done={t.done} label={t.done ? `Reopen ${t.title}` : `Finish ${t.title}`} onToggle={() => setTodoDone(t, !t.done)} /></span>
            <span className="min-w-0 flex-1">
              <span className={`block text-sm break-words ${t.done ? 'line-through text-muted' : ''}`}>{t.title}</span>
              <span className="flex flex-wrap gap-1.5">
                {!t.done && t.date && t.date < today && <span className="text-xs text-warning">From {fmtDate(t.date, today)}</span>}
                {t.notes && <span className="text-xs text-faint truncate max-w-[200px]">{t.notes}</span>}
                <SyncMark id={t.id} />
              </span>
            </span>
            <DeleteButton label={`Delete ${t.title}`} onClick={() => deleteTodo(t.id)} />
          </li>
        ))}
      </ul>
      {date >= today && <AddRow value={text} onChange={setText} placeholder={`Add a ${list.toLowerCase()} to-do`} onSubmit={() => { createTodo(text.trim(), list, date); setText(''); }} />}
      {editing && <TodoModal key={editing.id} todo={editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}

export default function TodayPage() {
  const tables = useStore((s) => s.tables);
  const name = useStore((s) => s.settings.ownerName);
  const today = useToday();
  const tz = useTz();
  const [date, setDate] = useState(today);
  const routine = useMemo(() => Logic.routineDay(tables, date), [tables, date]);
  const review = useMemo(() => Logic.reviewQueue(tables.spends).length, [tables.spends]);
  const affirmation = useMemo(() => Logic.dailyAffirmation(tables.affirmations, date), [tables.affirmations, date]);
  const isToday = date === today;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="h-page">{isToday ? `${greeting(tz)}${name ? `, ${name}` : ''}` : fmtDateLong(date)}</h1>
          <p className="text-sm text-muted mt-0.5">{isToday ? fmtDateLong(date) : Logic.diffDays(date, today) < 0 ? 'Looking back' : 'Looking ahead'}</p>
        </div>
        <div className="flex items-center gap-1">
          <button className="btn-ghost !min-h-0 !p-1.5" aria-label="Previous day" onClick={() => setDate(Logic.addDays(date, -1))}><ChevronLeft size={17} /></button>
          {!isToday && <button className="btn-outline !min-h-0 !py-1" onClick={() => setDate(today)}>Today</button>}
          <button className="btn-ghost !min-h-0 !p-1.5" aria-label="Next day" onClick={() => setDate(Logic.addDays(date, 1))}><ChevronRight size={17} /></button>
        </div>
      </div>

      {affirmation && (
        <Link to="/affirmations" className="block card p-4 border-accent/30 bg-accent-soft/40 hover:border-accent/60">
          <span className="flex items-start gap-2.5"><Sparkles size={16} className="text-accent mt-0.5 shrink-0" aria-hidden /><span className="text-[15px] leading-snug break-words">{affirmation.text}</span></span>
        </Link>
      )}

      {isToday && review > 0 && (
        <Link to="/money" className="card p-3 flex items-center gap-2 text-sm hover:border-faint/60"><Wallet size={16} className="text-accent" aria-hidden /><span className="flex-1">{review} {review === 1 ? 'spend' : 'spends'} to review</span><ChevronRight size={15} aria-hidden /></Link>
      )}

      <Card title={routine.plan ? `Routine · ${routine.plan.name}` : 'Routine'} action={routine.total ? <span className="text-xs text-muted tabular-nums">{routine.done} of {routine.total}</span> : undefined}>
        {!routine.plan ? (
          <Empty icon={<Repeat size={26} />} title="No routine for this day" action={<Link to="/routines" className="btn-primary">Set up a routine</Link>}>Create a plan with a start date, and its items appear here every day.</Empty>
        ) : routine.total === 0 ? <p className="text-sm text-muted">Nothing scheduled on this day.</p> : (
          <>
            <div className="mb-3"><Progress value={(routine.done / routine.total) * 100} label="Routine done" /></div>
            <ul className="space-y-0.5">
              {routine.items.map(({ item, done }) => (
                <li key={item.id}>
                  <button className="w-full flex items-center gap-3 py-1.5 text-left text-sm" aria-pressed={done} onClick={() => logRoutine(item, date, !done)}>
                    <span className={`flex h-5 w-5 items-center justify-center rounded-md border-[1.5px] shrink-0 ${done ? 'bg-accent border-accent text-accent-ink' : 'border-faint'}`}>{done && '✓'}</span>
                    <span className={`flex-1 ${done ? 'line-through text-muted' : ''}`}>{item.name}</span>
                    {item.time && <span className="text-xs text-faint tabular-nums">{item.time}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <TodoCard list="Personal" date={date} today={today} />
      <TodoCard list="Technical" date={date} today={today} />
    </div>
  );
}
