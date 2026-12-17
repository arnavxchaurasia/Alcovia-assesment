# Assumptions & Authorization Predicates

1. **Identity & Authentication:**
   - `teen` `caller_id` is the `student_id` itself (confirmed by `sample_calls.json`: `ST001`, `ST004`, `ST010`).
   - `parent` `caller_id` is `parent_id` (`P001`–`P015`).
   - `coach` `caller_id` is `coach_id` (`C01`–`C03`).
   - If `caller_id` does not exist or does not match the claimed `role`, reject with `not_found` (anti-enumeration: do not confirm whether an ID belongs to another role).

2. **Student-Scoped Authorization (`AuthorizationService.assertCanAccess`):**
   - `teen`: `caller.id === studentId`.
   - `parent`: `studentId` is in `parent.student_ids`.
   - `coach`: `studentId` is in `coach.student_ids`.
   - Any inaccessible or nonexistent `student_id` (or `session_id` resolving to one) returns `not_found` (ADR-002).

3. **FAQ Audience Filtering:**
   - `audience === "all"` is visible to `teen`, `parent`, and `coach`.
   - `audience === "internal"` is visible **only** to `coach`.
   - Blank `search_faqs` query returns `invalid_request`.
   - When multiple FAQs share the exact same normalized question, newer `updated_at` ranks higher (and `search_faqs` sorts by relevance + recency).

4. **Session Filtering & Rescheduling:**
   - `list_sessions(..., "upcoming")`: `startMs >= nowMs` and `status !== "cancelled"`.
   - `list_sessions(..., "past")`: `startMs < nowMs`.
   - `reschedule_session`: refuses `cancelled` sessions, `completed` sessions, sessions whose `startMs <= nowMs`, and `new_datetime` that is unparseable or `<= nowMs` (`invalid_request`).
   - `reschedule_session` preserves the `session` object shape from `sample_calls.json` (`session_id`, `student_id`, `type`, `mentor_name`, `start`, `duration_min`, `status`, `summary`).

5. **Ambiguity (`needs_clarification`) & Empty Collections:**
   - `list_students(name?)` returns all matching students in the caller's scope (never an error on 0 or multiple matches, matching `list_students` semantics).
   - `get_roadmap` for an accessible student with no roadmap (`ST015`) returns `{ student_id, goals: [] }`. `not_found` is reserved strictly for nonexistent or inaccessible students.
