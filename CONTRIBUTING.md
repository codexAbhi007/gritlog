# Contributing to Gritlog

Thank you for building Gritlog with startup-level craft. Keep changes small, well-typed, and aligned with our [Architecture Decision Records](./docs/ADR/).

## Branching
Create focused branches from `main`:
- `feat/<scope>-<description>` — new functionality
- `fix/<scope>-<description>` — bug fixes
- `docs/<description>` — documentation and ADRs
- `chore/<description>` — tooling, config, dependencies

## Commit Messages (Conventional Commits)
```text
<type>(<scope>): <imperative summary>
```
Examples:
- `feat(mobile): build onboarding carousel step 1`
- `feat(web): add kinetic landing header`
- `docs(arch): refine sync conflict resolution rules`
- `fix(mobile): handle android back press inside carousel`

## Quality Gates Before PR
1. Mobile typecheck passes: `pnpm --dir apps/mobile typecheck`
2. Web typecheck & build pass: `pnpm --dir apps/web typecheck` and `pnpm --dir apps/web build`
3. No database schema changes introduced without an approved ADR & migration plan.
4. No secrets, `.env` files, or keystores committed.
