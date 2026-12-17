# Load & Performance Smoke (`perf/load.k6.js`)

`k6` is an external binary (not an npm dependency). Install it with:
- macOS: `brew install k6`
- Windows: `winget install k6 --source winget`
- Linux: see https://grafana.com/docs/k6/latest/set-up/install-k6/

## Throttler Interaction
Production mode enforces `300 req/min/IP` via `@nestjs/throttler` (`AppModule`), which intentionally rejects high-rate bursts with `{ ok: false, error: { code: "invalid_request", ... } }`. To measure raw in-memory service throughput without hitting the IP rate limiter, start the server under `NODE_ENV=test`:

```bash
NODE_ENV=test pnpm start
pnpm perf
```

Thresholds configured in `perf/load.k6.js` (10 → 50 VUs over 30s against `GET /tools`, `list_sessions`, `search_faqs`):
- `http_req_failed` rate `< 1%`
- `http_req_duration` p95 `< 50ms`

*(Note: `k6` is not installed on this local Windows environment, so `pnpm perf` was not executed locally; observed Newman sequential HTTP latency against `dist/main.js` averaged `6ms`, max `33ms`.)*
