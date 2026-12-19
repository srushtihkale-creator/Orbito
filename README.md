# Orbito

An AI-powered TODO & productivity platform with two ways to manage tasks:

1. **Classic mode:** normal list, forms and filters.
2. **Agent mode:** chat (and later voice). An LLM chooses tools, the tools call the same `TaskService`, and results go back to the model for the final answer.

The TODO domain is a vehicle for learning how an AI agent works internally.

## Status

Track progress in [`docs/PHASES.md`](docs/PHASES.md). All **backend code and databases** (`orbito_dev` and `orbito_test`) are set up, migrated, and verified via **Newman/Postman Collection Runner** (74/74 real HTTP requests, 77/77 assertions passed against `orbito_test`), **live HTTP confirmation lifecycle tests** (12/12 passed), **automated unit/API/security/mocked-agent tests**, **PostgreSQL integration tests**, `typecheck`, `lint`, and `build`. Live LLM calls (`AI_MODEL` + provider API key) are not configured yet; AI endpoints return safe `503 MODEL_UNAVAILABLE`. Awaiting approval before Git commit/push and frontend development.

## Documentation

| File | What it is |
|---|---|
| [`AGENTS.md`](AGENTS.md) | Rules for AI coding agents |
| [`docs/SRS.md`](docs/SRS.md) | Requirements (what to build) |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Layers, folder structure, data model, flows |
| [`docs/PHASES.md`](docs/PHASES.md) | Build order with checklists |
| [`docs/SECURITY.md`](docs/SECURITY.md) | Threats and controls |

## Agreed development workflow

1. Build the Next.js backend foundation and database schema locally.
2. Implement backend services and APIs without building the frontend.
3. Test database connectivity, migrations, services, API routes, validation, and isolation.
4. Review secrets and generated files, then commit and push the tested backend/database milestone to GitHub.
5. Build the frontend against the tested APIs.
6. Integrate the AI model, agent tools, conversation memory, and advanced productivity features.
7. Add real authentication and security hardening.
8. Migrate the database to Supabase and deploy the Next.js app to Vercel after local end-to-end testing.

The application remains a single Next.js full-stack project. No separate Express or FastAPI server is planned. Local development uses native PostgreSQL; Supabase and Vercel are later deployment targets. A GitHub push is a source-control milestone, not a deployment.

## Prerequisites

- Node.js (LTS) and npm
- PostgreSQL 13 or newer, installed natively (no Docker needed)
- An API key for Anthropic or OpenAI (needed from Phase 2)

## Repository Layout

```text
Orbito/
├── AGENTS.md        # Rules for AI coding agents
├── README.md        # Setup and project overview
├── .gitignore       # Ignores env files, node_modules, build artifacts
├── docs/            # SRS, ARCHITECTURE, PHASES, SECURITY, API
├── backend/         # Next.js App Router backend (APIs, services, repos, DB, AI agent, tests)
└── frontend/        # Reserved for frontend (not created yet)
```

## Setup (Backend)

1. Create the databases:
   ```bash
   psql -U postgres -c "CREATE DATABASE orbito_dev;"
   psql -U postgres -c "CREATE DATABASE orbito_test;"
   ```
2. Install dependencies:
   ```bash
   cd backend
   npm install
   ```
3. Create your env file and fill in the values:
   ```bash
   cp .env.example .env.local
   ```
4. Apply migrations:
   ```bash
   npm run db:migrate
   ```
5. Start the app:
   ```bash
   npm run dev
   ```
   Open http://localhost:3000/api/health.

## Scripts (run from `backend/`)

| Script | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run lint` / `npm run typecheck` | Static checks |
| `npm run test` | Unit and mocked-agent tests (no network) |
| `npm run test:integration` | Tests against `orbito_test` |
| `npm run test:live` | Real model calls (manual, costs money) |
| `npm run db:generate` / `db:migrate` / `db:studio` | Database migrations and viewer |
| `npm run agent:cli` | Run the agent in the terminal and print each step |

Postman collection and environment (no secrets): `backend/postman/Orbito-Backend.postman_collection.json` and `backend/postman/Orbito-Local.postman_environment.json`.

## Environment variables

See `backend/.env.example`. Real keys go only in `backend/.env.local`, which is never committed.

## Tech versions

Fill this in at the end of Phase 0 with the installed versions.

| Tool | Version |
|---|---|
| Node.js | 24.19.0 |
| Next.js | 16.5.3 |
| React | 19.3.1 |
| TypeScript | 5.9.3 |
| AI SDK (`ai`) | 7.1.15 (`@ai-sdk/anthropic` 4.0.125, `@ai-sdk/openai` 4.0.141) |
| Drizzle ORM | 0.45.4 |
| Drizzle Kit | 0.31.11 |
| Zod | 4.6.7 |
| pg | 8.23.1 |
| Vitest | 5.1.2 |
| ESLint | 9.39.5 |
| Tailwind CSS | 4.3.5 |
| PostgreSQL | 18.1 |

## Troubleshooting

- **`/api/health` says database down:** check that PostgreSQL is running and `DATABASE_URL` is correct.
- **Chat says the model is unavailable:** check `AI_PROVIDER`, `AI_MODEL` and the matching API key.
- **Voice button missing:** use Chrome or Edge; other browsers may not support speech recognition.

## Using this repo with an AI coding agent

Start each session with:

> Read AGENTS.md and docs/SRS.md. Implement only Phase N from docs/PHASES.md. Show your implementation plan first and wait for my approval before writing code.
