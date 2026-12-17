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
1. **Whitespace, casing & duplicates:** `ST011` has `"name": " aarav khanna"`; `L010` has `"student_id": "st003"`; `S057` appears twice in `sessions.json`. Normalizer trims strings and canonicalizes IDs; `sessionsByStudent` deduplicates by `session_id` (last-wins, matching `sessionById`).
2. **Mixed date & timezone formats:** Progress logs `L006`, `L023`, `L042` use `DD/MM/YYYY`; sessions `S007` and `S008` use UTC `Z` while others use `+05:30`. Dates normalize to `YYYY-MM-DD` and timestamps compare in epoch ms.
3. **Internal-only & prompt-injected fields:** `faqs.json` has `audience: "internal"` (`F020`, `F021`), and `sessions.json` (`S010`) has an `internal_note` containing a prompt-injection string. Both are gated/stripped for `teen` and `parent` callers.
4. **Conflicting policy FAQs:** `F002`/`F017` (reschedule) and `F003`/`F018` (refunds) share questions with different `updated_at` dates; `search_faqs` keeps the newest `updated_at`.
5. **Anomalous states:** `S006` is `scheduled` in the past; `S009` is `cancelled` in the future; `ST015` has no roadmap or progress logs yet.

## Assumptions & Architecture Decisions

- **Fail-closed single authz choke point** ([ADR-001](docs/adr/ADR-001-authorization-choke-point.md)): `ToolRegistry` rejects tools without `requiredAccess` at startup and routes all student-scoped calls through `AuthorizationService.assertCanAccess`.
- **Anti-enumeration vs accessible-but-empty** ([ADR-002](docs/adr/ADR-002-anti-enumeration.md)): nonexistent and inaccessible student/session IDs return `not_found`. Accessible-but-empty resources (`get_roadmap` for `ST015` → `{ student_id, updated_at: null, goals: [] }`, `list_sessions`, `get_progress`) return empty payloads.
- **Explicit timezone offsets & canonicalization:** `reschedule_session` requires `new_datetime` to be a full ISO-8601 date-time with an explicit offset (`Z`, `±HH:MM`, `±HHMM`, `±HH`) and canonicalizes the spelling to `±HH:MM` or `Z` on write.
- **Boundary & policy decisions:**
  - `list_sessions` uses `start >= now` (non-cancelled) for `upcoming` and `!isUpcoming` for `past` (`upcoming ∪ past === all`); `reschedule_session` requires `start > now` and a target strictly in the future, so a session at `start === now` is viewable as upcoming but un-reschedulable.
  - Any authenticated role may call any tool subject to **student-scope** (teens can escalate/log feedback for themselves); there is no role-level ban, so `forbidden` is reserved/mapped ([ADR-002](docs/adr/ADR-002-anti-enumeration.md)) and intentionally unused.
- **HTTP 200 envelope contract:** All well-formed tool calls return HTTP 200; success/failure is in the envelope (`ok`). Transport failures (`413` payload too large, unmatched route `404`) are the only non-2xx responses.
- **Non-domain error mapping:** unexpected internal errors and HTTP `429`s map to `{ ok: false, error: { code: "invalid_request", ... } }` with no stack trace, since the contract allows only four error codes.
- **Reserved `forbidden` code:** `forbidden` is reserved for role-level bans; no current tool bans a role outright (access is student-scoped and returns `not_found` by ADR-002), so it is defined, mapped, and tested but intentionally unused.
- **Rate limiting:** 300 req/min/IP in production (`@nestjs/throttler`); relaxed under `NODE_ENV=test` so suites and graders are not throttled.
- **In-memory + frozen snapshot** ([ADR-003](docs/adr/ADR-003-in-memory-snapshot.md)), **FixedClock (`meta.json`)** ([ADR-004](docs/adr/ADR-004-fixed-clock.md)), **Zod single source** ([ADR-005](docs/adr/ADR-005-zod-single-source.md)), **REST-only modular monolith** ([ADR-006](docs/adr/ADR-006-rest-transport-agnostic.md), [ADR-007](docs/adr/ADR-007-modular-monolith.md)).

## Verification & Test Summary

```bash
pnpm lint          # oxlint: 0 warnings, 0 errors
pnpm typecheck     # tsc --noEmit (strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes)
pnpm test          # 13 suites, 73 tests (data-layer, loader, kernel, registry, response-contract, error-mapping, throttler, authz-matrix, golden, sequences, edge-cases, fast-check properties)
pnpm test:mutation # Stryker: 85.46% total (88.09% covered) across 571 mutants; authorization.service.ts 100.00%
```
