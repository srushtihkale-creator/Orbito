# Orbito — Progress Log

**Last updated:** `2026-12-19`  
**Owner:** Agent Srushti  
**GitHub:** `https://github.com/srushtihkale-creator/Orbito.git`  
**Branch / Commit:** `main` @ `343642857ce3b65f49b3f435dd46bdb66473b464` (`3436428`)  
**Commit message:** `feat: initialize Orbito AI productivity platform`

---

## Overall Status

The **Orbito backend, local PostgreSQL databases, full Next.js frontend UI (Phases 1–6 under `backend/src/`), and live Google Gemini API integration (`gemini-3.5-flash-lite`) are all complete and verified**. Visual Chrome/mobile pass, live mic dictation check, Git commit, and cloud deployment remain.

---

## Completed Milestones

- **Frontend implementation (Option A, inside `backend/src/`, zero backend API/DB changes):**
  - **Design Foundation, Shell & Auth UI:** Tailwind v4 `@theme` tokens strictly matching `docs/designToken.md` (midnight navy `#3457A5`, soft accent `#E9EEFC`, surface `#FFFFFF`, background `#F8F9FC`, Inter font, `6/8/10/12px` radii, no green branding/glassmorphism/decorative AI graphics). Built `OrbitMark`, persistent `Sidebar` + mobile slide-over drawer, `Topbar` (search, real due/overdue `NotificationsPopover`, `ProfileMenu`), `AuthGuard`, `/login`, `/signup`, `/settings`.
  - **Classic Tasks & Subtasks (`/tasks`):** Full CRUD modal, status tabs, priority/keyword/sort filters, overdue highlighting, delete confirmation dialog, single-level subtask CRUD, AI task breakdown proposal + selective save dialog, and 2-column `Pending`/`Completed` Kanban board toggle.
  - **Dashboard, Calendar & Focus Timer (`/`, `/calendar`, `/focus`):** Reference-inspired dashboard powered strictly by live APIs (`/api/dashboard`, `/api/tasks`, `/api/calendar`, `/api/focus-sessions`), 4 KPI cards, quick task card, SVG circular Pomodoro ring widget, date-grouped Upcoming Schedule, 7-day Weekly Overview bar chart, full month Calendar grid, and full Focus Timer with persistent history & stats.
  - **AI Productivity Views (`/planner`, `/review`):** Daily Planner (recommendation-only, grounded DB facts loaded by default) and Weekly Review (strict Monday–Sunday range using `completed_at`), with optional AI generation buttons that gracefully handle `503 MODEL_UNAVAILABLE`.
  - **Assistant Chat, Confirmations, Trace & Voice (`/assistant`):** Desktop split view + mobile tabs, conversation sidebar (create/switch/rename/delete), AI SDK v7 UI-stream SSE parser (`src/lib/chat-stream.ts`), stop/abort, expandable `ToolCallCard`, single-use `ConfirmationCard` (`/api/confirmations/[id]/{confirm,cancel}`), persisted `TracePanel` (`/api/conversations/[id]/trace`), auto-refresh of tasks after mutating tool success, and Web Speech API voice input (`en-IN` / `hi-IN`, auto-send off) + optional speak-back toggle.
- **Repository reorganization:** All Next.js backend code, configs, Drizzle migrations, scripts, tests, and Postman artifacts moved cleanly under `backend/`. `frontend/` reserved with `.gitkeep` only. Root holds `AGENTS.md`, `README.md`, `.gitignore`, and `docs/`. Databases renamed consistently to `orbito_dev` and `orbito_test`.
- **Database foundation & migrations (`PostgreSQL 18.1`):**
  - Created `orbito_dev` and `orbito_test` safely.
  - Applied `0000_initial_schema.sql` and `0001_auth_and_focus_sessions.sql` to both databases.
  - Verified identical schema on both: **8 tables, 21 indexes, 12 foreign keys, 2 CHECK constraints, 2 UNIQUE constraints**.
- **Backend services, repositories, validations & 24 API routes:**
  - Health (`GET /api/health`)
  - Auth (`POST /api/auth/signup`, `login`, `logout`, `GET /api/auth/me`)
  - Tasks CRUD, filters, search, sorting, idempotent complete, reopen (`completed_at` set/cleared)
  - Subtasks (single-level nesting, ordering via `sort_order`, independent completion)
  - Dashboard (counts + `completed_at` trend in `APP_TIMEZONE`) & Calendar (excludes null `due_date`)
  - Focus sessions (Pomodoro history + stats + double-finish guard)
  - Conversations (CRUD, cascade delete, auto-title, history cap) & Agent trace (`GET /api/conversations/[id]/trace`)
  - Confirmations (single-use, 10-min expiry, cancel/confirm/replay/cross-user protection)
  - AI Productivity (Daily Planner, Weekly Review, Task Breakdown propose + save via `SubtaskService`)
  - AI Chat (`POST /api/chat` streaming, persisted messages & `tool_call_logs`)
- **AI Agent core (backend):**
  - Vercel AI SDK v7 integration (`ai` `7.1.15`, `@ai-sdk/google` `4.0.146`)
  - Env-driven provider factory, system prompt (date/time/timezone, honesty, Hinglish/English, untrusted-data defense)
  - Exact 7 core tools (`createTask`, `getAllTasks`, `getTaskById`, `updateTask`, `deleteTask`, `completeTask`, `getPendingTasks`) with server-bound `userId`
  - Terminal trace CLI (`backend/scripts/agent-cli.ts`)
- **Postman / Newman real-HTTP verification:**
  - Created `backend/postman/Orbito-Backend.postman_collection.json` (74 requests across 9 folders) and `backend/postman/Orbito-Local.postman_environment.json`.
  - Ran against live Next.js server connected to `orbito_test` (`orbito_dev` untouched).
  - Cleaned up all temporary `pm-*@example.com` users and cascaded rows.
- **GitHub push:** Verified `.env*`, `node_modules`, `.next`, and secrets excluded (`0` matches in secret scan). Committed and pushed `main` cleanly (`131` files).

---

## Verified Checks Snapshot (from `backend/`)

| Check | Status | Result |
|---|---|---|
| `npm run typecheck` | **Passed** | 0 errors |
| `npm run lint` | **Passed** | 0 errors, 0 warnings |
| `npm run build` | **Passed** | Turbopack build succeeded (24 API routes + 10 UI routes) |
| `npm run test` | **Passed** | **18/18 test files, 80/80 tests passed** (incl. frontend helpers, SSE parser, jsdom UI component & interactive flow tests, and Gemini provider tests) |
| `npm run test:integration` (`orbito_test`) | **Passed** | 3/3 test files, **10/10 tests passed** |
| Live HTTP Frontend E2E (`orbito_test`) | **Passed** | **37/37 checks passed** (all 10 UI routes returned `200`; auth, CRUD, subtasks, dashboard, calendar, focus, planner, review, breakdown, conversations, trace) |
| Live Gemini E2E (`gemini-3.5-flash-lite` → `orbito_test`) | **Passed** | All **7 core agent tools**, English + Hinglish, IST date resolution, confirmation lifecycle, trace logs (7 rows), Daily Planner (`200`), Weekly Review (`200`), Task Breakdown (`200`, `saved: false`), and prompt-injection resistance |
| Design-Token & Security Pattern Audit | **Passed** | `0` matches for `emerald`, `green-`, `purple-`, `pink-`, `backdrop-blur`, `bg-gradient`, `dangerouslySetInnerHTML` |
| Newman Collection Runner (`orbito_test`) | **Passed** | **74/74 requests, 77/77 assertions, 0 failed** |
| Live HTTP Confirmation Lifecycle (`orbito_test`) | **Passed** | **12/12 assertions passed** (confirm, cancel, replay, expiry, cross-user) |
| Final DB state | **Clean** | `orbito_dev`: `0` users, `0` tasks (untouched); `orbito_test`: `0` users, `0` tasks, `0` pending_actions, `0` conversations, `0` focus_sessions |

---

## Pending Items for Next Session

1. **Live AI / LLM status (Gemini — configured & running):**
   - `backend/.env` is now configured by Agent Srushti with `AI_PROVIDER=google`, `AI_MODEL=gemini-3.5-flash-lite`, and `GEMINI_API_KEY` (verified loaded safely without exposing secret values). Local dev server restarted on `http://localhost:3000`.
   - All 7 core tools, Hinglish, confirmations, trace logs, Daily Planner, Weekly Review, Task Breakdown, and prompt-injection resistance were verified live against `orbito_test`.
   - Free-tier note: `gemini-3.5-flash-lite` allows `15 req/min` on Free Tier; rapid multi-step bursts can return `429 RESOURCE_EXHAUSTED` (safely mapped to a generic user message). Note that `gemini-2.5-flash` returned `404` for new users.
2. **Minor improvement noted (optional):**
   - `POST /api/chat` persists the user message before verifying model configuration; consider checking `resolveModelConfig()` earlier so unconfigured `503` calls don't store an unanswered user message.
3. **Manual browser visual & responsive sweep:**
   - All 10 UI routes build and return HTTP `200` and jsdom component tests pass; run an interactive browser check (`next dev` on `orbito_test`) for visual polish, signup/login/CRUD flows, mobile drawer (360 px), and live speech input on Chrome/Edge.
4. **Cloud deployment (Phase 11):**
   - Provision Supabase PostgreSQL (apply committed Drizzle migrations) and deploy Next.js to Vercel after local end-to-end verification.
5. **Cleanup note (`@ai-sdk/react`):**
   - `@ai-sdk/react` was installed per the approved plan, while `AssistantWorkspace` currently uses a lightweight native `fetch` SSE parser matching `POST /api/chat`'s `{ message, conversationId }` contract. Remove `@ai-sdk/react` if you prefer fewer dependencies.
6. **Local uncommitted changes:**
   - Frontend code under `backend/src/`, `backend/tests/unit/`, `backend/package.json`, `backend/package-lock.json`, `AGENTS.md`, `docs/Prompt.md`, `docs/progress.md`, and `docs/technical.md` are uncommitted and ready for review.
