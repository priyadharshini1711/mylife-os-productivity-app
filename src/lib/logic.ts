/** Typed bridge to backend/apps-script/Logic.js, the same file that runs on the server. */
// @ts-ignore: plain script given an ES export by the Vite plugin in vite.config.ts
import LogicRaw from '../../backend/apps-script/Logic.js';
import type { Project, ProjectTask, RoutineItem, RoutineLog, RoutinePlan, Settings, Spend, Tables, Todo, TodoList } from '../api/types';

export interface RoutineDay { plan: RoutinePlan | null; items: { item: RoutineItem; done: boolean }[]; done: number; total: number }
export interface PlanStats { byDate: Record<string, { done: number; total: number }>; pct: number | null; streak: number }
export interface MoneyView {
  month: string; budget: number; spent: number; income: number; net: number; activeDays: number; left: number;
  byMethod: { method: string; amount: number }[]; byAccount: { accountId: string; name: string; amount: number }[]; spentToday: number; dailyAverage: number; safePerDay: number; transfers: number;
  byCategory: { categoryId: string; name: string; amount: number; limit: number }[]; days: { key: string; label: string; Spent: number }[];
}
export interface ProjectState { done: number; total: number; pct: number; overdueTasks: number; state: 'On track' | 'Behind' | 'Overdue' | 'Done' | 'On hold'; daysLeft: number | null }
export interface HealthView {
  latest: number | null; start: number | null; goal: number | null; toGo: number | null; progress: number | null;
  series: { key: string; label: string; Weight: number }[]; calories: number; protein: number; calorieTarget: number; proteinTarget: number;
}
interface Opts { today: string; tz?: string; settings?: Partial<Settings> }

export const Logic = LogicRaw as {
  TRANSFERS: string;
  pad(n: number): string; addDays(d: string, n: number): string; diffDays(a: string, b: string): number; weekday(d: string): number;
  daysInMonth(y: number, m: number): number; addMonths(d: string, n: number): string; localDate(iso: string, tz?: string): string;
  activePlan(plans: RoutinePlan[], date: string): RoutinePlan | null; itemRunsOn(item: RoutineItem, date: string): boolean;
  routineLogMap(logs: RoutineLog[]): Record<string, RoutineLog>; routineDay(data: Partial<Tables>, date: string, map?: Record<string, RoutineLog> | null): RoutineDay;
  planStats(data: Partial<Tables>, planId: string, today: string, days?: number): PlanStats;
  todosFor(todos: Todo[], list: TodoList, date: string, today: string, tz?: string): Todo[];
  guessCategory(merchant: string, raw: string, spends: Spend[]): string;
  moneyDay(spends: Spend[], date: string): { entries: Spend[]; spent: number; income: number };
  budgetFor(settings: Partial<Settings> | undefined, month: string): { total: number; categories: Record<string, number>; fromMonth: string };
  buildMoney(data: Partial<Tables>, opts: Opts & { month?: string }): MoneyView; reviewQueue(spends: Spend[]): Spend[];
  projectStatus(p: Project, tasks: ProjectTask[], today: string): ProjectState;
  buildHealth(data: Partial<Tables>, opts: Opts & { date?: string }): HealthView;
};
