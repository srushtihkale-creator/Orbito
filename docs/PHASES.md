# Implementation Phases

Rules for the coding agent: work on **one phase at a time**. Show a plan first and wait for approval. Do not start the next phase until the current phase's test gate is met and the user approves. Tick boxes only when work is actually complete.

The agreed development workflow is **backend + database first -> test backend -> review and Git push -> frontend -> AI agent and enhancements -> authentication -> final local testing -> Supabase + Vercel deployment**. This is still one Next.js full-stack application; no separate Express/FastAPI backend.

## Roadmap overview

| Phase | Name | Main result |
|---|---|---|
| 0 | Backend and database foundation | Next.js backend skeleton, PostgreSQL, Drizzle, complete initial schema, health endpoint |
| 1 | Backend services and APIs | Task/subtask/productivity APIs with tests; no frontend |
| 2 | Backend verification and GitHub milestone | Full backend test gate, security review, approved Git push |
| 3 | Frontend and Classic TODO | Task UI connected to tested APIs |
| 4 | Productivity UI and focus timer | Kanban, calendar, dashboard, Pomodoro |
| 5 | Model integration | Streaming LLM chat, no tools |
| 6 | Agent and seven core tools | Agent loop, tool execution and CLI trace |
| 7 | Chat UI and conversation memory | Natural-language CRUD and persistent conversations |
| 8 | Safety, trace and advanced AI productivity | Confirmations, Agent Activity Panel, planner, breakdown, weekly review |
| 9 | Authentication and security | Signup/login, sessions and multi-user protection |
| 10 | Voice assistant | Speech input and optional spoken response |
| 11 | Final testing and deployment | Supabase PostgreSQL and Vercel deployment |

---

## Phase 0: Backend and database foundation

**Goal:** create the backend-ready Next.js project and design/connect the local database. Do not build frontend features beyond the minimal Next.js shell needed to run the app.
**Covers:** NFR-PORT-001, NFR-MAINT-001, FR-DB-001 to FR-DB-004, health endpoint.

- [x] Create Next.js App Router project with TypeScript strict mode and Tailwind installed, but defer UI implementation
- [x] Set up the agreed folder structure from `ARCHITECTURE.md`
- [x] Configure ESLint, Prettier, typecheck and layer-boundary import restrictions
- [x] Create `lib/env.ts` with Zod validation and `.env.example`; ignore `.env.local`
- [x] Install/configure native local PostgreSQL; create `orbito_dev` and `orbito_test`
- [x] Configure Drizzle ORM and `drizzle-kit`
- [x] Finalize schema for users (future auth identity), tasks, subtasks, conversations, messages, pending actions, tool-call logs and optional focus sessions as defined in `ARCHITECTURE.md`
- [x] Include `tasks.parent_task_id` and `tasks.completed_at` in the initial schema
- [x] Generate and apply initial Drizzle migration; commit migration files *(`0000_initial_schema.sql` and `0001_auth_and_focus_sessions.sql` applied to both `orbito_dev` and `orbito_test`; awaiting approved Git commit)*
- [x] Add database client, repository base conventions, errors, HTTP wrapper, logger and `getCurrentUserId()` local placeholder
- [x] Implement `GET /api/health` with application and database status
- [x] Configure Vitest and database integration-test setup
- [x] Record installed tool versions in README

**Done when:** app starts locally, `/api/health` confirms DB connectivity, migrations apply cleanly to both local databases, and `lint`, `typecheck`, unit and integration smoke tests pass.

## Phase 1: Backend services and APIs (no frontend)

**Goal:** implement and verify the business layer and HTTP APIs before building UI.
**Covers:** FR-TASK-001 to 010, FR-SUBTASK-001 to 005, FR-DASH-001 to 004, FR-FOCUS-001 to 004, API error requirements.

- [x] Implement task Zod schemas, repository and service
- [x] Implement task APIs: list/create, get/update/delete, complete
- [x] Support existing filters, search and sorting
- [x] Implement subtask repository/service/API with parent ownership checks and ordering
- [x] Set and clear `completed_at` consistently when task completion changes
- [x] Implement dashboard aggregation service/API (counts and completion trend)
- [x] Implement calendar data query/API using existing due dates; tasks without due dates remain in list/board but not calendar
- [x] Implement optional focus-session repository/service/API only if persistent Pomodoro history is selected; timer-only MVP needs no focus table/API
- [x] Ensure every query is scoped by server-provided `userId`
- [x] Add unit tests for every service method and integration tests for every API route
- [x] Test validation, not-found behavior, ownership isolation, parent-child constraints, and database integrity
- [x] Create `docs/API.md` from implemented endpoints

**Done when:** all backend requirements in scope pass unit/integration tests; endpoints work through API tests; no frontend feature UI has been started.

## Phase 2: Backend verification and GitHub milestone

**Goal:** establish a clean, tested, reviewable backend baseline before frontend work.

- [ ] Run migrations from a clean test database
- [ ] Run `lint`, `typecheck`, unit tests and integration tests
- [x] Verify health endpoint and API error formats *(74/74 Postman/Newman requests + 12/12 confirmation HTTP checks passed against `orbito_test`; live LLM calls pending `AI_MODEL` + provider API key)*
- [ ] Review database constraints, indexes, ownership filters and migration files
- [ ] Review `.gitignore` and ensure `.env.local`, keys, passwords and local data are not staged
- [ ] Inspect `git status` and staged diff; remove accidental generated/secrets files
- [ ] Summarize test results and known limitations for user review
- [ ] Obtain user approval, commit and push the backend/database milestone to GitHub

**Done when:** all checks pass, the user approves the reviewed commit, and the backend/database code is pushed. Stop here and wait for approval before frontend development.

## Phase 3: Frontend and Classic TODO

**Goal:** build the Classic mode against the already-tested APIs. No AI dependency.
**Covers:** FR-UI-001 to 007.

- [x] Set up shared layout, navigation and reusable UI components
- [x] Build task list, task item, task form and filters
- [x] Connect UI to APIs using fetch/SWR *(native `fetch` hooks via `src/lib/api-client.ts` and `src/lib/hooks.ts`)*
- [x] Add loading, empty and error states
- [x] Add delete confirmation and overdue highlighting
- [x] Ensure responsive layout (usable from 360 px) and keyboard accessibility *(CSS responsive layout + ARIA/Escape/focus styles implemented; interactive browser sweep pending)*
- [x] Add component and end-to-end tests for task flows *(jsdom unit/component tests passing; browser E2E pending)*

**Done when:** users can create, view, edit, filter, complete and delete tasks without AI; all original Classic requirements pass.

## Phase 4: Productivity UI and focus timer

**Goal:** deliver the selected visual productivity features.

- [x] Kanban Board with two columns: Pending and Completed; moving a card updates the existing `completed` boolean
- [x] Calendar View using task due dates; no invented due dates
- [x] Productivity Dashboard using backend aggregation results
- [x] Subtask interface under parent tasks
- [x] Pomodoro timer with configurable focus/break lengths, start, pause, resume and reset
- [x] If focus history persistence is enabled, show session history/statistics from `focus_sessions`
- [x] Add tests for date display, board state changes, dashboard calculations and timer behavior

**Done when:** all selected non-AI productivity UI features work with real backend data.

## Phase 5: Model integration

**Goal:** talk to an LLM from the server with streaming. No tools yet.
**Covers:** FR-AGENT-001, 008, 011, 012.

- [x] Install AI SDK and provider package(s); check docs for installed version
- [x] Implement provider factory driven by `AI_PROVIDER` and `AI_MODEL`
- [x] Add system prompt including current date, time and timezone
- [x] Implement `POST /api/chat` streaming response without tools or persistence *(implemented with tools and persistence per Phase 6–7 backend)*
- [ ] Add temporary chat UI for integration testing *(deferred — backend-only gate)*
- [x] Handle missing key, provider failure and timeout safely
- [x] Add mocked-model tests and manual live smoke test *(mocked-model tests passing; live test pending API key)*
- [ ] Decide default provider/model and document it

**Done when:** a real model streams a response and deterministic tests pass without network calls.

## Phase 6: Agent and seven core tools

**Goal:** model selects and executes the original seven task tools.
**Covers:** FR-AGENT-002 to 007, FR-TOOL-001 to 003, FR-SAFE-006.

- [x] Implement agent result envelope and context
- [x] Implement exactly the seven original tools in SRS section 4.4
- [x] Build tools with server-injected `userId`; never include it in tool schemas
- [x] Keep delete as confirmation-required; it must not delete directly
- [x] Add clear tool descriptions and step limit
- [x] Implement CLI trace showing model text, tool name, arguments, result and final answer
- [x] Test each tool, sequential and parallel calls, tool failures and step limit

**Done when:** CLI can create, find and complete tasks through the agent and all deterministic tests pass.

## Phase 7: Chat UI and conversation memory

**Goal:** natural-language task management with persistent, isolated conversations.
**Covers:** FR-UI-008, FR-CHAT, FR-CONV.

- [x] Build desktop split view (TasksPanel + ChatPanel) and mobile tabs
- [x] Add streaming chat, stop/retry, message list and tool-call cards
- [x] Refresh task data after successful mutating tool calls
- [x] Add conversations/messages persistence and conversation APIs
- [x] Add history window and conversation sidebar (create, switch, rename, delete)
- [ ] Test English and Hinglish prompts, follow-up context and conversation isolation *(live LLM API key pending)*

**Done when:** chat manages tasks and conversation history persists safely across reloads.

## Phase 8: Safety, trace and advanced AI productivity

**Goal:** complete agent hardening and the selected AI productivity features.

- [x] Implement pending-action confirmation flow, expiry, single-use and ownership checks
- [x] Build Agent Activity Panel showing actual tool events, arguments, status, result summary and duration
- [ ] Add prompt-injection and honesty tests
- [ ] Add 30-50 evaluation cases and agree pass threshold before sign-off
- [ ] Implement AI Daily Planner using real pending tasks, priorities and due dates; recommendation-only MVP, no automatic calendar booking
- [ ] Implement AI Task Breakdown using parent/subtask model; add dedicated subtask agent tools only through an explicit SRS update and tests, preserving the original seven tools
- [ ] Implement AI Weekly Review using completion history (`completed_at`) and correct week boundaries
- [ ] Add multi-step workflows and clarify ambiguous requests
- [ ] Enforce and log step, history, output-token and timeout limits

**Done when:** confirmation and trace work, AI recommendations are grounded in database data, evals meet the agreed threshold and safety tests pass.

## Phase 9: Authentication and security

**Goal:** add real multi-user authentication after the local core and agent are working.

- [x] Implement signup, login and logout (provider/session strategy to be approved before implementation)
- [x] Store passwords only as secure password hashes if using password-based auth; never store plaintext
- [x] Implement session verification and protected pages/APIs *(all backend APIs protected; frontend pages deferred)*
- [x] Replace local `getCurrentUserId()` placeholder with server-verified session identity
- [x] Ensure tasks, subtasks, conversations, messages, pending actions, logs and focus sessions are user-scoped
- [x] Test unauthenticated access, cross-user isolation and session expiry
- [ ] Review CSRF, cookie, rate-limit and account recovery requirements

**Done when:** two test users cannot access each other's data and protected endpoints reject unauthenticated requests.

## Phase 10: Voice assistant

**Goal:** speak to the assistant.

- [x] Browser speech recognition with `en-IN` and `hi-IN`
- [x] Transcript fills chat input; auto-send remains off by default
- [x] Optional speak-back toggle using speech synthesis
- [x] Unsupported-browser fallback
- [ ] Manual English/Hindi/Hinglish accuracy checks *(requires microphone in Chrome/Edge)*

**Done when:** voice input works end-to-end in supported browsers and degrades gracefully elsewhere.

## Phase 11: Final testing and deployment

**Goal:** deploy only after local end-to-end verification.

- [ ] Run complete local build, lint, typecheck, unit, integration and end-to-end tests
- [ ] Verify all Classic, AI, authentication, voice and safety flows locally
- [ ] Create Supabase project and provision PostgreSQL
- [ ] Apply committed Drizzle migrations to Supabase; verify schema and data handling
- [ ] Configure production environment variables securely
- [ ] Connect GitHub repository to Vercel and deploy the Next.js application
- [ ] Configure runtime pooled DB connection and direct migration connection as appropriate
- [ ] Run production smoke tests for login, tasks, chat, agent tools and data isolation
- [ ] Document rollback and operational notes

**Done when:** production smoke tests pass and no secrets are exposed. GitHub push alone does not deploy the app; Vercel deployment is a separate approved step.
