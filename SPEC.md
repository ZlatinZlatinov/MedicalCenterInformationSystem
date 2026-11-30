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
- Linking: Single account per verified email. If a user signs in with Google and an account with the same email exists, the accounts are linked by setting googleId (and marking isVerified: true) ONLY IF Google reports email_verified === true. If no account exists, a new user is created with provider 'google', null password, and isVerified set to true. Both flows issue the same JWT session token.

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

## Acceptance criteria
<!-- Every criterion carries an id. A test proves it by naming that id in its title, for example
     test('AC-3 a booking that overlaps another is refused with 409', ...).
     Say who acts, what they see, and what must be true in the database. -->
- [AC-1] A patient who attempts to book an appointment with a doctor during an already reserved time slot sees an error message "Time slot
    is already booked", and no new row appears in the Appointments table.
- [AC-2] A guest user who navigates to /dashboard without authenticating lands on /login instead.
- [AC-3] An administrator who clicks "Approve" on a pending doctor registration sees the doctor listed as active in the UI, and isActive
    is set to true in the Doctors table.
- [AC-4] A patient who cancels their upcoming appointment sees it disappear from their upcoming appointments list, and its status updates
    to cancelled in the Appointments table.
- [AC-5] A doctor who configures a weekly working schedule with specific start and end times sees those time slots rendered on their
    schedule view, and corresponding records are created in the DoctorSchedules table. 
- [AC-6] A user who registers with email and password receives a verification token, and upon clicking the verification link sees a
    success message while isVerified becomes true in the Users table.
- [AC-7] An authenticated user who invokes the MCP tool list_doctors receives a JSON array of all active doctors matching the database records without hitting the HTTP layer.
- [AC-8] A patient who submits a symptom description to the symptom assistant receives a suggested specialty that exists in the Specialties table, and one row without symptoms or user ID is added to triage_logs.

### Slice 1: sign-in and doctors list
- [AC-9] A visitor who opens /doctors/:id and tries to book an appointment without signing in is promted a message to login.
- [AC-10] After signing in with a seeded patient account, /doctors shows the seeded doctors, each with their name, specialty, department,
    and profile picture.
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

## Traceability
<!-- Filled in from Exercise 3 onward: each AC id, and the test that names it. -->
| Criterion | Test |
| --- | --- |
| AC-1 |  |

## Spec vs result
<!-- After the agent builds the slice: which criteria passed, which it missed or reinterpreted, and what you changed in this spec because of it. -->
