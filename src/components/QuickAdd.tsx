import { useState } from 'react';
import type { Meal, TodoList } from '../api/types';
import { createFood, createTodo } from '../store/actions';
import { useStore } from '../store/useStore';
import { EntryForm } from './MoneyEntry';
import { Modal, Segmented } from './ui';

type Kind = 'todo' | 'money' | 'food';

function mealNow(): Meal {
  const h = new Date().getHours();
  return h < 11 ? 'Breakfast' : h < 16 ? 'Lunch' : h < 18 ? 'Snack' : 'Dinner';
}

export function QuickAddSheet() {
  const close = useStore((s) => s.openCapture);
  const toast = useStore((s) => s.toast);
  const [kind, setKind] = useState<Kind>('todo');
  const [title, setTitle] = useState('');
  const [list, setList] = useState<TodoList>('Personal');
  const [calories, setCalories] = useState('');

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (kind === 'todo') createTodo(title.trim(), list);
    if (kind === 'food') createFood({ item: title.trim(), meal: mealNow(), calories: calories === '' ? '' : +calories, protein: '' });
    toast('Added', { tone: 'success' });
    setTitle(''); setCalories('');
  };

  return (
    <Modal title="Add" onClose={() => close(false)}>
      <div className="mb-3"><Segmented value={kind} onChange={setKind} ariaLabel="What to add" options={[{ value: 'todo', label: 'To-do' }, { value: 'money', label: 'Money' }, { value: 'food', label: 'Food' }]} /></div>
      {kind === 'money' ? <EntryForm autoFocus onSaved={() => toast('Added', { tone: 'success' })} /> : (
        <form className="space-y-3" onSubmit={save}>
          {kind === 'todo' && <>
            <input autoFocus className="field" placeholder="What needs doing?" aria-label="To-do" value={title} onChange={(e) => setTitle(e.target.value)} />
            <Segmented value={list} onChange={setList} ariaLabel="List" options={[{ value: 'Personal', label: 'Personal' }, { value: 'Technical', label: 'Technical' }]} />
          </>}
          {kind === 'food' && <>
            <input autoFocus className="field" placeholder="What did you eat?" aria-label="Food" value={title} onChange={(e) => setTitle(e.target.value)} />
            <input type="number" inputMode="numeric" min={0} className="field" placeholder="Calories (optional)" aria-label="Calories" value={calories} onChange={(e) => setCalories(e.target.value)} />
          </>}
          <button className="btn-primary w-full" disabled={!title.trim()}>Add</button>
        </form>
      )}
    </Modal>
  );
}
