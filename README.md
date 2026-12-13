# Plan My Week

A minimalist weekly planner and habit tracker for workout, learning a new skill, work, tech learning and reading.
See your whole week at a glance, focus on one day, and go as deep as you need:
**week → day → block → exercises → sets (kg × reps)**.

**Live app:** https://ienouali.github.io/plan-my-week/

Built with Vue 3, TypeScript and [`@storage-persist/vue`](https://github.com/ienouali/react-storage-persist),
my own storage library. This app is its first real-world user.

## Features

- **Day view**: one day in focus, with every block's tasks, exercises and sets open inline.
  Finishing a block folds it away so you see what's left.
- **Week view**: all 7 days on one screen. One tap marks a block done and it turns green.
- **Drill-down**: blocks hold tasks or exercises, and exercises hold sets with kg, reps and a target.
  Last week's numbers show as hints.
- **Statuses**: Done, Minimum (the bad-day version) and Skipped.
- **Editing**: add, rename, reorder, delete or copy blocks to other days, and add tasks, exercises and sets.
- **New week**: copies the last week, keeps your weights and clears the ticks.
- **Weekly review**: four questions to close each week.
- **Stats**: week completion, streaks, pages read, skill practice minutes, sets and volume, per-day and
  per-area bars, a trend across weeks and lift progress.
- **Themes**: an eye-care light theme with warm paper tones, a soft dark theme, or follow the system.
- **Private by design**: no account, no server, no cloud. Your data stays on your device.

## Your data

Data is saved in your browser's local storage, on the device you use, and never leaves it.

- **Export backup (JSON)** in the `•••` menu saves everything to a file.
- **Import backup…** replaces the data on this device with a backup file. The file is checked first.
- **Export for Excel (CSV)** gives one row per set or task.

**Phone and computer:** export on one device at the end of the week, move the file (AirDrop, Files)
and import it on the other. Each device keeps its own copy until you import.

> Clearing the browser's site data also deletes the planner data, so export a backup regularly.

## Run it

Requires Node 18 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5173. On first run the app creates a 2-week starter plan, beginning this week
(or next week if today is Sunday).

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm test` | Unit and integration tests (Vitest) |
| `npm run build` | Typecheck and production build in `dist/` |
| `npm run check` | Typecheck, tests and build, as CI runs them |

Every push to `main` runs `npm run check` on GitHub Actions and deploys the app to GitHub Pages.

## Project structure

```
src/
  types.ts             data model (Week → Day → Block → Item → Set)
  seed.ts              the 2-week starter plan
  planner.ts           app state on top of storage-persist, plus all actions
  stats.ts             pure functions for the stats page
  backup.ts            JSON export/import with validation, CSV export
  theme.ts             light / dark / auto theme
  components/
    DayView.vue        one day, details inline
    WeekView.vue       the 7-day grid
    BlockPanel.vue     side panel for a block (week view)
    BlockDetails.vue   tasks, exercises, sets and editing, shared by both views
    ReviewSection.vue  the weekly review
    StatsView.vue      charts and numbers
tests/                 Vitest tests, including the planner running on the real library
```

## License

[MIT](LICENSE)
