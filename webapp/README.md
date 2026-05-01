# AnchorMigrate — Web App

Live migration playground for the Anchor v0.29 → v0.30 codemod.

## Features

- **Split-pane editor** — paste old code, get migrated code instantly
- **Rust mode** — 6 breaking changes automated
- **TypeScript mode** — 2 breaking changes automated
- **Diff view** — see exactly what changed (green = added, red = removed)
- **Migration history** — all past migrations saved to SQLite
- **Dark/light mode** — developer-first dark theme by default

## Running locally

```bash
npm install
npm run dev
```

Opens at http://localhost:5000

## Stack

- Express + Vite + React + Tailwind CSS
- Drizzle ORM + SQLite (better-sqlite3)
- shadcn/ui components

## Transforms covered

### Rust
1. `Type::discriminator()` → `Type::DISCRIMINATOR`
2. `EventData` removed from `#[derive(...)]`
3. `#[event_index]` attributes removed
4. `ctx.bumps.get("name").unwrap()` → `ctx.bumps.name`
5. `ctx.bumps.get("name").copied().unwrap()` → `ctx.bumps.name`
6. `ctx.bumps["name"]` → `ctx.bumps.name`

### TypeScript
1. `new Program(IDL, programId, provider)` → `new Program(IDL, provider)`
2. `.accounts({...})` → `.accountsPartial({...})`
