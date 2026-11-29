interface Audit { createdAt: string; updatedAt: string; deletedAt: string }

export type TodoList = 'Personal' | 'Technical';
export type Horizon = 'Short' | 'Long';
export type GoalStatus = 'Active' | 'Done' | 'Dropped';
export type Priority = 'High' | 'Medium' | 'Low';
export type BuyStatus = 'To buy' | 'Bought' | 'Dropped';
export type SpendStatus = 'Review' | 'Confirmed';
export type ProjectStatus = 'New' | 'In progress' | 'On hold' | 'Done' | 'Active';
export type TaskStage = 'To do' | 'Doing' | 'Done';
export type IdeaStatus = 'Idea' | 'Started' | 'Parked';
export type Meal = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';
type Num = number | '';

export interface RoutinePlan extends Audit { id: string; name: string; startDate: string; notes: string }
export interface RoutineItem extends Audit { id: string; planId: string; name: string; days: number[] | null; time: string; sortOrder: Num }
export interface RoutineLog { id: string; itemId: string; planId: string; date: string; status: 'Done' | 'Undone'; createdAt: string }
export interface Todo extends Audit { id: string; title: string; list: TodoList; date: string; done: boolean; doneAt: string; notes: string }
export interface Goal extends Audit { id: string; title: string; horizon: Horizon; targetDate: string; progress: Num; status: GoalStatus; notes: string; completedAt: string }
export interface BuyItem extends Audit { id: string; name: string; horizon: Horizon | ''; price: Num; priority: Priority; link: string; status: BuyStatus; boughtAt: string; spendId: string; notes: string }
export interface Category extends Audit { id: string; name: string; domain: 'Spend' | 'Income'; sortOrder: Num }
export type EntryType = 'Expense' | 'Income';
export type PayMethod = 'Cash' | 'Card' | 'UPI' | 'Net banking' | 'Other';
export type AccountType = 'Bank' | 'Card' | 'Cash' | 'Wallet';
export interface Account extends Audit { id: string; name: string; type: AccountType; sortOrder: Num }
export interface Spend extends Audit { id: string; date: string; type: EntryType | ''; amount: Num; merchant: string; categoryId: string; method: PayMethod | ''; accountId: string; status: SpendStatus; source: string; smsId: string; rawText: string; notes: string; refundFrom: string; refundStatus: '' | 'Pending' | 'Received'; refundedAt: string }
export interface Project extends Audit { id: string; name: string; description: string; goalDate: string; status: ProjectStatus; completedAt: string }
export interface ProjectTask extends Audit { id: string; projectId: string; title: string; dueDate: string; stage: TaskStage | ''; done: boolean; doneAt: string; sortOrder: Num }
export interface Idea extends Audit { id: string; title: string; notes: string; tags: string; status: IdeaStatus; projectId: string }
export interface WeightEntry extends Audit { id: string; date: string; weight: Num; notes: string }
export interface FoodDay extends Audit { id: string; date: string; notes: string; calories: Num; protein: Num }
export interface Affirmation extends Audit { id: string; text: string; favorite: boolean }
export interface FoodEntry extends Audit { id: string; date: string; meal: Meal; item: string; calories: Num; protein: Num }

export interface MonthBudget { total: number; categories: Record<string, number> }
export interface Settings {
  ownerName: string; timezone: string; weekStartsOn: number;
  budgets: Record<string, MonthBudget>;
  health: { startWeight: Num; goalWeight: Num; goalDate: string; longGoalWeight: Num; longGoalDate: string; calorieTarget: number; proteinTarget: number };
  reminders: { nightly: { enabled: boolean; hour: number; email: boolean; calendar: boolean } };
}

export interface Tables {
  routinePlans: RoutinePlan[]; routineItems: RoutineItem[]; routineLogs: RoutineLog[]; todos: Todo[]; goals: Goal[]; buyList: BuyItem[];
  categories: Category[]; accounts: Account[]; spends: Spend[]; projects: Project[]; projectTasks: ProjectTask[]; ideas: Idea[]; weightLog: WeightEntry[]; foodLog: FoodEntry[];
  foodDays: FoodDay[]; affirmations: Affirmation[];
}
export type TableName = keyof Tables;

export interface ApiErrorBody { code: string; message: string; details?: any }
export interface Envelope<T> { ok: boolean; data: T | null; error: ApiErrorBody | null; meta: { requestId: string; serverTime: string; durationMs: number; version: string } }
export interface BatchResult { requestId: string; ok: boolean; data?: any; error?: ApiErrorBody }
export interface BootstrapData extends Tables { settings: Settings; serverToday: string; timezone: string }
