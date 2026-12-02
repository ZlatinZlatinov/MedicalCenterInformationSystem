# MediCare

<!-- Exercise 2. Write the non-goals first. Every acceptance criterion must be checkable in under a minute.
     Keep these headings exactly as they are: the self-checks look for them by name.
     The full target is on the course site under Resources → The course project. -->

## Project option
Medical Center Information System

## Goals
- G-1: Provide a fully functional role-based web portal where patients can register, browse doctors by department, and book/cancel appointments.
- G-2: Enable doctors and administrators to manage working schedules, appointment slots, and staff approvals through dedicated dashboards.
- G-3: Expose core appointment and doctor services via an MCP server with identical authorization rules as the HTTP API.

## Non-goals
- Real-time patient-doctor messaging/chat or video consulation rooms.
- Electronic Health Records (EHR) / prescription management or lab result tracing.
- Mobile application. One web UI that also works on mobile screen.

## Constraints
- C-1: 100% test coverage on the service layer and at least 80% overall test coverage enforced in CI.
- C-2: All database operations must be executed exclusively through the service and data access layers, with no direct database access from route handlers or MCP tools.
- C-3: The application must run on Node.js/Express with Sequelize/MySQL for the backend and React with vanilla CSS/Vite for the frontend.

## The model feature
<!-- Which model, which modality, and what it does for a user.
     Name three things or the check fails: the input it receives, the output it produces,
     and what happens when the model is slow, rate-limited or wrong. -->
- Model: Google Gemini API, gemini-3.5-flash-lite, text only. Chosen because it is fast, returns JSON that follows a schema, and needs no extra library. The provider is behind one file (server/src/integrations/modelClient.js), so a local model through Ollama (for example MedGemma) can replace it with environment variables.
- Use: local use and demonstration with demo data only. The public deployment has no key and uses the fallback.
- Input: a description of symptoms written by a logged-in user, 10 to 500 characters.
- Output: one specialty that exists in the Specialties table, or none, and one short sentence of explanation. It is labelled as an automatic suggestion, not a diagnosis.
- Checks: the specialty must match a database row; an explanation that is not text, is over 300 characters, or contains links or HTML is replaced with a template sentence.
- When it fails: no key, timeout (5 seconds by default), rate limit (429 or over 5 calls per user per minute), provider error or invalid output all lead to a keyword fallback, and the user is told. If no keyword matches, no specialty is suggested and the user is offered all doctors.
- Emergency: fixed rules run before the model. A match shows 112 and the model is not called.
- Data that leaves the app: the symptom text with emails, phone numbers and EGNs removed, and the list of specialties. No name, email, user ID or record from the database. Names written in the text cannot be recognised, so the page asks users not to enter them. With a local model nothing leaves the machine.
- Data that is kept: one row in triage_logs with source, specialty, fallback reason, model, duration and time. Never the symptoms or the user ID, and the symptoms are never written to a log.

## Auth
<!-- Local sign-in plus at least one provider. Say how an account signing in both ways stays one account. -->
- Local: Email and password, hashed with bcrypt (salt rounds 10), email verification required before login.
- Provider: Google OAuth 2.0 (OpenID Connect ID token verified on the backend via google-auth-library).
- Linking: Single account per verified email. If a user signs in with Google and an account with the same email exists, the accounts are linked by setting googleId (and marking isVerified: true) ONLY IF Google reports email_verified === true. If nobody had verified the local account, its password is removed, because somebody else may have registered the address. If no account exists, a new user is created with provider 'google', null password, and isVerified set to true. Both flows issue the same JWT session token.

## MCP tools
<!-- At least three tools your own MCP server exposes over this project's data.
     Each tool calls the same service functions the HTTP API calls, so the same rules apply.
     A description shorter than 20 characters is not a description. -->
| Tool | What it does | Who may call it |
| --- | --- | --- |
| list_doctors | Lists the active doctors with ID, specialties, department and experience; optional filter by exact department or specialty (`doctorService.getDoctorsByFilters`) | Any signed-in user except an administrator |
| check_available_slots | Shows the free time slots of one doctor on one date, with duration and price (`appointmentsService.getAvailableSlots`) | Any signed-in user except an administrator |
| list_my_appointments | Lists the upcoming appointments the user has as a patient, optionally by status (`appointmentsService.getAppointmentsForPatient`) | The user of the token, only their own appointments |
| book_appointment | Books a free slot with a doctor for the user of the token (`appointmentsService.bookAppointment`) | The user of the token, only for themselves; never an administrator |
| cancel_appointment | Cancels an upcoming appointment by its ID (`appointmentsService.cancelAppointment`) | The patient of the appointment or its doctor; never an administrator |

- Transport: JSON-RPC over stdio, with the hand-written protocol loop of Exercise 1 and no SDK (`mcp-server/`).
- User: the server acts as one user, through an ordinary session token in MCP_TOKEN that is checked on every call. Administrator tokens are refused. No tool takes a user ID.
- Not exposed on purpose: administration, documents, profiles, schedules, and the symptom assistant, because symptoms would reach the client's model.
- Data that leaves the app: tool results reach the model of the MCP client (for example Gemini or Claude): names of doctors, free slots, and the user's own appointments. No email, phone number or medical record. Use only a seeded patient with demo data.
- Known limits: logging out is remembered in the memory of the HTTP process, so a token works in the MCP server until it expires (4 hours). A changed role is seen after a new sign-in, as over HTTP.

## UI
<!-- Stack, and the three or more screens. The graded checklist lives in docs/UI.md. -->
- Stack: React 19, React Router 7, Vite, plain CSS. Colours, spacing, font sizes, radii and shadows are tokens in `client/src/styles/variables.css`; `client/test/tokens.test.js` fails on raw values elsewhere. Breakpoints: 640, 900, 1200 px.
- Public screens: home `/`, about `/about`, contact `/contact`, login `/login`, register `/register`, verify email `/verify-email`, doctors `/doctors`, doctor details and booking calendar `/doctors/:doctorId`.
- Signed-in screens: dashboard by role `/dashboard`, appointments `/upcomming-appointments`, documents `/my-documents`, doctor application `/become-a-doctor`, symptom assistant `/symptom-assistant`.
- Role screens: schedule `/schedule` (doctor), staff `/manage-staff` (administrator).
- States: lists use one component for loading, empty and error with "Try again" (`Components/Common/AsyncState.jsx`); success is a toast or a message. Errors are sentences, made in `client/src/services/http.js`.
- Symptom assistant: shows that it is thinking, labels the answer as an automatic suggestion, and says when keyword matching answered instead of the model.
- Accessibility: the target is WCAG 2.2 AA. The main flow works with the keyboard alone. Text contrast does not meet it yet (see Spec vs result). Evidence: `docs/UI.md`.

## Architecture
<!-- Exercise 3. One request traced through every layer, naming the file for each one,
     plus one place where your own code does not match this layering. -->
Cancelling an appointment: `PATCH /api/appointments/:id/cancel` → `server/src/middlewares/session.js` (JWT → `req.user`)
→ `server/src/controllers/appointmentsController.js` (reads the request, maps the error's `statusCode` to the response)
→ `server/src/services/appointmentsService.js#cancelAppointment(appointmentId, actor, reason)` (rules: owner, the appointment's doctor or admin, else 403)
→ `server/src/models/Appointment.js` (Sequelize) → MySQL.

The same service through the other door: MCP `cancel_appointment` → `mcp-server/server.js` (stdio) → `mcp-server/protocol.js`
(JSON-RPC) → `mcp-server/actor.js` (MCP_TOKEN → actor) → `mcp-server/tools.js` (checks the arguments' shape with `validateArgs.js`, shapes the result)
→ `appointmentsService.js#cancelAppointment` → the same model and database. `server/test/mcpLayers.test.js` fails if the MCP server requires anything below the services.

Authorization lives in the service layer: every protected service function receives the authenticated `actor`
and checks it with helpers from `server/src/services/authorization.js`, so the MCP server gets the same rules as HTTP.
Route guards in `server/src/middlewares/guard.js` remain only as an early first line.

Where the code does not match this layering:
- Service errors carry an HTTP `statusCode` (`server/src/utils/errors.js`), although a service should know nothing about HTTP. The MCP server reads it too, to decide which messages the client may see.

## Acceptance criteria
<!-- Every criterion carries an id. A test proves it by naming that id in its title, for example
     test('AC-3 a booking that overlaps another is refused with 409', ...).
     Say who acts, what they see, and what must be true in the database. -->
- [AC-1] A patient who attempts to book an appointment with a doctor during an already reserved time slot sees an error message "Time slot is already booked", and no new row appears in the Appointments table.
- [AC-2] A guest user who navigates to /dashboard without authenticating lands on /login instead.
- [AC-3] An administrator who clicks "Approve" on a pending doctor registration sees the doctor listed as active in the UI, and isActive is set to true in the Doctors table.
- [AC-4] A patient who cancels their upcoming appointment sees it disappear from their upcoming appointments list, and its status updates to cancelled in the Appointments table.
- [AC-5] A doctor who configures a weekly working schedule with specific start and end times sees those time slots rendered on their schedule view, and corresponding records are created in the DoctorSchedules table.
- [AC-6] A user who registers with email and password receives a verification token, and upon clicking the verification link sees a success message while isVerified becomes true in the Users table.
- [AC-7] An authenticated user who invokes the MCP tool list_doctors receives a JSON array of all active doctors matching the database records without hitting the HTTP layer.
- [AC-8] A patient who submits a symptom description to the symptom assistant receives a suggested specialty that exists in the Specialties table, and one row without symptoms or user ID is added to triage_logs.

### Slice 1: sign-in and doctors list
- [AC-9] A visitor who opens /doctors/:id and tries to book an appointment without signing in is shown a message that asks them to log in.
- [AC-10] After signing in with a seeded patient account, /doctors shows the seeded doctors, each with their name, specialty, department, and profile picture.
- [AC-11] Deleting one doctor row in the database and reloading /doctors removes that doctor card from the screen.

### Slice 2: symptom assistant
- [AC-12] A patient who uses the symptom assistant while the model has no key, times out or answers 429 sees a suggestion labelled as keyword matching, and triage_logs stores the fallback reason.
- [AC-13] A patient never sees a specialty that is not in the Specialties table, even when the model returns one.
- [AC-14] A guest who calls POST /api/triage gets 401, and the model is not called.
- [AC-15] A patient who describes an emergency, for example chest pain, sees a message to call 112, and the model is not called.

### Slice 3: MCP server and booking rules
- [AC-16] A patient who calls book_appointment for a reserved slot gets an error result with "Time slot is already booked", and no row is added to appointments.
- [AC-17] A patient who calls cancel_appointment for another patient's appointment gets an error result, and its status does not change.
- [AC-18] A tool call with a missing, invalid, expired or admin MCP_TOKEN gets an error result, and no service function runs.
- [AC-19] A patient who books a past time, a time that is not a slot, or an inactive doctor is refused with 400 or 404 over HTTP and gets an error result over MCP, and no row is added.
- [AC-20] An MCP client that sends any message, including invalid JSON, sees only JSON-RPC lines on stdout, and the server keeps running.
- [AC-21] A patient who calls list_my_appointments sees only their own upcoming appointments.

### Slice 4: user interface
- [AC-22] A patient who uses only the keyboard can sign in, book a free slot, cancel it and sign out, and the focused element is visible at each step.
- [AC-23] A visitor at 320, 380, 768 or 1280 px sees no horizontal scrollbar on any page.
- [AC-24] A visitor below 900 px opens the menu with the Menu button, and Esc closes it and returns focus to the button.
- [AC-25] A user whose request fails sees a readable sentence and a "Try again" button, never the 404 page or raw JSON.
- [AC-26] Every page has one h1, its own title and no axe violations of WCAG 2.2 A or AA.
- [AC-32] A patient who cancels an appointment is asked to confirm first, and choosing No changes nothing.
- [AC-33] A user who refreshes the page stays signed in until the token expires.

## Traceability
<!-- Filled in from Exercise 3 onward: each AC id, and the test that names it. -->
Titles of tests contain the id; `server/test/traceability.test.js` fails if one is missing. Server tests run with `npm test` (models replaced), files in `server/test-db/` with `npm run test:db` (real MySQL), files in `client/e2e/` with `npm run test:e2e` (real browser, API mocked). A test marked `todo` was written before its code and proves nothing yet.

| Criterion | Test | What it proves |
| --- | --- | --- |
| AC-1 | `server/test/appointmentsService.test.js`, `appointmentsRoute.test.js`; `server/test-db/rules.test.js`; `client/e2e/booking.spec.js` | 409 and no row, also when two patients book at once; the message on screen |
| AC-2 | `client/e2e/shell.spec.js` | The redirect |
| AC-3 | `server/test/doctorService.test.js`, `doctorRoute.test.js`; `server/test-db/rules.test.js`; `client/e2e/states.spec.js` | `isActive` and the role change, only for an administrator; the screen |
| AC-4 | `server/test/appointmentsService.test.js`, `otherRoutes.test.js`; `server/test-db/rules.test.js`; `client/e2e/states.spec.js` | The new status; the row leaves the list |
| AC-5 | `server/test/doctorSchedule.test.js`, `doctorRoute.test.js`; `server/test-db/schedule.test.js`; `client/e2e/flows.spec.js` | Saving and reading, only for the approved doctor; a new week replaces the old one in one transaction; one record for each day in the database; the saved hours on screen |
| AC-6 | `server/test/authService.test.js`, `authRoute.test.js`, `models.test.js`; `server/test-db/rules.test.js`; `client/e2e/states.spec.js`, `flows.spec.js` | The token, its 24 hours, `isVerified`, used once; the screens |
| AC-7 | `server/test/mcpTools.test.js`, `doctorService.test.js` | The tool returns the service result; only active doctors |
| AC-8 | `server/test/aiTriageService.test.js`, `modelClient.test.js`, `triageRoute.test.js`; `server/test-db/rules.test.js`; `client/e2e/flows.spec.js` | The suggestion and the log row, with a fake client; the label on screen |
| AC-9 | `client/e2e/booking.spec.js` | The message, and the return to the doctor after the login |
| AC-10 | `server/test/doctorService.test.js`; `server/test-db/migrations.test.js`; `client/e2e/flows.spec.js` | The four fields, with seeded data, and on each card after signing in |
| AC-11 | `server/test-db/migrations.test.js`; `client/e2e/flows.spec.js` | A deleted row leaves the list; the card is gone after a reload |
| AC-12 | `server/test/aiTriageService.test.js`, `modelClient.test.js`, `triageRules.test.js`, `triageRoute.test.js`; `server/test-db/rules.test.js`; `client/e2e/flows.spec.js` | The fallback, its stored reason and its label |
| AC-13 | `server/test/aiTriageService.test.js`, `triageRules.test.js` | An unknown specialty is never returned |
| AC-14 | `server/test/triageRoute.test.js`, `aiTriageService.test.js` | 401, model not called |
| AC-15 | `server/test/triageRules.test.js`, `aiTriageService.test.js`; `client/e2e/flows.spec.js` | Emergency found, model not called; 112 on screen |
| AC-16 | `server/test/mcpTools.test.js`; `server/test-db/rules.test.js` | Error result, no row |
| AC-17 | `server/test/mcpTools.test.js`, `appointmentsService.test.js`, `otherRoutes.test.js`; `server/test-db/rules.test.js` | Error result, 403 over HTTP, status unchanged |
| AC-18 | `server/test/mcpActor.test.js`, `mcpTools.test.js` | Refused tokens, no service runs |
| AC-19 | `server/test/appointmentsService.test.js`, `appointmentsRoute.test.js`, `mcpTools.test.js` | 400 and 404 over HTTP, error results over MCP |
| AC-20 | `server/test/mcpProtocol.test.js`, `mcpStdio.test.js` | Only JSON-RPC on stdout, in the real process |
| AC-21 | `server/test/mcpTools.test.js`, `appointmentsService.test.js`, `otherRoutes.test.js`; `server/test-db/rules.test.js` | Only the user's own appointments |
| AC-22 | `client/e2e/booking.spec.js`, `shell.spec.js`; `client/test/tokens.test.js` | The whole flow without a mouse; visible focus |
| AC-23 | `client/e2e/pages.spec.js`, `booking.spec.js` | Four widths on every page, and the open calendar |
| AC-24 | `client/e2e/shell.spec.js` | Opening, Esc, focus, click outside |
| AC-25 | `client/e2e/states.spec.js`; `client/test/tokens.test.js` | Sentence and "Try again"; no `alert()` |
| AC-26 | `client/e2e/pages.spec.js`, `booking.spec.js`; `client/test/tokens.test.js` | Passes except the contrast tests, which fail |
| AC-32 | `client/e2e/states.spec.js` | No changes nothing, Yes cancels |
| AC-33 | `client/e2e/shell.spec.js` | Refresh, expired token, unreadable token |

## Spec vs result
<!-- After the agent builds the slice: which criteria passed, which it missed or reinterpreted, and what you changed in this spec because of it. -->
State on 2026-12-01.

- Passed: AC-1 to AC-25, AC-32 and AC-33 have passing tests without a database. The database tests (`npm run test:db`) ran on MySQL 8 on 2026-12-01, with migration 013 and the tests of AC-5: all 23 pass. Their first run found that the model of documents named a column that the migrations do not create; it is fixed.
- Coverage (`npm run coverage`): every file in `server/src/services/` 100 % of lines, branches and functions; server, MCP server and client together 95 % of lines, 90 % of branches, 94 % of functions. Not counted: migrations, the seed and `dbSync.js`.
- Missed, AC-26: the contrast of the brand colours is 3.64 (blue), 2.85 (orange), 2.06 (green) and 3.99 (grey text) against 4.5. The author kept these colours on purpose; the contrast tests stay and fail. A theme switcher with a high contrast theme is planned.
- Known problems, each with a test marked `todo`: todo list, phase 10.
- Reinterpreted: browser tests run against a mocked API and server tests against replaced models, so no test uses the screen, the server and the database together.
- Reinterpreted, AC-5: the "time slots" of the schedule view are the start and end of each day, in the form that changes them. The agent first built saving and left out showing it; saving twice added rows. Both are fixed.
- Known problem: after a doctor changes the duration or the start of a day, a free slot may overlap an appointment that is already booked (todo 10.10).
- Missed at first and fixed later: cancelling did not check the owner; the "not in the past" rule was only in the controller; any minute could be booked, so appointments could overlap; inactive doctors could be booked; a failed cancellation was shown as successful; any failure in the doctors pages showed the 404 page; booking was impossible with the keyboard; linking a Google account kept the password of an unverified local account, so somebody who had registered another's email could sign in to it; approving a doctor answered 400 when only the email failed; on a database built by the migrations no document could be read or saved, because the model named another column.
- Changed in this spec: AC-7 uses the name `list_doctors`; AC-8 says what is stored; AC-12 to AC-15 were added with the symptom assistant, AC-16 to AC-21 with the MCP server, AC-22 to AC-26, AC-32 and AC-33 with the interface. AC-27 to AC-31 are reserved for the chat panel, which does not exist yet.
