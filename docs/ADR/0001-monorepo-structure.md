# ADR-0001: Single Git Repo with Independent App Toolchains

- **Status:** Accepted
- **Date:** 2026-12-25

## Context
Gritlog ships two distinct clients:
1. `apps/mobile`: React Native with Expo (Android-first)
2. `apps/web`: Next.js (latest stable, App Router)

React Native / Expo pins a React runtime aligned with Hermes and native modules, whereas Next.js latest tracks cutting-edge React Server Components APIs. Hoisting both into a single flat `node_modules` tree frequently causes subtle Metro resolution failures, duplicate React hook errors, or build regressions.

## Decision
Keep both apps inside **one Git monorepo** (`gritlog`) for unified documentation, design tokens, ADRs, and atomic cross-platform planning — while keeping `apps/mobile` and `apps/web` as **independently installed projects** with separate `package.json` and lockfiles.

## Consequences
- **Pros:** Zero Metro/Next.js React version collisions, trivial Vercel root-directory deployment (`apps/web`), trivial EAS builds (`apps/mobile`), one source of truth for docs.
- **Cons:** Shared code (e.g., pure TypeScript domain logic) is extracted later into a lightweight `packages/domain` package only once duplicated logic justifies build tooling.
