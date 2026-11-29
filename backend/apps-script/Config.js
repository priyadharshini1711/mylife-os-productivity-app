/**
 * MyLife OS – schema and constants. This file is the source of truth for the spreadsheet layout.
 * Column types: s = string, n = number, b = boolean, j = JSON. Dates are stored as ISO 8601 strings.
 */
var APP_VERSION = '3.1.0';
var SPREADSHEET_NAME = 'MyLife OS';

var ENUMS = {
  todoList: ['Personal', 'Technical'],
  horizon: ['Short', 'Long'],
  goalStatus: ['Active', 'Done', 'Dropped'],
  priority: ['High', 'Medium', 'Low'],
  buyStatus: ['To buy', 'Bought', 'Dropped'],
  spendStatus: ['Review', 'Confirmed'],
  spendSource: ['SMS', 'Manual', 'Buy list'],
  // 'Active' is kept so rows from 3.0 still validate; the app shows it as In progress.
  projectStatus: ['New', 'In progress', 'On hold', 'Done', 'Active'],
  taskStage: ['To do', 'Doing', 'Done'],
  refundStatus: ['Pending', 'Received'],
  ideaStatus: ['Idea', 'Started', 'Parked'],
  meal: ['Breakfast', 'Lunch', 'Dinner', 'Snack'],
  routineLogStatus: ['Done', 'Undone'],
  categoryDomain: ['Spend', 'Income'],
  entryType: ['Expense', 'Income'],
  payMethod: ['Cash', 'Card', 'UPI', 'Net banking', 'Other'],
  accountType: ['Bank', 'Card', 'Cash', 'Wallet']
};

function audit(columns) {
  return Object.assign(columns, { createdAt: 's', updatedAt: 's', deletedAt: 's' });
}

var SCHEMAS = {
  Routine_Plans: {
    prefix: 'rpl', entity: 'routinePlan',
    columns: audit({ id: 's', name: 's', startDate: 's', notes: 's' }),
    editable: ['name', 'startDate', 'notes'], enums: {}, dates: ['startDate'], refs: {}
  },
  Routine_Items: {
    prefix: 'rit', entity: 'routineItem',
    columns: audit({ id: 's', planId: 's', name: 's', days: 'j', time: 's', sortOrder: 'n' }),
    editable: ['name', 'days', 'time', 'sortOrder'], enums: {}, dates: [], refs: {}
  },
  Routine_Logs: {
    prefix: 'rlg', entity: 'routineLog', appendOnly: true,
    columns: { id: 's', itemId: 's', planId: 's', date: 's', status: 's', createdAt: 's' },
    editable: [], enums: { status: 'routineLogStatus' }, dates: ['date'], refs: {}
  },
  Todos: {
    prefix: 'todo', entity: 'todo',
    columns: audit({ id: 's', title: 's', list: 's', date: 's', done: 'b', doneAt: 's', notes: 's' }),
    editable: ['title', 'list', 'date', 'notes'], enums: { list: 'todoList' }, dates: ['date'], refs: {}
  },
  Goals: {
    prefix: 'goal', entity: 'goal',
    columns: audit({ id: 's', title: 's', horizon: 's', targetDate: 's', progress: 'n', status: 's', notes: 's', completedAt: 's' }),
    editable: ['title', 'horizon', 'targetDate', 'progress', 'status', 'notes'],
    enums: { horizon: 'horizon', status: 'goalStatus' }, dates: ['targetDate'], refs: {}
  },
  Buy_List: {
    prefix: 'buy', entity: 'buyItem',
    columns: audit({ id: 's', name: 's', horizon: 's', price: 'n', priority: 's', link: 's', status: 's', boughtAt: 's', spendId: 's', notes: 's' }),
    editable: ['name', 'horizon', 'price', 'priority', 'link', 'status', 'notes'],
    enums: { priority: 'priority', status: 'buyStatus', horizon: 'horizon' }, dates: [], refs: {}
  },
  Categories: {
    prefix: 'cat', entity: 'category',
    columns: audit({ id: 's', name: 's', domain: 's', sortOrder: 'n' }),
    editable: ['name', 'sortOrder'], enums: { domain: 'categoryDomain' }, dates: [], refs: {}
  },
  /** Where money is paid from or into: bank accounts, cards, cash. */
  Accounts: {
    prefix: 'acc', entity: 'account',
    columns: audit({ id: 's', name: 's', type: 's', sortOrder: 'n' }),
    editable: ['name', 'type', 'sortOrder'], enums: { type: 'accountType' }, dates: [], refs: {}
  },
  Spends: {
    prefix: 'spd', entity: 'spend',
    columns: audit({ id: 's', date: 's', type: 's', amount: 'n', merchant: 's', categoryId: 's', method: 's', accountId: 's', status: 's', source: 's', smsId: 's', rawText: 's', notes: 's', refundFrom: 's', refundStatus: 's', refundedAt: 's' }),
    editable: ['date', 'type', 'amount', 'merchant', 'categoryId', 'method', 'accountId', 'status', 'notes', 'refundFrom', 'refundStatus'],
    enums: { status: 'spendStatus', type: 'entryType', method: 'payMethod', refundStatus: 'refundStatus' }, dates: ['date'], refs: { categoryId: 'Categories', accountId: 'Accounts' }
  },
  /** Raw messages from the SMS Money Tracker phone app, kept exactly as received. */
  Bank_SMS: {
    prefix: 'sms', entity: 'bankSms', appendOnly: true,
    columns: { id: 's', receivedAt: 's', sender: 's', type: 's', amount: 'n', mode: 's', account: 's', counterparty: 's', reference: 's', balance: 'n', raw: 's', syncedAt: 's' },
    editable: [], enums: {}, dates: [], refs: {}
  },
  Projects: {
    prefix: 'prj', entity: 'project',
    columns: audit({ id: 's', name: 's', description: 's', goalDate: 's', status: 's', completedAt: 's' }),
    editable: ['name', 'description', 'goalDate', 'status'], enums: { status: 'projectStatus' }, dates: ['goalDate'], refs: {}
  },
  Project_Tasks: {
    prefix: 'ptk', entity: 'projectTask',
    columns: audit({ id: 's', projectId: 's', title: 's', dueDate: 's', stage: 's', done: 'b', doneAt: 's', sortOrder: 'n' }),
    editable: ['title', 'dueDate', 'sortOrder'], enums: {}, dates: ['dueDate'], refs: {}
  },
  Ideas: {
    prefix: 'idea', entity: 'idea',
    columns: audit({ id: 's', title: 's', notes: 's', tags: 's', status: 's', projectId: 's' }),
    editable: ['title', 'notes', 'tags', 'status'], enums: { status: 'ideaStatus' }, dates: [], refs: {}
  },
  Weight_Log: {
    prefix: 'wgt', entity: 'weight',
    columns: audit({ id: 's', date: 's', weight: 'n', notes: 's' }),
    editable: ['date', 'weight', 'notes'], enums: {}, dates: ['date'], refs: {}
  },
  Food_Log: {
    prefix: 'food', entity: 'food',
    columns: audit({ id: 's', date: 's', meal: 's', item: 's', calories: 'n', protein: 'n' }),
    editable: ['date', 'meal', 'item', 'calories', 'protein'], enums: { meal: 'meal' }, dates: ['date'], refs: {}
  },
  /** One row per day: what was eaten, in free text, and the day's totals once worked out. */
  Food_Days: {
    prefix: 'fday', entity: 'foodDay',
    columns: audit({ id: 's', date: 's', notes: 's', calories: 'n', protein: 'n' }),
    editable: ['notes', 'calories', 'protein'], enums: {}, dates: ['date'], refs: {}
  },
  Affirmations: {
    prefix: 'aff', entity: 'affirmation',
    columns: audit({ id: 's', text: 's', favorite: 'b' }),
    editable: ['text', 'favorite'], enums: {}, dates: [], refs: {}
  },
  Activity_Log: {
    prefix: 'evt', entity: 'activity', appendOnly: true,
    columns: { id: 's', entityId: 's', entityType: 's', action: 's', previousValue: 's', newValue: 's', timestamp: 's', notes: 's', requestId: 's' },
    editable: [], enums: {}, dates: [], refs: {}
  },
  Settings: {
    prefix: 'set', entity: 'setting', key: 'key',
    columns: { key: 's', value: 's', updatedAt: 's' },
    editable: [], enums: {}, dates: [], refs: {}
  }
};

var DEFAULT_SETTINGS = {
  ownerName: '',
  timezone: '',
  weekStartsOn: 1,
  /** Month 'YYYY-MM' → { total, categories: { categoryId: limit } }. A month without an entry uses the latest earlier one. */
  budgets: {},
  /** goalWeight/goalDate is the short-term goal; longGoalWeight/longGoalDate the long-term one. */
  health: { startWeight: '', goalWeight: '', goalDate: '', longGoalWeight: '', longGoalDate: '', calorieTarget: 0, proteinTarget: 0 },
  reminders: { nightly: { enabled: true, hour: 21, email: true, calendar: true } }
};

var TRANSFER_CATEGORY_ID = 'cat_spend_transfers';
var DEFAULT_SPEND_CATEGORIES = [
  ['food', 'Food'], ['groceries', 'Groceries'], ['shopping', 'Shopping'], ['travel', 'Travel'], ['bills', 'Bills'],
  ['health', 'Health'], ['entertainment', 'Entertainment'], ['family', 'Family'], ['investments', 'Investments'],
  ['other', 'Other'], ['transfers', 'Transfers (not spending)']
];
var DEFAULT_AFFIRMATIONS = ['Small steps every day add up.', 'I keep the promises I make to myself.', 'I am calm, focused and capable.'];
var DEFAULT_INCOME_CATEGORIES = [['salary', 'Salary'], ['freelance', 'Freelance'], ['interest', 'Interest'], ['refund', 'Refund'], ['gift', 'Gift'], ['other', 'Other income']];
