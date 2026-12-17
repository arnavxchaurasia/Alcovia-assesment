# ADR-001: Authorization as a Single Fail-Closed Choke Point

## Status
Accepted

## Context
An AI assistant can be prompt-injected or tricked into requesting records for another student or bypassing role checks. Scattering authorization checks across individual tool handlers risks drift or omission.

## Decision
All student-scoped access decisions pass through a single `AuthorizationService.assertCanAccess(caller, studentId)` choke point invoked by `ToolRegistry.dispatch` based on each tool's declarative `requiredAccess` policy. Registering a tool without `requiredAccess` throws at startup (fail-closed).

## Consequences
- No student-scoped tool handler can execute without prior authorization.
- Adding a new tool forces an explicit access policy declaration.
- Rejected for v1: distributed RBAC/ABAC policy engine or external OPA sidecar.
