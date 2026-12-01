# Instructions for the agent

Read this file at the start of every session. Keep it short and correct; update it when the project changes.

## Project
<!-- One or two sentences: what the app does and for whom. Link SPEC.md. -->
MediCare is a comprehensive medical center information system that manages appointments, doctor schedules, and user roles for patients, doctors, nurses, and administrators. See `SPEC.md` for goals, non-goals and acceptance criteria.

## Commands
<!-- How to install, run, test. Keep these exact and working. -->
- Install: npm install, in `client/` and in `server/` (the root has only scripts)
- Run: npm start (server); npm run dev:server and npm run dev:client in two terminals for development
- Database: npm run db:migrate and npm run seed:db, in `server/`
- Test: npm test (server and client, no browser); npm run test:e2e (Playwright and axe; the API is mocked in `client/e2e/app.js`). The contrast tests fail on purpose (author's decision, todo 9.11): do not fix colours or change these tests
- Checks: npm run check (must be 32/32)
- Coverage: npm run coverage (server and browser tests, about 2 minutes); npm run coverage:server (services only, no browser). It leaves out the axe contrast tests
- Database tests: npm run test:db (a local MySQL database whose name ends in `_test`, from `TEST_DB_*`; it is emptied)
- MCP server: npm run --silent mcp

## Conventions
<!-- Folder layout, naming, where business rules live, how errors are returned to the client. -->
Code lives in `client/` for the React frontend, `server/` for the Express backend and `mcp-server/` for the MCP server. Business rules live in the service layer (`server/src/services/`).
Client: raw colours and sizes only in `client/src/styles/variables.css`; requests only through `client/src/services/http.js`; shared states, toasts and dialogs in `client/src/Components/Common/`. Target: WCAG 2.2 AA.

## Layers
<!-- Fill in the file or folder for each layer. -->
Requests arrive two ways and both end in the same place:

- HTTP route handler → service → data access → database
- MCP tool → **the same service** → data access → database

Routes: `server/src/config/routes.js`, `server/src/controllers/`. MCP tools: `mcp-server/tools.js`. Services: `server/src/services/`.
Data access: the Sequelize models in `server/src/models/`. Schema: numbered migrations in `server/src/migrations/`.
Known exceptions are listed under Architecture in `SPEC.md`: do not add new ones.

A route handler reads the request and turns a result into a status code. A service holds the
rules and knows nothing about HTTP or about MCP. Only the data layer writes SQL. An MCP tool
that talks to the database directly is a second, unguarded way into your data: never add one.

## The model feature
<!-- Provider, env var, and the call site. -->
- The provider is named in exactly one file: `server/src/integrations/modelClient.js`. Call site: `server/src/services/aiTriageService.js`. Fallback: `server/src/services/triageRules.js`.
- The key comes from an environment variable and is never committed or logged: `GEMINI_API_KEY`. `MODEL_PROVIDER`, `MODEL_NAME`, `MODEL_BASE_URL` and `MODEL_TIMEOUT_MS` select the model.
- Symptoms are never stored or logged, and `triage_logs` never holds a user ID.
- Local use and demonstration only: no key on the public deployment.
- Every call has a timeout and a deterministic fallback, so the app still works when the provider is down or rate-limited.
- The model's output is re-checked against real data before anything is saved or shown.
- Tests never call the provider: they pass in a fake client.

## The MCP server
<!-- Where it lives and how it authenticates. -->
- Lives in `mcp-server/`, grew out of Exercise 1: its own JSON-RPC loop over stdio, no SDK, dependencies come from `server/node_modules`.
- Files: `server.js` (stdio), `protocol.js` (JSON-RPC), `actor.js` (token → user), `tools.js` and `validateArgs.js` (tools), `env.js` (must be required first: keeps stdout clean).
- Tools: `list_doctors`, `check_available_slots`, `list_my_appointments`, `book_appointment`, `cancel_appointment`. Use these names in code, tests and documents.
- Every tool calls a service function; none touches the data layer or the database directly.
- It carries a user, and enforces exactly the same authorization rules as the HTTP API. The user comes from `MCP_TOKEN`, an ordinary session token; admin tokens are refused.
- stdout is only for JSON-RPC. Never log a message, an argument or the token.
- Tool results reach the client's model: use a seeded patient with demo data only.
- Adding a tool means adding a row to the table in `SPEC.md` too.

## Tests and coverage
- Every acceptance criterion in `SPEC.md` has an id like `AC-3`, and a test whose title contains that id.
- The coverage gate (`server/coverage.mjs`, also in CI): 100% of lines, branches and functions of each file in the service layer, 80% overall.
- CI (`.github/workflows/checks.yml`) runs the checks, the server tests, the coverage gate and the database tests.
- Tests use `node:test` and replace models with `mock.method`; `server/test/setup.js` is required first; routes are tested with `server/test/helpers/app.js`.
- `todo` (server) and `test.fail` (browser) mark tests written before their code (now only phase 10). When the code exists, remove the mark; do not change the assertion.
- A new or changed criterion also changes the traceability table in `SPEC.md`.
- A test is evidence. Changing a test so the code passes destroys the evidence.

## Always ask before
- deleting files or folders
- editing a migration that has already run
- installing or removing dependencies
- pushing, tagging or changing CI
- anything that touches secrets or `.env`
- changing an authentication or authorization rule
- adding, renaming or removing an MCP tool
- changing a coverage threshold
- sending user data to a third-party model

## Never
- commit secrets, passwords, API keys or an OAuth client secret
- weaken or delete a test to make it pass
- lower a coverage threshold or switch off a CI job to make the build green
- add an MCP tool that reaches past the service layer
- log a prompt that contains somebody's personal data
