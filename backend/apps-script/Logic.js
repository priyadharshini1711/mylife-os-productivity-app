/**
 * MyLife OS – pure logic shared by the Apps Script backend and the React app.
 * No Apps Script or browser APIs here. Calendar dates are 'YYYY-MM-DD' strings.
 */
var Logic = (function () {
  var DAY_MS = 86400000;
  var TRANSFERS = 'cat_spend_transfers';

  // ---------- Dates ----------
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function parseDate(d) { var p = d.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function addDays(d, n) { return new Date(parseDate(d) + n * DAY_MS).toISOString().slice(0, 10); }
  function diffDays(a, b) { return Math.round((parseDate(a) - parseDate(b)) / DAY_MS); }
  function weekday(d) { return new Date(parseDate(d)).getUTCDay(); }
  function daysInMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
  function addMonths(d, n) {
    var y = +d.slice(0, 4), m = +d.slice(5, 7) - 1 + n, day = +d.slice(8, 10);
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    return y + '-' + pad(m + 1) + '-' + pad(Math.min(day, daysInMonth(y, m + 1)));
  }
  var formatters = {};
  /** Calendar date of an ISO timestamp in an IANA time zone. */
  function localDate(iso, tz) {
    if (!iso) return '';
    if (iso.length === 10) return iso;
    var dt = new Date(iso);
    if (isNaN(dt.getTime())) return '';
    if (!tz) return iso.slice(0, 10);
    try {
      var f = formatters[tz] || (formatters[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }));
      var parts = {};
      f.formatToParts(dt).forEach(function (p) { parts[p.type] = p.value; });
      return parts.year + '-' + parts.month + '-' + parts.day;
    } catch (e) { return iso.slice(0, 10); }
  }
  function live(r) { return !r.deletedAt; }
  function idOf(r) { return r.id; }
  function byOrder(a, b) { return (+a.sortOrder || 0) - (+b.sortOrder || 0) || (a.createdAt < b.createdAt ? -1 : 1); }

  // ---------- Routines ----------
  /** The plan in force on a date is the one with the latest start date on or before it. */
  function activePlan(plans, date) {
    var best = null;
    (plans || []).forEach(function (p) {
      if (live(p) && p.startDate && p.startDate <= date && (!best || p.startDate > best.startDate)) best = p;
    });
    return best;
  }
  function itemRunsOn(item, date) {
    var days = item.days || [];
    return !days.length || days.indexOf(weekday(date)) >= 0;
  }
  /** Latest log per item and date wins, so the append-only log can record an untick. */
  function routineLogMap(logs) {
    var map = {};
    (logs || []).forEach(function (l) {
      var k = l.itemId + '|' + l.date, cur = map[k];
      if (!cur || (l.createdAt || '') >= (cur.createdAt || '')) map[k] = l;
    });
    return map;
  }
  function routineDay(data, date, logMap) {
    var plan = activePlan(data.routinePlans, date);
    if (!plan) return { plan: null, items: [], done: 0, total: 0 };
    var map = logMap || routineLogMap(data.routineLogs);
    var items = (data.routineItems || []).filter(function (i) { return live(i) && i.planId === plan.id && itemRunsOn(i, date); }).sort(byOrder)
      .map(function (i) { var l = map[i.id + '|' + date]; return { item: i, done: !!l && l.status === 'Done' }; });
    var done = items.filter(function (x) { return x.done; }).length;
    return { plan: plan, items: items, done: done, total: items.length };
  }
  /** Per-day results for a plan, and its streak of days where everything was done. */
  function planStats(data, planId, today, days) {
    var plan = (data.routinePlans || []).filter(function (p) { return p.id === planId; })[0];
    var map = routineLogMap(data.routineLogs), result = {}, scheduled = 0, completed = 0;
    if (!plan) return { byDate: result, pct: null, streak: 0 };
    for (var i = (days || 30) - 1; i >= 0; i--) {
      var d = addDays(today, -i);
      if (d < plan.startDate) continue;
      var day = routineDay(data, d, map);
      if (!day.plan || day.plan.id !== planId || !day.total) continue;
      result[d] = { done: day.done, total: day.total };
      if (d < today || day.done === day.total) { scheduled += day.total; completed += day.done; }
    }
    var streak = 0;
    for (var s = today; s >= plan.startDate; s = addDays(s, -1)) {
      var r = result[s];
      if (!r) { if (s < addDays(today, -((days || 30) - 1))) break; continue; }
      if (r.done === r.total) streak++;
      else if (s !== today) break;
    }
    return { byDate: result, pct: scheduled ? Math.round(completed / scheduled * 100) : null, streak: streak };
  }

  // ---------- To-dos ----------
  /** Unfinished to-dos carry forward: today shows everything still open from earlier days, plus what was finished today. */
  function todosFor(todos, list, date, today, tz) {
    return (todos || []).filter(function (t) {
      if (!live(t) || t.list !== list) return false;
      var doneOn = t.done ? localDate(t.doneAt, tz) : '';
      if (date === today) return t.done ? doneOn === today : (t.date || today) <= today;
      return t.done ? doneOn === date : t.date === date;
    }).sort(function (a, b) { return (a.done ? 1 : 0) - (b.done ? 1 : 0) || ((a.date || '') < (b.date || '') ? -1 : 1) || (a.createdAt < b.createdAt ? -1 : 1); });
  }

  // ---------- Money ----------
  var KEYWORDS = [
    ['cat_spend_food', /swiggy|zomato|restaurant|cafe|coffee|starbucks|domino|pizza|kfc|mcdonald|bakery|hotel|eats/i],
    ['cat_spend_groceries', /bigbasket|blinkit|zepto|dmart|grocer|instamart|supermarket|fresh|mart\b/i],
    ['cat_spend_shopping', /amazon|flipkart|myntra|ajio|meesho|nykaa|tata ?cliq|decathlon|ikea/i],
    ['cat_spend_travel', /uber|\bola\b|rapido|irctc|redbus|metro|petrol|fuel|fastag|indigo|air ?india|makemytrip|\bhpcl\b|\biocl\b|\bbpcl\b/i],
    ['cat_spend_bills', /airtel|\bjio\b|vodafone|electricity|bescom|tneb|tangedco|broadband|insurance|\brent\b|\bemi\b|recharge/i],
    ['cat_spend_health', /apollo|pharm|hospital|clinic|medplus|\b1mg\b|netmeds|diagnostic/i],
    ['cat_spend_entertainment', /netflix|hotstar|spotify|bookmyshow|\bpvr\b|inox|prime ?video|youtube/i],
    ['cat_spend_investments', /zerodha|groww|\bsip\b|mutual fund|upstox|\bnps\b|\bppf\b/i]
  ];
  /** Your own past choices win; then well-known names; otherwise blank, waiting for you. */
  function guessCategory(merchant, raw, spends) {
    var name = (merchant || '').toLowerCase().trim();
    if (name) {
      var list = spends || [];
      for (var i = list.length - 1; i >= 0; i--) {
        var s = list[i];
        if (live(s) && s.status === 'Confirmed' && s.categoryId && (s.merchant || '').toLowerCase().trim() === name) return s.categoryId;
      }
    }
    var hay = name || (raw || '');
    for (var k = 0; k < KEYWORDS.length; k++) if (KEYWORDS[k][1].test(hay)) return KEYWORDS[k][0];
    return '';
  }
  function budgetFor(settings, month) {
    var map = (settings && settings.budgets) || {}, best = '';
    Object.keys(map).forEach(function (k) { if (k <= month && k > best) best = k; });
    var b = best ? map[best] : null;
    return { total: b ? +b.total || 0 : 0, categories: (b && b.categories) || {}, fromMonth: best };
  }
  /** Transfers are listed but never counted as spending. */
  function buildMoney(data, opts) {
    var month = opts.month || opts.today.slice(0, 7), today = opts.today;
    var cats = {};
    (data.categories || []).forEach(function (c) { cats[c.id] = c; });
    var entries = (data.spends || []).filter(function (s) { return live(s) && (s.date || '').slice(0, 7) === month; });
    var list = entries.filter(isExpense);
    var counted = list.filter(function (s) { return s.categoryId !== TRANSFERS; });
    var accounts = {};
    (data.accounts || []).forEach(function (a) { accounts[a.id] = a.name; });
    var byMethod = {}, byAccount = {};
    var budget = budgetFor(opts.settings, month);
    var byCat = {}, byDay = {}, spent = 0;
    counted.forEach(function (s) {
      var a = +s.amount || 0, k = s.categoryId || 'none';
      spent += a;
      byDay[s.date] = (byDay[s.date] || 0) + a;
      byCat[k] = byCat[k] || { categoryId: k, name: s.categoryId ? (cats[k] ? cats[k].name : 'Other') : 'No category yet', amount: 0, limit: +budget.categories[k] || 0 };
      byCat[k].amount += a;
      var mk = s.method || 'Not set', ak = s.accountId || 'none';
      byMethod[mk] = (byMethod[mk] || 0) + a;
      byAccount[ak] = byAccount[ak] || { accountId: ak, name: s.accountId ? accounts[ak] || 'Removed account' : 'Not set', amount: 0 };
      byAccount[ak].amount += a;
    });
    var income = entries.filter(function (s) { return s.type === 'Income'; }).reduce(function (n, s) { return n + (+s.amount || 0); }, 0);
    Object.keys(budget.categories).forEach(function (k) {
      if (!byCat[k] && +budget.categories[k] && cats[k]) byCat[k] = { categoryId: k, name: cats[k].name, amount: 0, limit: +budget.categories[k] };
    });
    var y = +month.slice(0, 4), m = +month.slice(5, 7), total = daysInMonth(y, m), current = today.slice(0, 7) === month;
    var elapsed = current ? +today.slice(8, 10) : (month < today.slice(0, 7) ? total : 0), left = budget.total - spent;
    var days = [];
    for (var d = 1; d <= total; d++) { var key = month + '-' + pad(d); days.push({ key: key, label: String(d), Spent: Math.round(byDay[key] || 0) }); }
    return {
      month: month, budget: budget.total, spent: spent, income: income, net: income - spent, left: left,
      byMethod: Object.keys(byMethod).map(function (k) { return { method: k, amount: byMethod[k] }; }).sort(function (a, b) { return b.amount - a.amount; }),
      byAccount: Object.keys(byAccount).map(function (k) { return byAccount[k]; }).sort(function (a, b) { return b.amount - a.amount; }),
      activeDays: Object.keys(byDay).length, spentToday: current ? byDay[today] || 0 : 0,
      dailyAverage: elapsed ? spent / elapsed : 0,
      safePerDay: current ? Math.max(0, left) / Math.max(1, total - elapsed + 1) : 0,
      byCategory: Object.keys(byCat).map(function (k) { return byCat[k]; }).sort(function (a, b) { return b.amount - a.amount; }),
      days: days,
      refundable: list.filter(function (s) { return s.refundFrom; }).reduce(function (n, s) { return n + (+s.amount || 0); }, 0),
      transfers: list.filter(function (s) { return s.categoryId === TRANSFERS; }).reduce(function (n, s) { return n + (+s.amount || 0); }, 0)
    };
  }
  /** Rows written before income existed have no type: they are expenses. */
  function isExpense(s) { return s.type !== 'Income'; }
  /** One day's money: what went out (transfers aside) and what came in. */
  function moneyDay(spends, date) {
    var entries = (spends || []).filter(function (s) { return live(s) && s.date === date; }).sort(function (a, b) { return a.createdAt < b.createdAt ? -1 : 1; });
    var spent = 0, income = 0;
    entries.forEach(function (s) { if (s.type === 'Income') income += +s.amount || 0; else if (s.categoryId !== TRANSFERS) spent += +s.amount || 0; });
    return { entries: entries, spent: spent, income: income };
  }
  /** Money others owe you back, grouped by who. Names match without regard to case. */
  function refunds(spends) {
    var groups = {}, total = 0;
    (spends || []).forEach(function (s) {
      if (!live(s) || !s.refundFrom || s.refundStatus === 'Received' || s.type === 'Income') return;
      var k = s.refundFrom.trim().toLowerCase();
      groups[k] = groups[k] || { name: s.refundFrom.trim(), total: 0, ids: [] };
      groups[k].total += +s.amount || 0;
      groups[k].ids.push(s.id);
      total += +s.amount || 0;
    });
    return { total: total, people: Object.keys(groups).map(function (k) { return groups[k]; }).sort(function (a, b) { return b.total - a.total; }) };
  }
  function reviewQueue(spends) {
    return (spends || []).filter(function (s) { return live(s) && s.status === 'Review'; })
      .sort(function (a, b) { return a.date === b.date ? (a.createdAt < b.createdAt ? -1 : 1) : a.date < b.date ? -1 : 1; });
  }

  // ---------- Projects ----------
  /** Behind means less done than the share of time already used, by a clear margin, or the goal date has passed. */
  function taskStage(t) { return t.stage || (t.done ? 'Done' : 'To do'); }
  /** 3.0 projects used 'Active'; it means the same as In progress. */
  function projectColumn(p) { return p.status === 'Active' ? 'In progress' : p.status || 'New'; }
  function projectStatus(project, tasks, today) {
    var mine = (tasks || []).filter(function (t) { return live(t) && t.projectId === project.id; });
    var done = mine.filter(function (t) { return t.done; }).length, total = mine.length;
    var pct = total ? Math.round(done / total * 100) : (project.status === 'Done' ? 100 : 0);
    var overdueTasks = mine.filter(function (t) { return !t.done && t.dueDate && t.dueDate < today; }).length;
    var state = 'On track';
    if (project.status === 'Done') state = 'Done';
    else if (project.status === 'On hold') state = 'On hold';
    else if (project.goalDate && project.goalDate < today) state = 'Overdue';
    else if (project.goalDate && total) {
      var start = (project.createdAt || '').slice(0, 10) || today;
      var span = Math.max(1, diffDays(project.goalDate, start)), used = Math.min(1, Math.max(0, diffDays(today, start) / span));
      if (pct + 20 < used * 100 || overdueTasks) state = 'Behind';
    } else if (overdueTasks) state = 'Behind';
    return { done: done, total: total, pct: pct, overdueTasks: overdueTasks, state: state, daysLeft: project.goalDate ? diffDays(project.goalDate, today) : null };
  }

  // ---------- Health ----------
  function goalView(latest, start, weight, date, today) {
    var goal = +weight || null;
    if (!goal) return null;
    var progress = latest !== null && start && start !== goal ? Math.max(0, Math.min(100, Math.round((start - latest) / (start - goal) * 100))) : null;
    return { weight: goal, date: date || '', toGo: latest !== null ? Math.round((latest - goal) * 10) / 10 : null, progress: progress, daysLeft: date ? diffDays(date, today) : null };
  }
  function buildHealth(data, opts) {
    var weights = (data.weightLog || []).filter(function (w) { return live(w) && +w.weight > 0; }).sort(function (a, b) { return a.date === b.date ? (a.createdAt < b.createdAt ? -1 : 1) : a.date < b.date ? -1 : 1; });
    var h = (opts.settings && opts.settings.health) || {}, date = opts.date || opts.today;
    var latest = weights.length ? +weights[weights.length - 1].weight : null;
    var start = +h.startWeight || (weights.length ? +weights[0].weight : null);
    var short = goalView(latest, start, h.goalWeight, h.goalDate, opts.today), long = goalView(latest, start, h.longGoalWeight, h.longGoalDate, opts.today);
    var items = (data.foodLog || []).filter(function (f) { return live(f) && f.date === date; });
    var day = (data.foodDays || []).filter(function (d) { return live(d) && d.date === date; })[0] || null;
    var itemCalories = items.reduce(function (n, f) { return n + (+f.calories || 0); }, 0), itemProtein = items.reduce(function (n, f) { return n + (+f.protein || 0); }, 0);
    // Totals typed in for the day win; otherwise add up any items that have numbers.
    return {
      latest: latest, start: start, short: short, long: long,
      goal: short ? short.weight : null, toGo: short ? short.toGo : null, progress: short ? short.progress : null,
      series: weights.slice(-60).map(function (w) { return { key: w.id, label: w.date.slice(5), Weight: +w.weight }; }),
      day: day,
      calories: day && day.calories !== '' ? +day.calories : itemCalories,
      protein: day && day.protein !== '' ? +day.protein : itemProtein,
      calorieTarget: +h.calorieTarget || 0, proteinTarget: +h.proteinTarget || 0
    };
  }

  /** The same affirmation all day, a different one each day. Favourites only, if you have any. */
  function dailyAffirmation(list, date) {
    var all = (list || []).filter(live);
    var favs = all.filter(function (a) { return a.favorite; });
    var pool = (favs.length ? favs : all).slice().sort(function (a, b) { return a.createdAt < b.createdAt ? -1 : 1; });
    if (!pool.length) return null;
    return pool[Math.abs(diffDays(date, '2020-01-01')) % pool.length];
  }

  // ---------- Reminders ----------
  function buildNightly(data, opts) {
    var day = routineDay(data, opts.today);
    var open = (data.todos || []).filter(function (t) { return live(t) && !t.done && (t.date || opts.today) <= opts.today; });
    return {
      todos: open.map(function (t) { return t.title; }),
      routine: day.items.filter(function (x) { return !x.done; }).map(function (x) { return x.item.name; }),
      review: reviewQueue(data.spends).length
    };
  }

  return {
    TRANSFERS: TRANSFERS, pad: pad, addDays: addDays, diffDays: diffDays, weekday: weekday, daysInMonth: daysInMonth, addMonths: addMonths, localDate: localDate,
    activePlan: activePlan, itemRunsOn: itemRunsOn, routineLogMap: routineLogMap, routineDay: routineDay, planStats: planStats,
    todosFor: todosFor, guessCategory: guessCategory, moneyDay: moneyDay, refunds: refunds, taskStage: taskStage, projectColumn: projectColumn, dailyAffirmation: dailyAffirmation, isExpense: isExpense, budgetFor: budgetFor, buildMoney: buildMoney, reviewQueue: reviewQueue,
    projectStatus: projectStatus, buildHealth: buildHealth, buildNightly: buildNightly
  };
})();
