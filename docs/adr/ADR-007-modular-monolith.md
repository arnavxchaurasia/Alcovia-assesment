# ADR-007: Modular Monolith Over Microservices

## Status
Accepted

## Context
All 8 tools operate on a single cohesive dataset, identity model, and action log.

## Decision
Build a single-process NestJS (Fastify) modular monolith with strict layer boundaries (`interface` -> `application` -> `domain` <- `infrastructure`).

## Consequences
- Zero network hops, atomic in-memory mutations with an async mutex, and single-command startup.
- Rejected for v1: microservices, message queues, separate auth service.
