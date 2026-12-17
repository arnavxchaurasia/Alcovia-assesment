# Alcovia Tool Layer

Production-grade, fail-closed HTTP tool layer for the Alcovia AI assistant, built with **TypeScript (strict)**, **NestJS (Fastify)**, and **Zod**.

## Quick Start

```bash
pnpm install && pnpm start
```

Development mode: `pnpm dev` · Default port: `3000` (`PORT`, `DATA_DIR`, `LOG_DIR` configurable via env).

Endpoints:
- `GET /health` — liveness check (`{ "status": "ok" }`)
- `GET /tools` — list of 8 tools with model-facing descriptions and JSON Schemas
- `POST /tools/:name` — execute a tool with `{ caller_id, role, args }`
- `POST /reset` — restore pristine dataset snapshot and truncate `actions_log.jsonl`

## What I Found in the Data

Inspecting `data/*.json` before coding revealed several operational data hazards (details in [docs/DATA-FINDINGS.md](docs/DATA-FINDINGS.md)):
1. **Whitespace & casing:** `ST011` has `"name": " aarav khanna"` (leading space, lowercase); `L010` in `progress_logs.json` has `"student_id": "st003"`. Normalizer trims strings and canonicalizes IDs to uppercase.
2. **Mixed date & timezone formats:** Progress logs `L006`, `L023`, `L042` use `DD/MM/YYYY` instead of `YYYY-MM-DD`; sessions `S007` and `S008` use UTC `Z` while others use `+05:30`. Dates are normalized at load and timestamps compared in epoch milliseconds.
3. **Internal-only & prompt-injected fields:** `faqs.json` has `audience: "internal"` entries (`F020`, `F021`), and `sessions.json` (`S010`) contains an `internal_note` with an embedded prompt-injection string. Both are stripped/blocked for `teen` and `parent` callers.
4. **Conflicting policy FAQs:** `F002`/`F017` (reschedule) and `F003`/`F018` (refunds) share identical questions with different `updated_at` dates; `search_faqs` deduplicates by question keeping the newest `updated_at`.
5. **Anomalous session & student states:** `S006` is `scheduled` in the past; `S009` is `cancelled` in the future; `ST015` has no roadmap or progress logs yet.

## Assumptions & Architecture Decisions

- **Fail-closed single authz choke point** ([ADR-001](docs/adr/ADR-001-authorization-choke-point.md)): `ToolRegistry` rejects any tool without `requiredAccess` at startup and funnels all student-scoped tools through `AuthorizationService.assertCanAccess`.
- **Anti-enumeration (`not_found` over `forbidden`)** ([ADR-002](docs/adr/ADR-002-anti-enumeration.md)): nonexistent and inaccessible student/session IDs both return `not_found`.
- **In-memory + frozen snapshot** ([ADR-003](docs/adr/ADR-003-in-memory-snapshot.md)): hexagonal repository ports allow a clean Postgres swap later; `POST /reset` restores the frozen snapshot and truncates `actions_log.jsonl` behind an async mutex.
- **Deterministic clock & IDs** ([ADR-004](docs/adr/ADR-004-fixed-clock.md)): all time reads come from `FixedClock(meta.json)` (`2026-12-21T10:00:00+05:30`), never `new Date()`.
- **Zod single source of truth** ([ADR-005](docs/adr/ADR-005-zod-single-source.md)): `.strict()` Zod schemas drive both runtime validation and `GET /tools` JSON Schema.
- **REST-only modular monolith** ([ADR-006](docs/adr/ADR-006-rest-transport-agnostic.md), [ADR-007](docs/adr/ADR-007-modular-monolith.md)): no DB, UI, GraphQL/gRPC, or external calls in v1. Full assumptions in [docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md).

## Verification & Test Summary

```bash
pnpm lint          # oxlint: 0 warnings, 0 errors
pnpm typecheck     # tsc --noEmit (strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes)
pnpm test          # 7 suites, 43 tests (data-layer, kernel, registry, authz-matrix, golden, sequences/adversarial, health)
pnpm test:mutation # Stryker: 78.12% total (83.24% covered) across 585 mutants; authz 85.94%
```
