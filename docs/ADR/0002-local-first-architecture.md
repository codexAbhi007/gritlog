# ADR-0002: Local-First Architecture & Deferred Database Schema

- **Status:** Accepted
- **Date:** 2026-12-25

## Context
Gym and nutrition logging happens in low-connectivity environments (basements, concrete gyms, travel). Early apps often over-invest in backend authentication and rigid cloud schemas before validating the core logging UX, creating friction and slowing iteration.

## Decision
1. **Local-first by default:** On-device storage is the primary source of truth. No network connection or account is required to use core features.
2. **Schema deferred intentionally:** No SQL DDL, Prisma, Drizzle, or migration files are created during foundation setup. Instead, [ARCHITECTURE.md](../ARCHITECTURE.md#6-universal-data-model-principles-schema-blueprint--no-ddl-yet) locks universal invariants (UUIDv7/ULID IDs, canonical SI units, dual timestamps, tombstones, revision metadata, snapshot isolation) before the first schema PR.

## Consequences
- **Pros:** Instant < 50 ms logging UX, zero backend hosting cost during MVP, clean privacy story, clean future migration to cloud Postgres without rewriting business logic.
- **Cons:** Multi-device sync is deferred until the local data schema and outbox sync protocol are finalized.
