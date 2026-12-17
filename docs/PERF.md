# Load & Performance Smoke (`perf/load.k6.js`)

`k6` is an external binary (not an npm dependency). Installed locally via `scoop install k6` (`k6 v2.4.0`, `windows/amd64`, Node `v24.14.1`).

## Throttler Interaction
Production mode enforces `300 req/min/IP` via `@nestjs/throttler` (`AppModule`), which intentionally rejects high-rate bursts with `{ ok: false, error: { code: "invalid_request", ... } }`. To measure raw in-memory service throughput without hitting the IP rate limiter, start the server under `NODE_ENV=test`:

```bash
NODE_ENV=test pnpm start
pnpm perf
```

## Measured Run (`k6 v2.4.0`, Node `v24.14.1`, `windows/amd64`, `NODE_ENV=test`)
Ramp: 10 → 50 VUs over 30s against `GET /tools`, `list_sessions`, and `search_faqs`.

- **Thresholds:**
  - `http_req_duration`: `p(95) < 50ms` → **passed (`p(95)=2.7ms`)**
  - `http_req_failed`: `rate < 0.01` → **passed (`0.00%`, 0 out of 17,922)**
- **Throughput & Latency:**
  - `iterations`: `5,974` (`198.53/s`)
  - `http_reqs`: `17,922` (`595.59/s`)
  - `http_req_duration`: `avg=1.21ms`, `med=1.05ms`, `p(90)=2.08ms`, `p(95)=2.7ms`, `max=26.49ms`
  - `checks_succeeded`: `100.00%` (`17,922 / 17,922`)
