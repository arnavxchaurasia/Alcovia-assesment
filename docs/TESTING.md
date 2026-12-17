# Testing Scope & What I'd Add in Production

## Layers Deliberately Not Run
- **Playwright / browser E2E — N/A:** The assignment specifies no UI ("a UI earns no marks"). There is no front end to drive; black-box E2E over HTTP (`pnpm test:e2e`) is the direct equivalent for a headless tool layer.
- **Synthetic monitoring / uptime checks / on-call SLOs — out of scope:** These are deployment/runtime concerns for a hosted service. In production I would add scheduled `/health` probes, p95/error-rate SLO dashboards, structured-log aggregation, and alerts on `error.code` spikes.
- **Consumer-driven contract testing (Pact) — overkill here:** There is one known consumer contract (`data/sample_calls.json`), already enforced by `test/golden.spec.ts`. Pact becomes valuable when multiple independent teams/services consume the API.
- **Chaos / fault injection — out of scope:** All state is in-memory with zero external network/DB dependencies, so there are no downstream failures to inject; I would revisit this if a Postgres adapter were introduced.
