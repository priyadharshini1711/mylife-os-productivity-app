# MyLife OS

A personal app for your phone and laptop, with nine sections:

| Section | What it's for |
|---|---|
| **Today** | The day's routine checklist, personal to-dos and technical to-dos. Unfinished to-dos carry forward until done. |
| **Routines** | Routine plans with start dates, such as this month's ten things and a changed set from January. Copy a plan, edit it, and keep your history. |
| **Goals** | Short-term and long-term goals with target dates and progress. |
| **Money** | A daily log of what you spent and what came in: amount, what it was for, category, cash, card, UPI or net banking, and which account or card. Mark an expense as refundable from Office, Father or anyone, and track what you're owed. Monthly budget split by category, with month totals, average spend a day, and splits by category, payment method and account. Bank-message spends wait for review. |
| **Buy List** | Short-term and long-term lists of things to buy. Mark one bought and record it as a spend. |
| **Projects** | A board of projects in New, In progress and Done. Each project's tasks have their own To do, Doing and Done board. Start a project from an idea; ideas are a simple list. |
| **Health** | Short- and long-term weight goals with a trend. A daily food journal in plain words, with a Copy for Claude button for working out calories and protein, then the day's totals. |
| **Affirmations** | Your affirmations. One shows on Today each day, with starred ones first. |
| **Settings** | Nightly reminder, spend categories, bank message connection. |

**Your data lives in a Google Sheet you own.** The app is a static website (a React PWA) talking to a small Google Apps Script backend in your account.

```
React PWA  →  Google Apps Script web app  →  Google Sheets
SMS Money Tracker (Android)  ↗
```

**Upgrading from an earlier version?** Follow [docs/FRESH-START.md](docs/FRESH-START.md). It erases the old data, as you asked.

## Bank messages

The Android app in [`sms-money-tracker/`](sms-money-tracker/) reads your bank SMS. This backend accepts its uploads directly:

1. Run `createSmsSecret` in Apps Script and copy the phrase from the log.
2. Enter your MyLife web app URL and that phrase in the tracker app.

Every message is kept in the `Bank_SMS` tab. Each debit becomes a spend in **Money → To review**. Credits are stored but not counted as spending.

## Try it locally

No Google account is needed. This runs the real backend code against an emulated sheet in `.dev-data/`.

```bash
npm install
```
```bash
npm run seed
```
```bash
npm run dev:api
```
```bash
npm run dev
```

Open <http://127.0.0.1:5173> and connect with URL `http://127.0.0.1:8787` and access key `dev-key`. That key only works against the local emulator.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` / `npm run dev:api` | Frontend and local API |
| `npm run seed` | Sample data in the local emulator |
| `npm test` | Backend tests |
| `npm run build` | Production website in `dist/` |
| `npm run bundle:backend` | One-file backend in `dist-backend/` |

## Docs

[Deployment](docs/DEPLOYMENT.md) · [Fresh start](docs/FRESH-START.md) · [Architecture](docs/ARCHITECTURE.md) · [API](docs/API.md) · [Testing](docs/TESTING.md) · [Troubleshooting](docs/TROUBLESHOOTING.md)

## Your data

The spreadsheet is yours: open, edit, export or delete it whenever you like. It's never shared. Every request must carry your access key, and only a salted hash of that key is stored. Deletes are soft, and the logs are only ever added to.
"# mylife-os-productivity-app" 
