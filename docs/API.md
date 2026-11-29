# API reference

One endpoint: `POST <web app URL>` with body `{ action, payload, requestId, auth: { key } }`, sent as `text/plain` to avoid a CORS preflight.

The response is `{ ok, data, error: { code, message, details }, meta }`.

Error codes: `UNAUTHORIZED`, `RATE_LIMITED`, `VALIDATION`, `NOT_FOUND`, `CONFLICT`, `BUSY`, `UNKNOWN_ACTION`, `NOT_SET_UP`, `INTERNAL`.

Every write holds a script lock and is validated on the server. A repeated `requestId` is applied once. Updates take `{ id, changes, expectedUpdatedAt }` and return `CONFLICT` if the record changed in the meantime.

| Area | Actions |
|---|---|
| Read | `ping`, `bootstrap` (every table plus settings) |
| Routines | `createRoutinePlan` (`name`, `startDate`, optional `copyFromPlanId`), `updateRoutinePlan`, `deleteRoutinePlan`, `createRoutineItem` (`planId`, `name`, `days`, `time`), `updateRoutineItem`, `deleteRoutineItem`, `logRoutine` (`itemId`, `date`, `status`) |
| To-dos | `createTodo` (`title`, `list`, `date`), `updateTodo`, `setTodoDone` (`id`, `done`), `deleteTodo` |
| Goals | `createGoal`, `updateGoal`, `deleteGoal` |
| Buy list | `createBuyItem`, `updateBuyItem`, `deleteBuyItem`, `markBought` (`id`, `recordSpend`, `amount`, `categoryId`) |
| Money | `createSpend` (`type`, `amount`, `merchant`, `categoryId`, `method`, `accountId`, `date`), `updateSpend`, `deleteSpend`, `confirmSpends` (`ids`), `createCategory` (`name`, `domain`), `updateCategory`, `deleteCategory`, `createAccount` (`name`, `type`), `updateAccount`, `deleteAccount`, `markRefundsReceived` (`ids`) |
| Projects | `createProject`, `updateProject`, `deleteProject`, `createProjectTask`, `updateProjectTask`, `setProjectTaskStage` (`id`, `stage`), `setProjectTaskDone`, `deleteProjectTask`, `createIdea`, `updateIdea`, `deleteIdea`, `startIdeaAsProject` |
| Health | `logWeight`, `updateWeight`, `deleteWeight`, `saveFoodDay` (`date`, `notes`, `calories`, `protein`), `createFood`, `updateFood`, `deleteFood` |
| Affirmations | `createAffirmation`, `updateAffirmation`, `deleteAffirmation` |
| Settings | `updateSettings` (`values`) |
| Other | `batch` (`ops[]`, up to 50 writes under one lock) |

## SMS Money Tracker protocol

The phone app posts JSON without an `action` field:

* `{ secret, ping: true }` returns `{ ok: true, message: 'pong' }`.
* `{ secret, rows: [{ id, receivedAt, sender, type, amount, mode, account, counterparty, reference, balance, raw }] }` returns `{ ok: true, added, skipped }`.
* On failure it returns `{ ok: false, error }`.

Rows go to `Bank_SMS`, deduplicated by `id`. Rows with `type` `Debit` and an amount become spends with status `Review`. The secret is created by `createSmsSecret`, and it can only add rows.

## Functions to run in the Apps Script editor

`setup`, `selfTest`, `eraseAllDataAndStartFresh`, `createSmsSecret`, `rotateAccessKey`, `configureGoogleSignIn`, and `dailyJob` (run hourly by a trigger). None of these can be called through the API.
