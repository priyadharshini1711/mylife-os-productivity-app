import { FolderKanban, Lightbulb, Rocket } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Idea, IdeaStatus, Project, ProjectStatus } from '../api/types';
import { AddRow, CheckButton, DeleteButton, SyncMark } from '../components/bits';
import { Card, Empty, Field, Modal, PageHeader, Progress, Segmented, Select } from '../components/ui';
import { fmtDate } from '../lib/format';
import { Logic, type ProjectState } from '../lib/logic';
import { createIdea, createProject, createProjectTask, deleteIdea, deleteProject, deleteProjectTask, setProjectTaskDone, updateIdea, updateProject } from '../store/actions';
import { useStore, useToday } from '../store/useStore';

const STATE_STYLE: Record<ProjectState['state'], string> = { 'On track': 'text-good', Behind: 'text-warning', Overdue: 'text-critical', Done: 'text-muted', 'On hold': 'text-muted' };

function ProjectModal({ project, onClose }: { project: Project; onClose: () => void }) {
  const tasks = useStore((s) => s.tables.projectTasks);
  const today = useToday();
  const [f, setF] = useState({ name: project.name, description: project.description, goalDate: project.goalDate, status: project.status });
  const [task, setTask] = useState('');
  const [due, setDue] = useState('');
  const list = tasks.filter((t) => t.projectId === project.id && !t.deletedAt).sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
  const close = () => {
    const changes: Partial<Project> = {};
    (Object.keys(f) as (keyof typeof f)[]).forEach((k) => { if (f[k] !== project[k]) (changes as any)[k] = k === 'name' ? f.name.trim() || project.name : f[k]; });
    if (Object.keys(changes).length) updateProject(project.id, changes);
    onClose();
  };
  return (
    <Modal wide title="Project" onClose={close} footer={<>
      <button className="btn-danger mr-auto" onClick={() => { deleteProject(project.id); onClose(); }}>Delete</button>
      <button className="btn-primary" onClick={close}>Done</button>
    </>}>
      <div className="space-y-3">
        <Field label="Project"><input className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Goal date"><input type="date" className="field" value={f.goalDate} onChange={(e) => setF({ ...f, goalDate: e.target.value })} /></Field>
          <Field label="Status"><Select<ProjectStatus> value={f.status} onChange={(v) => setF({ ...f, status: v })} options={['Active', 'On hold', 'Done']} /></Field>
        </div>
        <Field label="Description"><textarea rows={2} className="field" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <div>
          <h3 className="label">Tasks ({list.filter((t) => t.done).length} of {list.length} done)</h3>
          <ul className="-mx-2 mb-2">
            {list.map((t) => {
              const late = !t.done && t.dueDate && t.dueDate < today;
              return (
                <li key={t.id} className="flex items-center gap-3 px-2 py-1.5">
                  <CheckButton done={t.done} label={t.done ? `Reopen ${t.title}` : `Finish ${t.title}`} onToggle={() => setProjectTaskDone(t, !t.done)} />
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm break-words ${t.done ? 'line-through text-muted' : ''}`}>{t.title}</span>
                    {t.dueDate && <span className={`block text-xs ${late ? 'text-critical font-medium' : 'text-muted'}`}>{late ? 'Overdue · ' : 'Due '}{fmtDate(t.dueDate, today)}</span>}
                  </span>
                  <SyncMark id={t.id} />
                  <DeleteButton label={`Delete ${t.title}`} onClick={() => deleteProjectTask(t.id)} />
                </li>
              );
            })}
          </ul>
          <AddRow value={task} onChange={setTask} placeholder="Add a task" onSubmit={() => { createProjectTask(project.id, task.trim(), due); setTask(''); setDue(''); }}>
            <input type="date" className="field !w-36" aria-label="Task due date" value={due} onChange={(e) => setDue(e.target.value)} />
          </AddRow>
        </div>
      </div>
    </Modal>
  );
}

function ProjectsTab() {
  const tables = useStore((s) => s.tables);
  const today = useToday();
  const [name, setName] = useState('');
  const [goalDate, setGoalDate] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const projects = useMemo(() => tables.projects.filter((p) => !p.deletedAt).map((p) => ({ p, s: Logic.projectStatus(p, tables.projectTasks, today) }))
    .sort((a, b) => (a.p.status === 'Done' ? 1 : 0) - (b.p.status === 'Done' ? 1 : 0) || (a.p.goalDate || '9999').localeCompare(b.p.goalDate || '9999')), [tables, today]);
  const open = tables.projects.find((p) => p.id === openId);
  return (
    <div className="space-y-3">
      <div className="card p-3">
        <AddRow value={name} onChange={setName} placeholder="New project" onSubmit={() => { const p = createProject(name.trim(), goalDate); setName(''); setGoalDate(''); setOpenId(p.id); }}>
          <input type="date" className="field !w-36" aria-label="Goal date" value={goalDate} onChange={(e) => setGoalDate(e.target.value)} />
        </AddRow>
      </div>
      {projects.length === 0 && <Card><Empty icon={<FolderKanban size={26} />} title="No projects yet">Add a project with a goal date, then break it into tasks.</Empty></Card>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {projects.map(({ p, s }) => (
          <button key={p.id} className={`card p-4 text-left hover:border-faint/60 ${p.status === 'Done' ? 'opacity-70' : ''}`} onClick={() => setOpenId(p.id)}>
            <span className="flex items-start justify-between gap-2"><span className="font-medium break-words min-w-0">{p.name}</span><span className={`text-xs font-medium shrink-0 ${STATE_STYLE[s.state]}`}>{s.state}</span></span>
            <span className="block my-2.5"><Progress value={s.pct} label={p.name} /></span>
            <span className="flex flex-wrap gap-x-3 text-xs text-muted">
              <span>{s.done}/{s.total} tasks</span>
              {p.goalDate && <span>{s.daysLeft !== null && s.daysLeft >= 0 && p.status !== 'Done' ? `${s.daysLeft} days left` : `Goal ${fmtDate(p.goalDate, today)}`}</span>}
              {s.overdueTasks > 0 && <span className="text-critical">{s.overdueTasks} overdue</span>}
              <SyncMark id={p.id} />
            </span>
          </button>
        ))}
      </div>
      {open && <ProjectModal key={open.id} project={open} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function IdeaModal({ idea, onClose }: { idea: Idea; onClose: () => void }) {
  const onlineCall = useStore((s) => s.online_call);
  const toast = useStore((s) => s.toast);
  const [f, setF] = useState({ title: idea.title, notes: idea.notes, tags: idea.tags, status: idea.status });
  const [busy, setBusy] = useState(false);
  const save = () => {
    const changes: Partial<Idea> = {};
    (Object.keys(f) as (keyof typeof f)[]).forEach((k) => { if (f[k] !== idea[k]) (changes as any)[k] = f[k]; });
    if (Object.keys(changes).length) updateIdea(idea.id, changes);
    onClose();
  };
  const start = async () => {
    setBusy(true);
    try { await onlineCall('startIdeaAsProject', { id: idea.id }); toast('Started as a project', { tone: 'success' }); onClose(); }
    catch (e) { toast((e as Error).message, { tone: 'error' }); }
    finally { setBusy(false); }
  };
  return (
    <Modal title="Idea" onClose={onClose} footer={<>
      <button className="btn-danger mr-auto" onClick={() => { deleteIdea(idea.id); onClose(); }}>Delete</button>
      <button className="btn-ghost" onClick={onClose}>Cancel</button>
      <button className="btn-primary" disabled={!f.title.trim()} onClick={save}>Save</button>
    </>}>
      <div className="space-y-3">
        <Field label="Idea"><input className="field" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="Notes"><textarea rows={5} className="field" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tags"><input className="field" value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} placeholder="ai, mobile" /></Field>
          <Field label="Status"><Select<IdeaStatus> value={f.status} onChange={(v) => setF({ ...f, status: v })} options={['Idea', 'Started', 'Parked']} /></Field>
        </div>
        {!idea.projectId && <button className="btn-outline" disabled={busy} onClick={start}><Rocket size={14} /> Start as a project</button>}
      </div>
    </Modal>
  );
}

function IdeasTab() {
  const ideas = useStore((s) => s.tables.ideas);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<Idea | null>(null);
  const list = ideas.filter((i) => !i.deletedAt).sort((a, b) => (a.status === 'Parked' ? 1 : 0) - (b.status === 'Parked' ? 1 : 0) || (a.createdAt < b.createdAt ? 1 : -1));
  return (
    <div className="space-y-3">
      <div className="card p-3"><AddRow value={text} onChange={setText} placeholder="A long-term project idea" onSubmit={() => { createIdea(text.trim()); setText(''); }} /></div>
      {list.length === 0 && <Card><Empty icon={<Lightbulb size={26} />} title="No ideas yet">Write down project ideas here. Start one as a project when you’re ready.</Empty></Card>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {list.map((i) => (
          <button key={i.id} className={`card p-4 text-left hover:border-faint/60 ${i.status === 'Parked' ? 'opacity-70' : ''}`} onClick={() => setEditing(i)}>
            <span className="font-medium break-words">{i.title}</span>
            {i.notes && <span className="block text-xs text-muted mt-1 line-clamp-3 break-words">{i.notes}</span>}
            <span className="flex flex-wrap gap-1.5 mt-2.5">
              <span className="chip">{i.projectId ? 'Now a project' : i.status}</span>
              {i.tags.split(',').map((t) => t.trim()).filter(Boolean).map((t) => <span key={t} className="chip">#{t}</span>)}
              <SyncMark id={i.id} />
            </span>
          </button>
        ))}
      </div>
      {editing && <IdeaModal key={editing.id} idea={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

export default function ProjectsPage() {
  const [tab, setTab] = useState<'projects' | 'ideas'>('projects');
  return (
    <div className="space-y-4">
      <PageHeader title="Projects" />
      <Segmented value={tab} onChange={setTab} ariaLabel="Section" options={[{ value: 'projects', label: 'Projects' }, { value: 'ideas', label: 'Ideas' }]} />
      {tab === 'projects' ? <ProjectsTab /> : <IdeasTab />}
    </div>
  );
}
