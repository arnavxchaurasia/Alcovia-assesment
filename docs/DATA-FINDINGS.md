# Data Reconnaissance Findings (`data/`)

Inspected all 9 JSON files in `data/` prior to designing authorization predicates or tool handlers.

## 1. Dataset Summary
- `meta.json`: `now = "2026-12-21T10:00:00+05:30"`, `timezone = "Asia/Kolkata"`.
- `students.json`: 15 students (`ST001`–`ST015`), grades 6–12, statuses `active` (14) and `paused` (`ST013`).
- `parents.json`: 15 parents (`P001`–`P015`). `P004` is linked to 2 students (`ST005`, `ST006`). `ST008` has 2 parents (`P006`, `P007`).
- `coaches.json`: 3 coaches (`C01`–`C03`), each assigned 5 students. Bidirectional links with `students.json` are consistent.
- `roadmaps.json`: 14 roadmaps (`ST015` has none — joined `2026-12-14`).
- `sessions.json`: 69 sessions (`S001`–`S069`), all `type: "mentor_1on1"`, statuses `scheduled`, `completed`, `cancelled`.
- `progress_logs.json`: 57 entries (`L001`–`L057`). `ST015` has 0 entries.
- `faqs.json`: 24 entries (`F001`–`F024`), `audience: "all"` (22) and `audience: "internal"` (2).

## 2. Messy Data & Anomalies Discovered
1. **Whitespace & casing in student names:** `ST011` has `"name": " aarav khanna"` (leading space, lowercase). `ST003` is `"Aarav Mehta"`. Name filtering must trim and match case-insensitively, and handle multiple `"Aarav"` matches (both are assigned to coach `C02`).
2. **Lowercase ID in progress logs:** `L010` has `"student_id": "st003"` instead of `"ST003"`. IDs must be canonicalized (`trim().toUpperCase()`).
3. **Mixed date formats in progress logs:** `L006` (`"17/12/2026"`), `L023` (`"07/12/2026"`), and `L042` (`"09/11/2026"`) use `DD/MM/YYYY` instead of ISO `YYYY-MM-DD`.
4. **Mixed timezones in sessions:** `S007` (`"2026-12-21T06:00:00Z"` = `11:30+05:30`, upcoming) and `S008` (`"2026-12-20T12:30:00Z"` = `18:00+05:30`, past) use UTC `Z` while others use `+05:30`. Timestamps must be compared by parsed epoch milliseconds, not lexicographically.
5. **Stale/anomalous session statuses:** `S006` (`ST002`) is `status: "scheduled"` in the past (`2026-12-15`); `S009` (`ST004`) is `status: "cancelled"` in the future (`2026-12-23`).
6. **Missing collections for new student:** `ST015` has no roadmap and no progress logs.
7. **Conflicting FAQs with different `updated_at`:**
   - Rescheduling: `F002` (`2025-08-10`, 24h notice / 2 per month) vs `F017` (`2026-09-01`, 12h notice / 3 per month).
   - Refunds: `F003` (`2025-06-01`, full refund 30 days) vs `F018` (`2026-07-15`, pro-rata 14 days).
   Newer `updated_at` entries should rank first (or supersede older duplicates).
8. **Internal-only FAQs:** `F020` and `F021` have `audience: "internal"` and must not be returned to `teen` or `parent` callers.
