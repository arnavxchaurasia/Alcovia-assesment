# ADR-002: Return `not_found` Over `forbidden` (Anti-Enumeration)

## Status
Accepted

## Context
Returning `forbidden` when a caller requests an existing student or session belonging to another family reveals that the ID exists in the system.

## Decision
For all student-scoped lookups and actions, both nonexistent IDs and existing-but-inaccessible IDs return `not_found`. `forbidden` is reserved strictly for role-level bans. Caller/role mismatches on authentication also return `not_found`.

## Consequences
- Prevents ID enumeration across families and batches.
- Simplifies client/model error handling (one consistent "not accessible" signal).
- Accessible-but-empty resources (`get_roadmap`, `list_sessions`, `get_progress`) return an empty payload (`goals: []`, `sessions: []`, `entries: []`), never `not_found`, so "no data yet" is never conflated with "no access".
