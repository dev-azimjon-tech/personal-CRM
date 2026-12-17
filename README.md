# Personal CRM for macOS

A private, offline-first personal productivity and life management desktop application built for macOS using **Electron**, **SQLite (`better-sqlite3`)**, **HTML5**, **CSS3**, **Vanilla JavaScript**, and **Chart.js**.

## Features

- **Dashboard**: Real-time overview of today's tasks, overdue alerts, active goals, projects & milestones, daily habits, study hours, monthly finances, recent activity, and quick actions.
- **Goals Management**: Long-term goals with categories, priorities, target dates, progress tracking, milestones, and linked projects & tasks.
- **Task Management**: Views for *Inbox*, *Today*, *Upcoming*, *Overdue*, *Completed*, and *All Tasks*; subtasks, priorities, filters, sorting, and recurring tasks (*daily*, *weekly*, *monthly*).
- **Project Management**: Project cards and detail views with *Overview*, *Tasks*, *Milestones*, and *Notes*, plus automatic task-based progress calculation or manual override.
- **Learning & Skills**: Track skills, courses/resources (with external & certificate links), and study sessions with weekly/monthly/total study hour analytics.
- **Finance Management**: Income & expense ledger, monthly & category budgets, savings goals, and Chart.js visualizations (spending by category & 6-month trend).
- **Knowledge & Notes**: Categorized notes with tags, pinning, saved URLs, and a clean Markdown editor & preview.
- **Habits & Personal Journal**: Daily/weekly habit tracker with interactive 14-day grid, streak tracking, duplicate-safe completion records, and a structured daily journal.
- **Global Search (`⌘K`)**: Instant command-palette search across tasks, goals, projects, notes, learning resources, and skills.
- **macOS Native Experience & Security**: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, native menus, Light/Dark themes, window geometry persistence, SQLite stored in `app.getPath('userData')`, online SQLite backup & restore, JSON export & import.

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `⌘N` | New Task |
| `⌘K` | Global Search |
| `⌘1` – `⌘8` | Switch between workspace sections |
| `⌘,` | Settings & Data Management |
| `⌘⇧D` | Toggle Light / Dark Mode |

## Development Setup

```bash
# Install dependencies
npm install

# Rebuild native SQLite module for Electron (if needed)
npm run rebuild

# Launch the application
npm start
```

## Running Tests

```bash
# Run database, persistence, and logic tests
npm test

# Run Electron end-to-end smoke test
ELECTRON_RUN_AS_NODE= ./node_modules/.bin/electron tests/e2e-runner.js
```

## Building the macOS `.app` and `.dmg`

```bash
npm run dist
```

Outputs are generated in `dist/` (including `dist/mac-arm64/Personal CRM.app` and `dist/Personal CRM-1.0.0-arm64.dmg`).
