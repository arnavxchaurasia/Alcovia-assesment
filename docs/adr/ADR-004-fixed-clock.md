# ADR-004: FixedClock Sourced from `meta.json`

## Status
Accepted

## Context
`meta.json` defines `"now": "2026-12-21T10:00:00+05:30"`. Using the system clock (`new Date()`) would break `upcoming`/`past` session classification and future-only reschedule validation.

## Decision
Inject a `Clock` port (`FixedClock`) initialized from `meta.json` everywhere time is needed. Handlers never call `new Date()` or `Date.now()`.

## Consequences
- Deterministic `list_sessions`, `reschedule_session`, and `actions_log.jsonl` timestamps.
- Trivial to swap for a `SystemClock` in production.
