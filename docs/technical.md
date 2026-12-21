# Orbito — Technical Reference

**Last updated:** `2026-12-19`  
**Architecture:** Single Next.js App Router full-stack app under `backend/` (Option A — UI + 24 API routes together; no Express / FastAPI).  
**Related docs:** [ARCHITECTURE.md](ARCHITECTURE.md), [SRS.md](SRS.md), [SECURITY.md](SECURITY.md), [API.md](API.md), [PHASES.md](PHASES.md), [progress.md](progress.md)

---

## 1. Repository Layout

```text
Orbito/
├── AGENTS.md                         # Rules + Repo Memory snapshot (auto-loaded)
├── README.md                         # Setup and scripts overview
├── .gitignore                        # Excludes .env*, node_modules, .next, logs, tsbuildinfo
├── docs/                             # SRS, ARCHITECTURE, PHASES, SECURITY, API, Prompt, progress, technical
├── frontend/                         # Reserved (.gitkeep only — UI lives in backend/src per Option A)
└── backend/                          # Next.js App Router full-stack app + Drizzle + AI SDK + tests
    ├── .env.example                  # Variable names only (never commit backend/.env or .env.local)
    ├── drizzle.config.ts
    ├── eslint.config.mjs             # Enforces strict layer-boundary imports
    ├── next.config.ts
    ├── package.json
    ├── tsconfig.json                 # strict + noUncheckedIndexedAccess + @/* -> ./src/*
    ├── vitest.config.ts              # unit + agent + jsdom UI tests
    ├── vitest.integration.config.ts  # integration tests against orbito_test
    ├── drizzle/                      # 0000_initial_schema.sql, 0001_auth_and_focus_sessions.sql, meta/
    ├── postman/                      # Orbito-Backend.postman_collection.json, Orbito-Local.postman_environment.json
    ├── scripts/agent-cli.ts          # CLI agent trace runner
    ├── src/
    │   ├── app/
    │   │   ├── (auth)/               # /login, /signup
    │   │   ├── (workspace)/          # Protected AppShell: /, /tasks, /calendar, /focus, /planner, /review, /assistant, /settings
    │   │   └── api/                  # 24 Next.js Route Handlers
    │   ├── components/               # ui, layout, auth, dashboard, tasks, calendar, focus, productivity, chat
    │   ├── agent/                    # model (Gemini), prompts, context, result, run-agent, tools/ (7 core tools)
    │   ├── services/                 # Pure business logic (10 services)
    │   ├── repositories/             # Drizzle DB access only (8 modules incl. base.ts)
    │   ├── db/                       # client.ts, schema.ts
    │   ├── validation/               # 10 shared Zod schema modules
    │   └── lib/                      # env, errors, http, logger, dates, password, current-user, types, api-client, chat-stream, format, hooks
    └── tests/
        ├── unit/                     # 16 files (incl. frontend-helpers, chat-stream, ui-components, ui-flows)
        ├── agent/                    # tools.test.ts, agent-loop.test.ts
        ├── integration/              # setup.ts, db-smoke.test.ts, backend-full.test.ts, auth-and-safety.test.ts
        └── live/                     # Reserved for manual real-LLM tests
```

---

## 2. Verified Installed Versions

| Tool / Package | Version |
|---|---|
| Node.js | `24.19.0` |
| npm | `11.17.0` |
| Git | `2.55.0.windows.4` |
| PostgreSQL (local service `postgresql-x64-18`) | `18.1` |
| Next.js (Turbopack) | `16.5.3` |
| React / React DOM | `19.3.1` |
| TypeScript | `5.9.3` (pinned for `eslint-config-next@16.5.3` peer compatibility) |
| ESLint | `9.39.5` (pinned for `eslint-config-next@16.5.3` peer compatibility) |
| Drizzle ORM / Drizzle Kit | `0.45.4` / `0.31.11` |
| Zod | `4.6.7` |
| Vercel AI SDK (`ai`) | `7.1.15` |
| `@ai-sdk/google` | `4.0.146` |
| `@ai-sdk/react` | `4.0.211` *(installed; chat currently uses native `fetch` SSE parser)* |
| `lucide-react` | `1.94.0` |
| `@testing-library/react` / `@testing-library/jest-dom` / `jsdom` *(dev)* | `16.3.3` / `8.0.0` / `31.3.0` |
| `pg` | `8.23.1` |
| Vitest | `5.1.2` |
| Tailwind CSS | `4.3.5` |

---

## 3. Architecture & Dependency Rules (ESLint-Enforced)

`backend/eslint.config.mjs` enforces `no-restricted-imports`:
- `src/app/api/**` → may import `services`, `validation`, `lib`, `agent` (chat/AI routes); **never** `repositories` or `db`.
- `src/services/**` → may import `repositories`, `validation`, `lib`; **never** `agent`, `app`, `components`, or `db`.
- `src/repositories/**` → may import `db`, `lib`; **never** `services`, `agent`, `app`, `components`.
- `src/agent/**` → may import `services`, `validation`, `lib`; **never** `repositories` or `db`.
- `src/db/**` → may import `lib` only.
- `src/components/**` → **never** `services`, `repositories`, `db`, `agent`.
- Domain TypeScript interfaces live in `src/lib/types.ts` so services and agent code never import `@/db/schema`.

---

## 4. Database Schema (PostgreSQL 18.1 — `orbito_dev` & `orbito_test`)

Migrations: `0000_initial_schema.sql` → `0001_auth_and_focus_sessions.sql`

- **Tables (8):**
  1. `users` (`id` text PK, unique lowercased `email`, `name`, `password_hash`, timestamps)
  2. `sessions` (`id` UUID PK, `user_id` FK→`users` CASCADE, unique `token_hash`, `expires_at`, `created_at`)
  3. `tasks` (`id` UUID PK, `user_id` FK→`users` CASCADE, `title`, `description`, `completed`, `completed_at`, `parent_task_id` FK→`tasks` CASCADE, `sort_order`, `due_date`, `priority` enum, timestamps)
  4. `focus_sessions` (`id` UUID PK, `user_id` FK→`users` CASCADE, `task_id` FK→`tasks` SET NULL, `session_type` enum, `status` enum, `duration_seconds`, `started_at`, `ended_at`)
  5. `conversations` (`id` UUID PK, `user_id` FK→`users` CASCADE, `title`, timestamps)
  6. `messages` (`id` UUID PK, `conversation_id` FK→`conversations` CASCADE, `role` enum, `parts` JSONB, `created_at`)
  7. `pending_actions` (`id` UUID PK, `user_id` FK→`users` CASCADE, `conversation_id` FK→`conversations` SET NULL, `action_type`, `payload` JSONB, `status` enum, `created_at`, `expires_at`, `resolved_at`)
  8. `tool_call_logs` (`id` UUID PK, `user_id` FK→`users` CASCADE, `conversation_id` FK→`conversations` SET NULL, `message_id` FK→`messages` SET NULL, `step_index`, `tool_name`, `arguments` JSONB, `result` JSONB, `status`, `duration_ms`, `created_at`)
- **Indexes:** 21 total (PKs, uniques, composite `(user_id, ...)` indexes including `tasks_user_completed_at_idx` and `tasks_user_parent_sort_idx`).
- **Foreign keys:** 12 total (`CASCADE` / `SET NULL` verified).
- **CHECK constraints (2):** `tasks_no_self_parent`, `focus_sessions_duration_positive`.
- **UNIQUE constraints (2):** `users_email_unique`, `sessions_token_hash_unique`.

---

## 5. Authentication & Security Design

- **Password hashing (`src/lib/password.ts`):** Node `crypto.scrypt` (`N=16384, r=8, p=1`, 64-byte key, 16-byte random salt per user), constant-time verification via `crypto.timingSafeEqual`. Format: `scrypt$N$r$p$saltHex$hashHex`.
- **Sessions (`src/services/auth.service.ts` + `src/lib/current-user.ts`):**
  - 32-byte random opaque token (`base64url`) sent in cookie `orbito_session`.
  - Only the **SHA-256 hex digest** is persisted in `sessions.token_hash`.
  - Cookie flags: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` when `NODE_ENV === 'production'`.
  - Default TTL: `SESSION_TTL_DAYS=7` (range `1–30`).
- **Authorization:** Every protected route calls `getCurrentUserId(request)` / `requireAuthenticatedUser(request)`. Foreign IDs return `404 NOT_FOUND` (no existence leak). Client/model-provided `userId` is always ignored.
- **Error envelope (`src/lib/http.ts`):** `{ error: { code, message, details? } }` + `x-request-id` header. Unknown errors return generic `500 INTERNAL`; provider errors return generic `503 MODEL_UNAVAILABLE`.
- **Logger (`src/lib/logger.ts`):** Structured JSON with automatic redaction of sensitive keys (`password`, `token`, `apiKey`, `secret`, `gemini_api_key`, `google_generative_ai_api_key`, `database_url`, `authorization`, `cookie`).

---

## 6. AI Agent & Productivity Implementation (`ai@7.1.15`)

- **SDK APIs verified against installed `ai@7.1.15`:** `streamText`, `generateText`, `tool({ description, inputSchema, execute })`, `stopWhen: stepCountIs(maxSteps)`, `maxOutputTokens`, and `MockLanguageModelV4` from `ai/test`.
- **Provider factory (`src/agent/model.ts`):** Reads `AI_PROVIDER` (`google`), `AI_MODEL`, and `GEMINI_API_KEY` (or `GOOGLE_GENERATIVE_AI_API_KEY`) strictly from env using `@ai-sdk/google` (`createGoogleGenerativeAI`). Never hardcodes model IDs.
- **System prompt (`src/agent/prompts.ts`):** Injects current date, local time, and `APP_TIMEZONE`; enforces honesty (`ok: true`), clarifying ambiguity, English/Hinglish matching, untrusted-data prompt-injection defense, and delete confirmation rule.
- **Exact 7 core tools (`src/agent/tools/index.ts`):** `createTask`, `getAllTasks`, `getTaskById`, `updateTask`, `deleteTask` (creates `pending_actions` row — never deletes directly), `completeTask`, `getPendingTasks`. Verified with `z.toJSONSchema()` that none expose `userId` or `user_id`.
- **AI productivity:**
  - Daily Planner (`GET /api/ai/daily-planner`): grounded facts (`overdue`, `dueToday`, `highPriority`, `otherPending`), `mode: "recommendation-only"`.
  - Weekly Review (`GET /api/ai/weekly-review`): strict Monday–Sunday range in `APP_TIMEZONE` using `completed_at`.
  - Task Breakdown (`POST /api/tasks/[id]/breakdown` returns `saved: false`; `/breakdown/save` validates and persists via `SubtaskService`).

---

## 7. API Routes (24 Total)

Full request/response reference: [API.md](API.md)

- **Public:** `GET /api/health`, `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`
- **Auth-protected:** `GET /api/auth/me`, `GET/POST /api/tasks`, `GET/PATCH/DELETE /api/tasks/[id]`, `POST /api/tasks/[id]/complete`, `GET/POST /api/tasks/[id]/subtasks`, `GET/PATCH/DELETE /api/subtasks/[id]`, `GET /api/dashboard`, `GET /api/calendar`, `GET/POST /api/focus-sessions`, `PATCH /api/focus-sessions/[id]`, `POST /api/chat`, `GET/POST /api/conversations`, `GET/PATCH/DELETE /api/conversations/[id]`, `GET /api/conversations/[id]/trace`, `POST /api/confirmations/[id]/confirm`, `POST /api/confirmations/[id]/cancel`, `GET /api/ai/daily-planner`, `GET /api/ai/weekly-review`, `POST /api/tasks/[id]/breakdown`, `POST /api/tasks/[id]/breakdown/save`

---

## 8. Environment Variable Names (Values in `backend/.env` / `backend/.env.local` Only)

- **Required for DB & tests:** `DATABASE_URL` (`orbito_dev`), `DATABASE_URL_TEST` (`orbito_test`)
- **Required for live AI:** `AI_PROVIDER=google`, `AI_MODEL`, `GEMINI_API_KEY` (or `GOOGLE_GENERATIVE_AI_API_KEY`)
- **Optional (defaults in `src/lib/env.ts`):** `APP_TIMEZONE=Asia/Kolkata`, `MAX_AGENT_STEPS=8`, `MAX_HISTORY_MESSAGES=30`, `MAX_OUTPUT_TOKENS=1024`, `SESSION_TTL_DAYS=7`, `LOG_LEVEL=info`, `ORBITO_CLI_USER_ID` (CLI only)

---

## 9. Operational Notes & Quick Commands (Next Session)

Run all commands from `E:\Orbito\backend`:

```powershell
npm run dev              # start dev server (use for plain-HTTP local cookie testing)
npm run typecheck        # tsc --noEmit
npm run lint             # eslint . (enforces layer boundaries)
npm run test             # unit + API security + mocked-agent tests (no network/DB)
npm run test:integration # integration tests against orbito_test (refuses orbito_dev)
npm run build            # production build (next build)
npm run db:generate      # drizzle-kit generate
npm run db:migrate       # apply migrations to DATABASE_URL
npm run agent:cli -- "List my pending tasks"
```

### Gotchas to Remember
- **Verified live model (`2026-12-19`):** `AI_MODEL=gemini-3.5-flash-lite` works cleanly with all 7 tools, Hinglish, streaming, Daily Planner, Weekly Review, and Task Breakdown (`gemini-2.5-flash` returns `404` for new users; Free Tier cap is `15 req/min`).
- **Next.js single dev server lock:** Next.js 16 allows only one `next dev` process per `backend/` directory.
- **Plain HTTP cookie note:** `next start` sets `NODE_ENV=production`, which adds the `Secure` attribute to `orbito_session`. For plain-HTTP local Newman/Postman runs, use `next dev` (or HTTPS).
- **`POST /api/chat` ordering:** Currently persists the user message before calling `runAgentStream()`; if AI env vars are unset (`503`), that unanswered message remains saved.
- **Vitest config notice:** `vitest.config.ts` / `vitest.integration.config.ts` emit a harmless notice about ESM syntax without `"type": "module"` in `package.json`.
- **NPM install notice:** `esbuild` postinstall scripts were blocked by npm `allow-scripts`, but `drizzle-kit` and `vitest` both execute cleanly.
- **`backend/AGENTS.md`:** Auto-generated by `next dev`; keep it committed so the working tree stays clean.
