# Pluffy Backend Parity Checklist (updated, Lynx streaming parity pass)

Reference: Laravel. "Verified" = executed here (cargo, go, pytest, tsx/node, javac+java, dotnet standalone).
Spring and ASP.NET full projects were NOT built (Maven/NuGet unreachable). Only the files named below were compiled.

## Implemented and validation status
- [x] Validation rules: 177 shared vectors (`engine/backend/conformance/`) pass on Express, FastAPI, Go, Rust (run), Spring (validator compiled + run), ASP.NET (validator files compiled + run)
- [x] Rust validator rewrite (`validation.rs`), `exists:`; ASP.NET `RuleEngine.cs`; FastAPI + Spring gaps closed; Go `url` fix
- [x] `role:a,b` middleware: Go (was 501), Rust; Go/Rust/Express answer 403 "Forbidden. Insufficient role."
- Middleware and policy source audit (body execution is separate from built-in middleware):

| Backend | Recognized middleware | Custom middleware body | Policy support |
|---|---|---|---|
| Laravel | Laravel middleware, `auth`, `role:a,b`, `throttle` | Yes — injected PHP `handle()` body | Custom `update`/`delete` PHP bodies; owner/admin fallback. `viewAny`, `view`, and `create` allow all. |
| Laravel Inertia | Same as Laravel | Yes — injected PHP `handle()` body | Same as Laravel. |
| Express | `auth`, `role:a,b` | Yes — injected TypeScript body with `request`, `response`, and `next` | Custom `update`/`delete` bodies; owner/admin fallback. `viewAny`, `view`, and `create` allow all. |
| FastAPI | `auth`, `role:a,b` | Yes — injected Python body with `request`, `response`, and `next` | Custom `update`/`delete` bodies; owner/admin fallback. `viewAny`, `view`, and `create` allow all. |
| Spring Boot | `auth`, `role:a,b` | Yes — injected Java body with `request`, `response`, and `next` | Custom `update`/`delete` Java bodies; owner/admin fallback. |
| ASP.NET | `auth`, `role:a,b` | Yes — C# script; can continue or write a response | Custom `update`/`delete` C# scripts; owner/admin fallback. Policies require an `id` route value. |
| Go | `auth`, `role:a,b`, `requireJson` | Yes — injected Go body; `next()` continues, and a returned response short-circuits | Yes — full Go statement bodies for `update`/`delete`, with `user` and `item`; owner/admin fallback when omitted. |
| Rust | `auth`, `role:a,b`, `requireJson` | Yes — injected Rust body with `request`, `response`, and async `next()` | Yes — compiled Rust bodies for `update`/`delete`, with `user` and `item`; owner/admin fallback when omitted. |

Rust custom bodies are generated into the module source and require the Rust engine to rebuild/restart before they are executable. Both Go and Rust policy DSL support is limited to update/delete authorization, matching the current shared policy body contract.

- [x] Lynx broadcast polling across all eight engines: public reads `channel_type=public` or NULL; private requires auth and returns rows owned by that user's `user_id`; presence requires auth, refreshes a 30-second connection lease, and returns a Reverb-shaped member snapshot alongside `{messages,last_id}`. Private polling fails with 501 if the model has no `user_id`; presence polling requires a valid `presence_id`.
- [x] Lynx broadcast streaming across all eight engines: `GET /api/{slug}/sse/{channelType}` streams cursor-aware SSE message frames with public/private/presence access rules, while `/sse-poll` remains available for fallback and presence-roster heartbeats.
- [x] Private broadcast creation records the authenticated user ID when the model declares `user_id`, matching the per-user private channel used by Web/Expo.
- [x] Go/Rust declared notifications support Tatemono-authored HTML mail bodies; `{{message}}` is HTML-escaped. Go focused tests pass; Rust tests could not run because no Rust toolchain is configured here.
- [x] `api.resource: true` projection is implemented in Express, FastAPI, Go, Rust, Spring Boot, ASP.NET, Laravel, and Laravel Inertia. All preserve their response envelopes and pagination metadata while omitting `deleted_at` from CRUD resource rows.
- [ ] Rebuild and verify generated Tatemono outputs for all eight engines.
- Validation in this environment: Go focused custom-middleware and policy-body tests pass. Express TypeScript typecheck and focused SSE framing test pass; Laravel Inertia PHP syntax checks pass; the focused Go SSE test passes. FastAPI tests could not run because Python is unavailable; Spring and ASP.NET builds are blocked by unavailable/incompatible toolchains; Rust tests could not run because no default toolchain is configured.

## Needs a rebuild on your side
Generated modules already in the repo (e.g. `fastapi/pluff/generated/*`, `express/src/generated/*`) and generated Lynx pages need rebuilding to pick up engine and Tatemono source changes, including `api.resource: true` projection and SSE consumption.

## Corrections to the first checklist
- Express's old SSE route used unfiltered fanout; generated broadcast routes now use cursor-aware, owner-scoped database streams.
- Go and ASP.NET already had owner-scoped polling; their behavior is now aligned with the shared private-owner and presence-lease contract.
- Laravel Inertia now generates both the Lynx SSE route and its polling fallback.
- `withTrashed` is probably not a real gap (handler-body APIs are per-language).

## Still open
- [ ] `factory: true` on Go, Rust (ASP.NET warns at build)
- [x] Go custom middleware bodies and full update/delete policy bodies
- [x] Rust generated custom middleware bodies and update/delete policy enforcement
- [ ] `date_format`, `after*`, `before*`, `digits_between` unsupported on every non-Laravel backend; Rust `date` accepts ISO 8601 only
- [ ] ASP.NET queue isolation: jobs persist per module, but the `queue` field is not used to select workers

## Existing broader test state
- Rust: 65 pass, 2 fail (`repeated_fires_write_timestamped_listener_rows`, `role_notification_and_scheduler_test_emulations_match_go_behavior`); both fail identically on the untouched code
- FastAPI: 13 pass. Go validation tests pass (DB-backed Go tests not run: sqlite driver unreachable here)
- Spring/ASP.NET: full builds not run

## Remaining gaps ranked by real usage in `tatemonos/` (counted from your repo)
| Gap | Tatemonos using it | Verdict |
|---|---|---|
| Notifications on Go/Rust (named workflow only) | 5 | Declarative database/mail/broadcast delivery and custom HTML mail bodies are implemented; Rust verification remains outstanding |
| Cron on ASP.NET (`schedule:`) | 4 | Implemented with a hosted scheduler; project build/runtime verification remains outstanding |
| `resource: true` across all eight backends | 6 | Implemented; FastAPI, Go, Rust, Spring Boot, and ASP.NET now omit `deleted_at` from CRUD resource rows, matching Express, Laravel, and Laravel Inertia. |
| `factory: true` on Go/Rust | 2 | Low. Handler-body API, per-language by design |
| Durable queue + `failed_jobs` on Spring/ASP.NET | not measured | Spring is implemented. ASP.NET now persists dispatched jobs, retries, and failed jobs per module database; not build/runtime verified |
| `date_format`, `after*`, `before*`, `digits_between` | 0 | No tatemono uses them; stays a documented gap |
| Streaming `/sse/{type}` | 1 | `broadcast-test` Lynx now consumes SSE with polling fallback; presence roster still uses its heartbeat poll |

Suggested next order: rebuild and runtime-test generated Tatemono outputs; then build and runtime-test ASP.NET cron and durable jobs.

## Pass 3 additions
- [x] **Go + Rust notifications are now generic for declarative blocks.** They hard-coded `notification-test` in the type prefix, broadcast channel, event name and (Go) channel authorization, so any other tatemono got the wrong channel. Now Laravel naming from the module slug: public `{slug}.notifications`, private/presence `{type}-{slug}.{userId}`, event `{slug}.notification`, type `{Slug}\{Class}`; Go's channel_type default is private like Laravel. Verified by unit tests (Go `TestNotificationChannels...`, Rust `notification_naming_tests`). Custom arbitrary Go/Rust code is not executed, but explicitly marked Tatemono-authored HTML mail bodies are supported.
- [x] **ASP.NET cron** (`schedule:` on console blocks): `CronSchedule.cs` (port of Go's matcher; 16 cases verified), `CommandScheduler.cs` (hosted service, compiled; not run, ASP.NET runtime pack unavailable here), `RunScheduledConsoles` in `BackendEngine.cs` and registration in `Program.cs` (NOT compiled: the full project cannot be built here). In-process, once per minute, not durable.

## Pass 4 additions
- [x] **Spring durable queue.** `JobDispatcher` now persists jobs in a Laravel-style `jobs` table (main DB), deletes them on success, moves exhausted jobs to `failed_jobs`, and re-runs leftovers once per tatemono ~3s after the module registers (after a restart). Falls back to the old in-memory behavior if the DB is unavailable. `QUEUE_CONNECTION=sync` still runs inline. Compile-checked with `javac` (0 errors in the file); NOT run, there is no JDBC driver here.
- [x] **Go `sse-poll` aligned to Laravel:** unknown channel type is 404, public includes NULL `channel_type`, junk/negative `after_id` becomes 0. Private polling is user-scoped; the same owner contract now applies across the eight engines.
- [x] **ASP.NET durable job queue.** `job_dispatch` writes to per-module `jobs` tables; successful jobs are deleted, failed attempts are retried and exhausted jobs move to `failed_jobs`. Reservations recover after a restart, and attempt counts track failed runs rather than shutdowns. Contract coverage checks persistence across reconnects and failed-job storage; build/runtime verification is outstanding. Queue selection/isolation is not implemented.

## Still open (final)
| Gap | Why it is not done |
|---|---|
| `factory:` on Go/Rust | Handler-body API, per-language by design |
| `date_format`/`after*`/`before*`/`digits_between` | Unused by your tatemonos (0 uses) |
| ASP.NET queue isolation | The queue name is persisted but workers do not filter by it |

## Not verified by running (read before shipping)
- ASP.NET: cron and durable queue implementation; the whole project build/runtime tests remain outstanding
- Spring: full project build; durable queue and SSE/poll routes at runtime
- Go: full backend suite remains affected by existing runtime rebuild/socket restrictions; focused middleware/policy body tests pass
- Rust notification custom-body changes: tests/build unavailable because no Rust toolchain is configured here
- Rust middleware/policy implementation: Cargo formatting and tests could not run because rustup has no default toolchain configured
