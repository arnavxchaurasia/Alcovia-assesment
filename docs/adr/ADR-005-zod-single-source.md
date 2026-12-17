# ADR-005: Zod as Single Source of Truth for Validation and `GET /tools`

## Status
Accepted

## Context
Tool argument schemas must stay synchronized between runtime validation on `POST /tools/:name` and the JSON Schema advertised to the model on `GET /tools`.

## Decision
Each tool defines a strict Zod schema (`z.object(...).strict()`). `ToolRegistry` uses it for runtime validation (`safeParse` -> `invalid_request` on failure) and `zod-to-json-schema` to generate `GET /tools` schemas. Handler argument types are inferred with `z.infer`.

## Consequences
- Impossible for `GET /tools` documentation to drift from runtime validation.
- Unknown argument keys are automatically rejected.
