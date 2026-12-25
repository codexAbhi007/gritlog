# ADR-0003: Optional Authentication & Privacy-Separated Cloud Sync

- **Status:** Accepted
- **Date:** 2026-12-25

## Context
Users strongly dislike forced sign-up walls just to log a workout or track calories, yet advanced users eventually want cloud backup, cross-device access, and a shareable progress view on the web (`apps/web` hosted on Vercel).

## Decision
Treat authentication, private cloud backup, and public web visibility as **three decoupled opt-ins**:
1. Core app works indefinitely in local guest mode.
2. Optional sign-in binds the existing local workspace ID to a cloud account without data loss.
3. Public web progress sharing requires an explicit secondary opt-in (private by default).

## Consequences
- **Pros:** Highest possible day-1 activation, strong user trust and data ownership, clean GDPR/privacy posture.
- **Cons:** Requires thoughtful guest-to-account merge semantics and idempotent batch uploads when cloud sync ships.
