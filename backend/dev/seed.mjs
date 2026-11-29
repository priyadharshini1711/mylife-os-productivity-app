/**
 * Fills the LOCAL emulated sheet (.dev-data/) with sample data for trying out the app.
 * It goes through the real API and can never touch your Google spreadsheet.
 */
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { createBackend } from './fake-gas.mjs';

const statePath = join(process.cwd(), '.dev-data', 'sheets.json');
rmSync(statePath, { force: true });
const b = createBackend({ statePath, accessKey: process.env.DEV_ACCESS_KEY || 'dev-key' });
b.setup();
function ok(action, payload) {
  const r = b.call(action, payload);
  if (!r.ok) throw new Error(action + ': ' + r.error.message);
  return r.data;
}
const L = b.ctx.Logic;
const today = ok('ping').today;
const day = (n) => L.addDays(today, n);
const monthStart = today.slice(0, 8) + '01';

const plan = ok('createRoutinePlan', { name: 'This month', startDate: monthStart });
[['Wake up by 6', '06:00'], ['Drink water', '06:15'], ['Walk 30 minutes', '06:30'], ['Stretch', '07:00'], ['Read 10 pages', '21:00'], ['Plan tomorrow', '22:00']]
  .forEach(([name, time]) => ok('createRoutineItem', { planId: plan.id, name, time }));
ok('createRoutineItem', { planId: plan.id, name: 'Temple visit', days: [2, 4], time: '18:00' });
ok('createRoutineItem', { planId: plan.id, name: 'Weekly review', days: [0], time: '19:00' });
const next = ok('createRoutinePlan', { name: 'Next month', startDate: L.addMonths(monthStart, 1), copyFromPlanId: plan.id });
const items = ok('bootstrap').routineItems.filter((i) => i.planId === plan.id);
let seed = 7;
const rnd = (n) => { seed = (seed * 9301 + 49297) % 233280; return Math.floor(seed / 233280 * n); };
for (let d = monthStart; d < today; d = L.addDays(d, 1)) {
  items.forEach((i) => { if (L.itemRunsOn(i, d) && rnd(100) < 78) ok('logRoutine', { itemId: i.id, date: d }); });
}
items.slice(0, 2).forEach((i) => ok('logRoutine', { itemId: i.id, date: today }));

[['Call the bank about the locker', 'Personal', day(-2)], ['Book eye check-up', 'Personal', today], ['Buy a birthday gift for Amma', 'Personal', today],
 ['Fix the flaky login test', 'Technical', day(-1)], ['Review the API design doc', 'Technical', today], ['Upgrade Node on the build server', 'Technical', today]]
  .forEach(([title, list, date]) => ok('createTodo', { title, list, date }));
const done = ok('createTodo', { title: 'Pay electricity bill', list: 'Personal' });
ok('setTodoDone', { id: done.id, done: true });

ok('createGoal', { title: 'Lose 6 kg', horizon: 'Short', targetDate: day(90), progress: 30 });
ok('createGoal', { title: 'Finish the GCP ML certification', horizon: 'Short', targetDate: day(60), progress: 45 });
ok('createGoal', { title: 'Build a six-month emergency fund', horizon: 'Long', targetDate: day(365), progress: 20 });
ok('createGoal', { title: 'Lead an applied AI team', horizon: 'Long' });

ok('createBuyItem', { name: 'Noise-cancelling headphones', price: 24990, priority: 'High', link: 'https://example.com/headphones' });
ok('createBuyItem', { name: 'Standing desk', price: 18500, priority: 'Medium' });
ok('createBuyItem', { name: 'Running shoes', price: 6500, priority: 'Low' });

ok('updateSettings', { values: { budgets: { [today.slice(0, 7)]: { total: 40000, categories: { cat_spend_food: 8000, cat_spend_shopping: 6000, cat_spend_travel: 3000 } } }, health: { startWeight: 78, goalWeight: 72, goalDate: day(90), calorieTarget: 1800, proteinTarget: 90 } } });
const secret = b.ctx.createSmsSecret();
const at = (n) => Date.parse(day(n) + 'T04:30:00Z');
const sms = [
  [-6, 'Debit', 1899, 'AMAZON'], [-5, 'Debit', 320, 'SWIGGY'], [-5, 'Debit', 450, 'UBER'], [-4, 'Debit', 2500, 'RAMESH K'], [-3, 'Debit', 780, 'CORNER STORE'],
  [-3, 'Credit', 85000, 'ACME PAYROLL'], [-2, 'Debit', 15000, 'SELF TRANSFER'], [-2, 'Debit', 640, 'NEW BAKERY HUB'], [-1, 'Debit', 1200, 'APOLLO PHARMACY'], [0, 'Debit', 260, 'ZOMATO']
].map(([n, type, amount, counterparty], i) => ({ id: 'seed' + i, receivedAt: at(n), sender: 'VM-HDFCBK', type, amount, mode: 'UPI', account: 'XX1234', counterparty, reference: 'R' + i, raw: `Rs.${amount} ${type === 'Debit' ? 'debited to' : 'credited from'} ${counterparty}` }));
b.post({ secret, rows: sms });
ok('bootstrap').spends.filter((s) => s.date < day(-2) && s.categoryId).forEach((s) => ok('updateSpend', { id: s.id, changes: { status: 'Confirmed' } }));
ok('createSpend', { amount: 120, merchant: 'Auto fare', categoryId: 'cat_spend_travel', date: day(-1) });

const site = ok('createProject', { name: 'Portfolio website', description: 'Personal site with case studies', goalDate: day(25) });
[['Pick a design', -4, true], ['Write the about page', -1, false], ['Build the case-study pages', 10, false], ['Deploy', 20, false]]
  .forEach(([title, n, isDone]) => { const t = ok('createProjectTask', { projectId: site.id, title, dueDate: day(n) }); if (isDone) ok('setProjectTaskDone', { id: t.id, done: true }); });
const bot = ok('createProject', { name: 'Expense tracker bot', goalDate: day(60) });
ok('createProjectTask', { projectId: bot.id, title: 'Sketch the commands', dueDate: day(5) });
ok('createIdea', { title: 'Voice notes to tasks', notes: 'Record a voice note, transcribe it, create a to-do.', tags: 'ai, mobile' });
ok('createIdea', { title: 'Family photo archive', notes: 'Digitise old albums and share them with relatives.', tags: 'family' });

[[-28, 78.4], [-21, 77.9], [-14, 77.6], [-7, 77.0], [-1, 76.6]].forEach(([n, weight]) => ok('logWeight', { date: day(n), weight }));
ok('createFood', { item: 'Idli and sambar', meal: 'Breakfast', calories: 320, protein: 9 });
ok('createFood', { item: 'Curd rice', meal: 'Lunch', calories: 450, protein: 12 });
ok('createFood', { item: 'Sprouts salad', meal: 'Snack', calories: 180, protein: 11, date: day(-1) });

const hdfc = ok('createAccount', { name: 'HDFC Savings', type: 'Bank' });
const sbi = ok('createAccount', { name: 'SBI Salary', type: 'Bank' });
const icici = ok('createAccount', { name: 'ICICI Credit Card', type: 'Card' });
ok('createAccount', { name: 'HDFC Credit Card', type: 'Card' });
ok('createSpend', { type: 'Income', amount: 85000, merchant: 'November salary', categoryId: 'cat_income_salary', method: 'Net banking', accountId: sbi.id, date: monthStart });
[[-2, 180, 'Vegetables', 'cat_spend_groceries', 'Cash', 'acc_cash'], [-2, 1450, 'Dinner with friends', 'cat_spend_food', 'Card', icici.id], [-1, 99, 'Metro card top-up', 'cat_spend_travel', 'UPI', hdfc.id], [-1, 650, 'Electricity bill', 'cat_spend_bills', 'Net banking', hdfc.id], [0, 40, 'Tea', 'cat_spend_food', 'Cash', 'acc_cash']]
  .forEach(([n, amount, merchant, categoryId, method, accountId]) => ok('createSpend', { amount, merchant, categoryId, method, accountId, date: day(n) }));

ok('updateProject', { id: site.id, changes: { status: 'In progress' } });
ok('createBuyItem', { name: 'A small car', price: 650000, priority: 'Medium', horizon: 'Long' });
ok('createBuyItem', { name: 'MacBook Pro', price: 190000, priority: 'High', horizon: 'Long' });
ok('createSpend', { amount: 650, merchant: 'Cab to client office', categoryId: 'cat_spend_travel', method: 'UPI', accountId: hdfc.id, refundFrom: 'Office', date: day(-2) });
ok('createSpend', { amount: 1200, merchant: 'Medicines for Appa', categoryId: 'cat_spend_health', method: 'Card', accountId: icici.id, refundFrom: 'Father', date: day(-1) });
ok('createSpend', { amount: 400, merchant: 'Concert ticket for Divya', categoryId: 'cat_spend_entertainment', method: 'UPI', accountId: hdfc.id, refundFrom: 'Divya', date: day(-3) });
ok('saveFoodDay', { date: day(-1), notes: ['Chai x3', 'Almonds and walnuts', 'Lunch: 2 chapati, dal, bhindi, curd', 'Dinner: idli x3, sambar'].join(String.fromCharCode(10)), calories: 1550, protein: 52 });
ok('saveFoodDay', { date: today, notes: ['Chai x2', 'A handful of cashews'].join(String.fromCharCode(10)) });

b.save();
console.log('Seeded local data in', statePath, '| next plan starts', next.startDate);
