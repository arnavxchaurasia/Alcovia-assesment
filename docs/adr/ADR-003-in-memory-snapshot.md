# ADR-003: In-Memory Store with Frozen Pristine Snapshot Reset

## Status
Accepted

## Context
The service must support fast `POST /reset` to restore the original dataset and clear `actions_log.jsonl` between test runs without external infrastructure.

## Decision
Load and normalize `data/*.json` once at startup into a deeply frozen `LoadedDataset` snapshot, and maintain a mutable `IndexedStore` for O(1) lookups. `POST /reset` deep-clones the frozen snapshot back into the active store and truncates `actions_log.jsonl` under the action mutex.

## Consequences
- Zero external DB dependencies; one-command startup (`pnpm install && pnpm start`).
- Hexagonal repository ports (`src/domain/ports/repositories.port.ts`) allow swapping in Postgres later without changing tool handlers.
- Rejected for v1: SQLite/Postgres persistence, distributed caching.
