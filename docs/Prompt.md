Project: **Orbito**

Read all project documentation before starting.

Implement the **backend and database in documented phases, one by one**.

Rules:
1. Follow the existing architecture, SRS and tech stack.
2. Start with Phase 0 and continue sequentially.
3. Complete implementation and testing of each phase before moving to the next.
4. Run migrations and verify database operations using my configured PostgreSQL connection.
5. I will provide credentials through `.env`. **Never open, read, print, inspect, copy, or expose `.env` or `.env.local`.** Only use environment variables through application configuration.
6. Never commit secrets or modify my credentials.
7. Do not build the feature frontend yet.
8. Preserve all requirements and document changes.
9. Report completed work, tests, failures and next phase.
10. Stop after each phase and wait for my approval.

Start implementing Phase 0 now. Do not merely provide a plan. Address me as Agent Srushti.


---

Credentials are configured in `backend/.env`.

Start database setup:

1. Safely check whether `orbito_dev` and `orbito_test` exist. Create only if missing.
2. Connect using the configured environment variables.
3. Apply Drizzle migrations in order.
4. Verify all 8 tables, indexes, foreign keys and constraints.
5. Run integration tests against `orbito_test`.
6. Test CRUD, authentication, user isolation, cascades, confirmations and productivity features.
7. Fix failures and rerun tests.
8. Run final typecheck, lint, unit tests and production build.

Rules:
- Never open, read, print or expose `.env` or its credentials.
- Never perform destructive database operations.
- Do not commit/push or start frontend development.
- Preserve existing backend functionality.

**Documentation rule:** Add this complete task prompt to the existing root `prompt.md` file. Preserve its previous content and append this prompt.

Report results and STOP for my approval.


---

Complete manual testing of the entire Orbito backend using Postman.

1. Create a Postman collection and local environment under `backend/postman/`.
2. Test all 24 API routes, covering authentication, tasks, subtasks, dashboard, calendar, focus sessions, AI chat, agent tools and confirmations.
3. Test success, invalid inputs, authentication, authorization, cross-user access and error handling.
4. Verify real PostgreSQL operations and actual API responses.
5. Test all 7 AI agent tools and LLM integration if configured.
6. Run the complete collection using Postman Collection Runner.
7. Fix failures and rerun all tests. Also run existing automated tests, typecheck, lint and production build.

**Strict rules:**
- No dummy, mock, sample or seed data.
- Use real HTTP requests and database operations.
- Use `orbito_test` for temporary test records; keep `orbito_dev` untouched.
- Clean up only records created during testing.
- Never read or expose `backend/.env` or secrets.
- Do not modify frontend or commit/push.

Update `README.md` and `docs/PHASES.md` with verified results. Append this prompt to `docs/Prompt.md`, preserving existing content.

Provide Postman collection, pass/fail report, bugs fixed and remaining issues. Do not claim untested APIs passed.

Stop and wait for my approval.


---

Git is initialized at the Orbito project root (`E:\Orbito`) and the branch is `main`.

Now commit and push the complete project to GitHub.

1. Review `git status` and all project changes.
2. Verify `.env`, API keys and secrets are ignored and not tracked.
3. Ensure `node_modules` and build files are excluded.
4. Stage all required project files from the root.
5. Use **Conventional Commits** and a professional commit message, such as:
   `feat: initialize Orbito AI productivity platform`
6. Create the commit and push to the existing GitHub remote.
7. If no remote exists, stop and ask me for the repository URL.
8. Never force push or overwrite existing remote history.
9. Verify the push and final Git status.

Do not modify application functionality or expose credentials.

Append this prompt to `docs/Prompt.md`, preserving existing content.

Report the repository URL, branch, commit hash and push result.

---

Before starting Orbito frontend development:

1. Read and understand `docs/designToken.md`.
2. Analyse `docs/reference/orbito-dashboard-reference.png` carefully.
3. Review the existing project architecture and backend APIs.
4. Prepare a frontend implementation plan with phases, component structure and required dependencies.

Do not start coding yet.

Present your analysis and proposed Phase 1 plan for my approval.

After approval, implement frontend phase by phase, testing each phase before proceeding.

Do not modify backend functionality.

Append this prompt to `docs/Prompt.md`, preserving existing content.

---

Approved. Start implementing ALL frontend phases continuously.

1. Follow Option A: implement the frontend inside the existing `backend/src/` Next.js application.
2. Read and strictly follow `docs/designToken.md` and the dashboard reference image.
3. Install only the required dependencies, including `lucide-react`.
4. Use native fetch hooks for API integration.
5. Implement every phase in the planned order. Do not stop for approval between phases.

**Testing requirements:**
- Complete and test each phase before starting the next.
- Fix all errors before proceeding.
- Test UI functionality, API integration, authentication, responsiveness and accessibility.
- Run typecheck, ESLint, automated tests and production build.
- Verify the complete application after all phases are implemented.
- Do not use fabricated data. Use actual API responses or proper loading, empty and error states.

**Important:**
- Do not break or modify existing backend functionality, APIs or database schema.
- Preserve existing project structure and files.
- Follow the selected navy/blue design. No green branding.
- Update relevant documentation.
- Append this complete prompt to `docs/Prompt.md`, preserving existing content.

Continue until ALL phases are implemented and tested. At the end, provide a detailed phase-wise implementation report, test results, build status and any remaining issues.

---

Replace Orbito's current AI provider with **Google Gemini API**. Preserve all existing AI features and workflows. Add Gemini configuration to `.env.example` without accessing my `.env`. I will add the API key myself. . Append this prompt to `docs/Prompt.md`.


---

Orbito is ready locally. I want to deploy it using **Supabase (PostgreSQL) and Vercel**.

First, inspect the current project configuration and prepare a beginner-friendly deployment guide covering:

1. Create Supabase project and configure PostgreSQL.
2. Configure production environment variables.
3. Run database migrations safely.
4. Connect GitHub repository to Vercel.
5. Configure Vercel build settings and environment variables.
6. Deploy Orbito.
7. Test authentication, CRUD, Gemini AI and all major features in production.

For every step, provide exact dashboard navigation, commands and required values.

Do not deploy, modify files, access or expose my secrets, or change the local database. Wait for my confirmation before any changes.

Append this prompt to `docs/Prompt.md`.
