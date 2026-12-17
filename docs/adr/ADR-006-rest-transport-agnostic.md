# ADR-006: REST-Only HTTP Interface Over Transport-Agnostic Core

## Status
Accepted

## Context
The assignment contract specifies `POST /tools/:name`, `GET /tools`, and `POST /reset` over HTTP JSON.

## Decision
Keep tool handlers, `ToolRegistry`, and `AuthorizationService` transport-agnostic in `src/application/`, with Fastify REST controllers in `src/interface/http/`.

## Consequences
- GraphQL or gRPC adapters could be added later without touching domain/application logic.
- Rejected for v1: GraphQL, gRPC, WebSockets, UI.
