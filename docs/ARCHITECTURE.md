# MyLife OS – Architecture (version 3)

```
React PWA (phone/laptop)  ──POST JSON──▶  Apps Script web app  ──▶  Google Sheet (16 tabs)
SMS Money Tracker app     ──POST JSON──▶  same web app (own small protocol, shared secret)
```

* **Frontend:** React 18, TypeScript, Vite 4, Tailwind 3, Zustand, vite-plugin-pwa. Data is cached in IndexedDB.
* **Writes are local first:** each write is optimistic and saved to a durable queue, and counts as saved only once the server confirms it. A retried `requestId` is applied once. `expectedUpdatedAt` stops two devices silently overwriting each other.
* **Backend:** Apps Script (V8). A script lock wraps every write, input is validated on the server, and every change is recorded in `Activity_Log`.
* **Shared logic:** `backend/apps-script/Logic.js` runs both on the server and in the browser. That covers routine plans, carry-forward, budget maths, category guessing, project status and health figures.

## Tabs

Column definitions live in [`Config.js`](../backend/apps-script/Config.js). Every editable tab has `createdAt`, `updatedAt` and `deletedAt`.

| Tab | Purpose |
|---|---|
| Routine_Plans | A named routine with a `startDate`. The plan in force on a date is the latest one starting on or before it. |
| Routine_Items | Items in a plan. Empty `days` means every day; otherwise weekdays 0–6 (Sunday is 0). |
| Routine_Logs | Append-only check-ins tied to item and plan. An untick appends `Undone`. |
| Todos | `list` is Personal or Technical. Open to-dos dated today or earlier show on Today until done. |
| Goals | `horizon` is Short or Long. Progress 0–100. |
| Buy_List | Items to buy. `horizon` is Short or Long. `markBought` can create a spend. |
| Categories | `domain` is Spend or Income. `cat_spend_transfers` is listed but never counted. |
| Accounts | Where money moves: Bank, Card, Cash or Wallet. `acc_cash` is created at setup. |
| Spends | Every money entry. `type` is Expense or Income; rows with an empty type are expenses. `method` is Cash, Card, UPI, Net banking or Other; `accountId` links to Accounts. `refundFrom` names who will pay it back; `refundStatus` is Pending or Received. `status` is Review (from SMS) or Confirmed. |
| Bank_SMS | Append-only raw rows from the tracker app, deduplicated by its ID. |
| Projects, Project_Tasks | Project `status` is the board column: New, In progress, On hold or Done; 3.0's Active is shown as In progress. Task `stage` is To do, Doing or Done, kept in step with `done`. |
| Ideas | Long-term project ideas. `startIdeaAsProject` creates a project. |
| Weight_Log, Food_Log | Weigh-ins, and optional per-item food numbers. |
| Food_Days | One row per date (ID `fday_YYYYMMDD`): free-text notes plus the day's calories and protein. Typed totals win over item sums. |
| Affirmations | Text plus a favourite flag. The daily one rotates through favourites, or through all if none are starred. |
| Settings | Key/JSON value: budgets by month, health targets, nightly reminder, time zone. |
| Activity_Log | Append-only history of changes. |

## Key behaviours

* **Routine changes keep history:** a new plan starts on a date. Days before it still show the old plan and its check-ins.
* **Budget carry-forward:** a month without its own budget uses the latest earlier one.
* **Categorising spends:** the payee's last confirmed category wins, then known names such as Swiggy or Uber. Otherwise it stays blank for review. Changing a category counts as reviewing the spend.
* **Project status:** Overdue once the goal date has passed. Behind when progress trails the share of time used by more than 20 points, or a task is overdue.

## Limits

* Apps Script calls take 1–3 seconds; the app stays usable meanwhile.
* There's no push notification, so the nightly reminder is a Google Calendar event plus an email.
* Sheets is comfortable up to tens of thousands of rows.
