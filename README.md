# Alcovia Tool Layer

Production-grade, fail-closed HTTP tool layer for the Alcovia AI assistant, built with **TypeScript (strict)**, **NestJS (Fastify)**, and **Zod**.

## Quick Start

```bash
pnpm install && pnpm start
```

Development: `pnpm dev` · Default port: `3000` (`PORT`, `DATA_DIR`, `LOG_DIR` via env).
Endpoints: `GET /health` · `GET /tools` (8 schemas) · `POST /tools/:name` · `POST /reset`.
See [docs/EXAMPLES.md](docs/EXAMPLES.md) for runnable `curl` examples and [api/alcovia.postman_collection.json](api/alcovia.postman_collection.json) (`pnpm test:api` via Newman).

## Testing Strategy & Verification

1. **Unit & data-layer** (`data-layer`, `loader`, `kernel`, `error-mapping`): validates fail-loud Zod dataset loading, `FixedClock`, ID normalization, and error-to-envelope mapping.
2. **In-process API & Authz matrix** (`authz-matrix`, `registry`, `response-contract`, `throttler`, `edge-cases`, `tools-and-sequences`): tests every `role × {own, other, nonexistent}` cell, HTTP-200 envelope totality, and `actions_log.jsonl` + `/reset` sequences.
3. **Contract / golden** (`golden.spec.ts`): exact-matches all 8 examples in `data/sample_calls.json`.
4. **Property-based** (`properties.spec.ts` via `fast-check`): verifies zero cross-tenant leaks and valid envelopes over randomized inputs.
5. **Black-box E2E** (`pnpm test:e2e`): spawns the built `node dist/main.js` on an ephemeral port and verifies real HTTP sockets, persistence, and `/reset`.
6. **Mutation & CI** (`pnpm test:mutation`, GitHub Actions on Node 20 & 22): proves test assertions catch real logic bugs rather than just executing lines. See [docs/PERF.md](docs/PERF.md) for k6 load smoke and [docs/TESTING.md](docs/TESTING.md) for layers deliberately omitted (Playwright, Pact, chaos, synthetic SLOs).

```bash
pnpm lint          # oxlint: 0 warnings, 0 errors
pnpm typecheck     # tsc --noEmit (strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes)
pnpm test          # 13 suites, 76 tests
pnpm test:e2e      # black-box HTTP E2E against built dist/main.js
pnpm test:mutation # Stryker: 87.57% total (88.69% covered) across 555 tested mutants; authorization.service.ts 100.00%
```

## What I Found in the Data

Inspecting `data/*.json` before coding revealed several operational hazards ([docs/DATA-FINDINGS.md](docs/DATA-FINDINGS.md)):
1. **Whitespace, casing & duplicates:** `ST011` has `"name": " aarav khanna"`; `L010` has `"student_id": "st003"`; `S057` is duplicated in `sessions.json`. Normalizer trims/canonicalizes IDs; `sessionsByStudent` deduplicates by `session_id` (last-wins).
2. **Mixed date & timezone formats:** `L006`, `L023`, `L042` use `DD/MM/YYYY`; `S007`/`S008` use UTC `Z` while others use `+05:30`. Dates normalize to `YYYY-MM-DD` and timestamps compare in epoch ms.
3. **Internal-only & prompt-injected fields:** `faqs.json` has `audience: "internal"` (`F020`, `F021`), and `sessions.json` (`S010`) has an `internal_note` containing a prompt injection. Both are gated/stripped for `teen` and `parent` callers.
4. **Conflicting policy FAQs & anomalous states:** `F002`/`F017` and `F003`/`F018` share questions with newer `updated_at` superseding; `S006` is `scheduled` in the past; `S009` is `cancelled` in the future; `ST015` has no roadmap yet.

## Assumptions & Architecture Decisions

- **Fail-closed authz choke point** ([ADR-001](docs/adr/ADR-001-authorization-choke-point.md)): `ToolRegistry` rejects tools without `requiredAccess` at startup and routes student-scoped calls through `AuthorizationService.assertCanAccess`.
- **Anti-enumeration vs accessible-but-empty** ([ADR-002](docs/adr/ADR-002-anti-enumeration.md)): nonexistent/inaccessible IDs return `not_found`; accessible-but-empty (`get_roadmap` for `ST015` → `{ student_id, updated_at: null, goals: [] }`) returns empty payloads.
- **HTTP 200 envelope contract:** All well-formed tool calls return HTTP 200 with outcome in `{ ok, data | error }`; `413`/`404` apply only to transport errors. Unexpected errors and `429`s map to `invalid_request` (no stack trace); `forbidden` is reserved/tested for role-level bans.
- **Explicit offsets & boundary policy:** `reschedule_session` requires a full ISO-8601 date-time with explicit offset and canonicalizes spelling to `±HH:MM`/`Z`. `list_sessions` uses `start >= now` (non-cancelled) for `upcoming` and `!isUpcoming` for `past` (`upcoming ∪ past === all`); `reschedule_session` requires `start > now`.
- **In-memory + frozen snapshot** ([ADR-003](docs/adr/ADR-003-in-memory-snapshot.md)), **FixedClock (`meta.json`)** ([ADR-004](docs/adr/ADR-004-fixed-clock.md)), **Zod single source** ([ADR-005](docs/adr/ADR-005-zod-single-source.md)), **REST-only modular monolith** ([ADR-006](docs/adr/ADR-006-rest-transport-agnostic.md), [ADR-007](docs/adr/ADR-007-modular-monolith.md)), [docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md).
