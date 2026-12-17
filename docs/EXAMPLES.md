# Example Requests (`curl`)

Start the server first: `pnpm install && pnpm start` (listens on `http://127.0.0.1:3000`).

### 1. Health & Tool Discovery
```bash
curl -s http://127.0.0.1:3000/health
# {"status":"ok"}

curl -s http://127.0.0.1:3000/tools | head -c 200
# {"tools":[{"name":"list_students","description":"...","schema":{...}}, ...]}  (8 tools)
```

### 2. Happy Path (`get_roadmap` from `sample_calls.json`)
```bash
curl -s -X POST http://127.0.0.1:3000/tools/get_roadmap \
  -H "Content-Type: application/json" \
  -d '{"caller_id":"ST001","role":"teen","args":{"student_id":"ST001"}}'
# {"ok":true,"data":{"student_id":"ST001","updated_at":"2026-12-01","goals":[...]}}
```

### 3. Privacy Refusal (Cross-tenant → `not_found`, HTTP 200)
```bash
curl -s -X POST http://127.0.0.1:3000/tools/get_roadmap \
  -H "Content-Type: application/json" \
  -d '{"caller_id":"ST001","role":"teen","args":{"student_id":"ST002"}}'
# {"ok":false,"error":{"code":"not_found","message":"Student ST002 was not found."}}
```

### 4. Persistence (`reschedule_session` → `list_sessions` → `/reset`)
```bash
curl -s -X POST http://127.0.0.1:3000/tools/reschedule_session \
  -H "Content-Type: application/json" \
  -d '{"caller_id":"P014","role":"parent","args":{"session_id":"S005","new_datetime":"2026-12-28T17:30:00+05:30"}}'
# {"ok":true,"data":{"session":{"session_id":"S005","student_id":"ST014",...,"start":"2026-12-28T17:30:00+05:30",...}}}

curl -s -X POST http://127.0.0.1:3000/tools/list_sessions \
  -H "Content-Type: application/json" \
  -d '{"caller_id":"P014","role":"parent","args":{"student_id":"ST014","status":"upcoming"}}'
# {"ok":true,"data":{"sessions":[{"session_id":"S067",...},{"session_id":"S005",...,"start":"2026-12-28T17:30:00+05:30",...}]}}

curl -s -X POST http://127.0.0.1:3000/reset
# {"ok":true}
```
