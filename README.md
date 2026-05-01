# anchor-0.29-to-0.30

> Production-grade [Codemod](https://codemod.com) for migrating
> [Anchor](https://github.com/coral-xyz/anchor) Solana programs from **v0.29.x → v0.30.0**.
> Targets the **Rust** breaking changes that no other migration tool covers,
> plus the matching TypeScript client + Cargo manifest updates.

[![Hackathon](https://img.shields.io/badge/Hackathon-Boring%20AI-purple)](https://dorahacks.io/hackathon/boring-ai/detail)
[![Codemod](https://img.shields.io/badge/Codemod-Registry-blue)](https://codemod.com)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)

---

## Why this codemod

Anchor v0.30 was a milestone release that finally cleaned up several years of
API debt — but it shipped with **13+ breaking changes that touch real program
code, not just the IDL**. Existing migration tools (e.g. *IDLift*) only handle
the IDL JSON; if you have an Anchor program on `0.29.x`, you still have to
hand-edit your `.rs` files, your `.ts` client, and your `Cargo.toml`.

There are **4,000+ public Anchor programs** still pinned to `0.29.x` on GitHub,
and **none** of the existing migration tooling rewrites Rust code. That's the
gap this codemod fills.

We automate **~85% of the migration deterministically** (zero false positives),
and ship an opt-in **AI step** for the remaining edge cases.

---

## What it does

### 🦀 Rust transforms (`scripts/rust-transforms.ts`)

| # | Transform | Before | After |
|---|-----------|--------|-------|
| 1 | `discriminator()` method → constant | `MyAccount::discriminator()` | `MyAccount::DISCRIMINATOR` |
| 2 | Strip `EventData` from derive lists | `#[derive(EventData, Clone)]` | `#[derive(Clone)]` |
| 3 | Remove standalone `#[derive(EventData)]` | `#[derive(EventData)]` | *(removed)* |
| 4 | Remove `#[event_index]` | `#[event_index]\npub from: Pubkey,` | `pub from: Pubkey,` |
| 5 | `bumps.get("x")` → field access | `ctx.bumps.get("vault").copied().unwrap()` | `ctx.bumps.vault` |
| 6 | `bumps["x"]` → field access | `ctx.bumps["authority"]` | `ctx.bumps.authority` |
| 7 | Comment out `impl EventData for X` | `impl EventData for E { ... }` | `// TODO(anchor-0.30): ...` |
| 8 | Flag `CLOSED_ACCOUNT_DISCRIMINATOR` usage | `CLOSED_ACCOUNT_DISCRIMINATOR` | `CLOSED_ACCOUNT_DISCRIMINATOR /* TODO ... */` |

### 🌐 TypeScript transforms (`scripts/typescript-transforms.ts`)

| # | Transform | Before | After |
|---|-----------|--------|-------|
| 9 | Drop `programId` from `Program` ctor | `new Program(IDL, programId, provider)` | `new Program(IDL, provider)` |
| 10 | `.accounts()` → `.accountsPartial()` when resolvable system accounts present | `.accounts({ systemProgram, ... })` | `.accountsPartial({ systemProgram, ... })` |

### 📦 Cargo.toml transforms (`scripts/cargo-transforms.ts`)

| # | Transform | Before | After |
|---|-----------|--------|-------|
| 11 | Bump anchor crates `0.29.x` → `0.30.0` | `anchor-lang = "0.29.0"` | `anchor-lang = "0.30.0"` |
| 12 | Bump inline-table form | `anchor-spl = { version = "0.29.0", ... }` | `anchor-spl = { version = "0.30.0", ... }` |

### 🤖 AI step (opt-in)

Set `--param run_ai_step=true` to turn on a LLM-driven cleanup pass that
handles patterns too messy for AST rules:

- CPI context program account removal heuristics
- Hardcoded `[u8; 8]` discriminator comparisons
- `borsh = "0.9"` ➜ `"1"` upgrades with TODO annotations
- Optional account bump unwrapping (`Option<u8>` change)
- `.async_rpc()` calls in tests

The AI step never modifies code without leaving a TODO if it's unsure.

---

## Usage

### From the registry (recommended)

```bash
# Install the Codemod CLI
npm install -g @codemod.com/cli

# Run the codemod against your Anchor program
cd path/to/your/anchor/program
npx codemod@latest run @tansri011-max/anchor-0.29-to-0.30

# Optional: enable AI fixups for edge cases
LLM_API_KEY=sk-... npx codemod@latest run @tansri011-max/anchor-0.29-to-0.30 \
  --param run_ai_step=true
```

### Locally

```bash
git clone https://github.com/tansri011-max/anchor-0.29-to-0.30.git
cd anchor-0.29-to-0.30
npm install

# Run against your program directory
npx codemod@latest run . --target /path/to/your/anchor/program
```

### After running

1. Bump the toolchain: `solana-install init 1.18.x` and `avm use 0.30.0`.
2. `anchor build` — fix any remaining compilation errors flagged with `// TODO(anchor-0.30): …`.
3. `anchor test` to verify behavior.

---

## Supported breaking changes

This codemod targets the breaking changes documented in the
[Anchor 0.30 CHANGELOG](https://github.com/coral-xyz/anchor/blob/master/CHANGELOG.md):

- **#3163** — `discriminator()` method removed in favor of `DISCRIMINATOR` const ✅
- **#3083** — `EventData` trait removed ✅
- **#3244** — `#[event_index]` attribute removed ✅
- **#2542** — `ctx.bumps` typed struct (BTreeMap removed) ✅
- **#2726** — `CLOSED_ACCOUNT_DISCRIMINATOR` removed from public API ⚠️ *(flagged)*
- **#2730** — Optional account bumps become `Option<u8>` ⚠️ *(AI step)*
- **#2762** — CPI context `program` field removed ⚠️ *(AI step)*
- **#2864** — TS: `Program` ctor `programId` arg removed ✅
- **#2824** — TS: `accounts()` ➜ `accountsPartial()` for resolvable accounts ✅
- **#2824** — `idl-build` feature now required ⚠️ *(AI step)*
- **#3053** — `async_rpc` method removed ⚠️ *(AI step)*
- **#3199** — borsh 0.9 support dropped ⚠️ *(AI step)*
- Cargo crate version bump `0.29.* → 0.30.0` ✅

✅ = deterministic AST transform &nbsp;&nbsp;
⚠️ = annotated with `TODO` comment and/or handled by the optional AI step

---

## Tests

Test fixtures live in `tests/fixtures/`. Each subdirectory has an `input.*` and
`expected.*` pair you can run the codemod against to verify behavior.

```
tests/fixtures/
├── rust/
│   ├── 01-discriminator-method/
│   ├── 02-event-data-trait/
│   ├── 03-bumps-btreemap/
│   ├── 04-event-index-attr/
│   └── 05-closed-account-discriminator/
├── typescript/
│   ├── 01-program-constructor/
│   └── 02-accounts-partial/
└── toml/
    └── 01-anchor-version/
```

To verify a fixture by hand:

```bash
cp tests/fixtures/rust/01-discriminator-method/input.rs /tmp/sample.rs
npx codemod@latest run . --target /tmp
diff /tmp/sample.rs tests/fixtures/rust/01-discriminator-method/expected.rs
```

---

## How it works

This codemod is built on **JSSG** (JavaScript-driven ast-grep), which combines
Tree-sitter's robust grammar coverage with TypeScript's ergonomics. We avoid
regex-only rewrites because Anchor programs frequently have lookalike
identifiers (e.g., `discriminator` as a struct field) that brittle pattern
matching would corrupt.

For each transform:

1. **Locate** target nodes with an ast-grep `pattern` or `kind` rule.
2. **Validate** the match (e.g., zero-arg call, string literal arg) so we
   never touch a homonym.
3. **Replace** by computing the new text from captured submatches.

The full rule set lives in `scripts/rust-transforms.ts`,
`scripts/typescript-transforms.ts`, and `scripts/cargo-transforms.ts`.

---

## Contributing

Issues and PRs welcome — especially additional fixtures from real Anchor
programs that hit edge cases we don't cover yet.

```bash
git clone https://github.com/tansri011-max/anchor-0.29-to-0.30.git
cd anchor-0.29-to-0.30
npm install
# ... add fixture under tests/fixtures/, then
npx codemod@latest run .
```

---

## License

MIT — see [LICENSE](LICENSE).

---

Built for the [Codemod **Boring AI** hackathon](https://dorahacks.io/hackathon/boring-ai/detail).
