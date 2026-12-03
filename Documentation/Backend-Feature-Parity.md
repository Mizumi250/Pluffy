# Backend Feature Parity

This reference describes the shared Tatemono backend capabilities and the behavior they expose. Each target uses its ecosystem's native runtime while following the same Tatemono feature contract.

## Backend targets

| Backend target | Implementation language |
|---|---|
| Laravel | PHP |
| Laravel Inertia | PHP |
| Express | TypeScript |
| FastAPI | Python |
| Spring Boot | Java |
| ASP.NET Core | C# |
| Go | Go |
| Rust | Rust |

## Shared feature coverage

| Feature | Tatemono surface | Backend coverage | Shared behavior |
|---|---|---|---|
| Data and APIs | `database`, `api`, `routes` | All eight targets | Generate persistent data access and API routes from the same Tatemono declarations. |
| Request validation | API validation rules | All eight targets | Apply common Laravel-style validation rules and return the shared validation response shape. |
| Authentication and authorization | `meta.auth`, `middleware`, policies | All eight targets | Support authenticated routes, role checks, custom middleware, and resource authorization. |
| Resource projection | `api.resource: true` | All eight targets | Omit `deleted_at` from CRUD resource rows while preserving response envelopes and pagination metadata. |
| Factories | `factory: true` | All eight targets | Generate schema-aware defaults and persist records through the backend's model or database API. |
| Durable jobs and queues | `jobs`, job dispatch, `queue:` | All eight targets | Persist queued work, route by the declared queue, and record exhausted jobs in `failed_jobs`. Non-Laravel workers use the comma-separated `QUEUE_NAMES` allowlist, defaulting to `default,heavy`; Laravel workers use Laravel's queue configuration. |
| Notifications and mail | `notifications`, mail blocks | All eight targets | Support declarative database, mail, and broadcast delivery. Go and Rust also accept Tatemono-authored HTML mail bodies. |
| Events and broadcasts | `events`, `realtime` | All eight targets | Support public, private, and presence channels with user-scoped private access and presence membership. |
| Lynx realtime transport | Lynx pages and realtime declarations | All eight targets | Provide cursor-aware SSE streams and polling fallback with the same channel access rules. |
| Scheduled commands | Scheduled `console` blocks | All eight targets | Run matching scheduled commands through each backend's scheduler. |

## Language-specific extension points

Custom code is authored in the backend's language and runs inside the shared Tatemono contract.

| Backend | Custom middleware body | Custom policy body |
|---|---|---|
| Laravel | PHP middleware | PHP authorization bodies |
| Laravel Inertia | PHP middleware | PHP authorization bodies |
| Express | TypeScript middleware with request, response, and `next` | TypeScript update and delete authorization bodies |
| FastAPI | Python middleware with request, response, and `next` | Python update and delete authorization bodies |
| Spring Boot | Java middleware with request, response, and `next` | Java update and delete authorization bodies |
| ASP.NET Core | C# middleware scripts that continue or respond | C# update and delete authorization scripts |
| Go | Go middleware with `next()` continuation or response short-circuiting | Go update and delete authorization bodies |
| Rust | Compiled Rust middleware with async `next()` | Compiled Rust update and delete authorization bodies |

## Shared conformance sources

| Area | Source |
|---|---|
| Validation vectors | `engine/backend/conformance/validation-vectors.json` |
| Backend contract tests | Each backend's `tests`, `contract-tests`, or test source directory |
| DSL syntax and feature definitions | `PLUFF_GUIDELINES_v14.md` and `PLUFF_DSL_CATALOG.md` |

Parity describes the Tatemono-level behavior and output contract. Internal scheduling, database access, and worker lifecycles remain native to each backend.
