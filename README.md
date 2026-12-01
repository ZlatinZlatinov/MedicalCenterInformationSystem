# Medical Center Information System (MediCare)

Live: https://medicalcenterinformationsystem.onrender.com

A full-stack web application for managing medical center operations, including appointment scheduling, doctor management, and patient services. The system supports multiple user roles with role-based access control for patients, doctors, nurses, and administrators.

The same business rules are available in two ways: through the HTTP API used by the React client, and through an MCP server used by AI assistants. Goals, non-goals and acceptance criteria are in [`SPEC.md`](SPEC.md).

## Table of Contents

- [Features](#features)
- [Recent Changes](#recent-changes)
- [Use Cases](#use-cases)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Database Setup](#database-setup)
- [Running the Application](#running-the-application)
- [API Endpoints](#api-endpoints)
- [Google Sign-In](#google-sign-in)
- [MCP Server](#mcp-server)
- [Symptom Assistant](#symptom-assistant)
- [Tests and Checks](#tests-and-checks)
- [Database Models](#database-models)
- [Authentication & Authorization](#authentication--authorization)
- [Role Permissions](#role-permissions)
- [Known Limitations](#known-limitations)

## Features

- **User Authentication & Registration**
  - User registration with email verification
  - Sign-in with Google, linked to the same account by verified email
  - Secure login with JWT token-based authentication
  - Password hashing with bcrypt
  - Email verification tokens with expiration

- **Role-Based Access Control**
  - Four user roles: Admin, User (Patient), Doctor, Nurse
  - Protected routes based on user roles
  - Role-specific dashboards and functionalities

- **Doctor Management**
  - Doctor registration and profile management
  - Doctor profiles with specialties and departments
  - License number validation
  - Profile picture uploads
  - One doctor can have several specialties, one of them primary
  - NZOK (National Health Insurance Fund) support
  - Doctor approval workflow by administrators

- **Appointment System**
  - Book a free slot with an approved doctor; times are in the Europe/Sofia time zone
  - Double booking is refused, also when two patients book at the same moment
  - A cancelled slot can be booked again
  - View upcoming appointments
  - Appointment status tracking (pending, confirmed, completed, cancelled, no-show)
  - Appointment cancellation with reason tracking
  - Support for initial and follow-up appointments
  - Appointment duration and pricing management

- **Doctor Schedule Management**
  - Weekly schedule configuration
  - Time slot availability management
  - Appointment duration settings
  - Free and paid appointment options
  - Schedule availability toggling
  - Viewing and changing the saved week; saving replaces the whole week at once

- **Admin Dashboard**
  - List of doctors with filters
  - Approving and declining doctors

- **Patient Dashboard**
  - View and cancel upcoming appointments
  - Access to doctor information and the symptom assistant

- **Documents**
  - Upload, list and download medical documents (PDF, DOCX, PNG, JPEG, up to 10MB)
  - Doctors and administrators can upload through the API on behalf of a patient

- **Doctor Dashboard**
  - Manage personal schedule
  - View and cancel appointments

- **Symptom Assistant**
  - Suggests a specialist from a description of symptoms (not a diagnosis)
  - Uses an AI model when one is configured, keyword rules otherwise
  - Emergency descriptions show 112 and are not sent to the model

- **MCP Server**
  - An AI assistant can find doctors and free slots, and list, book and cancel appointments
  - Acts as one signed-in user, with the same rules as the HTTP API

- **User Interface**
  - Works with the keyboard alone and on screens from 320 px
  - Loading, empty, error and success states; confirmation before cancelling or declining
  - The session survives a page refresh until the token expires

- **Email Notifications**
  - Email verification on registration
  - Appointment confirmation emails
  - Doctor approval notifications

## Recent Changes

November and December 2026, newest first.

| Area | What changed |
| --- | --- |
| Doctor schedule | A doctor sees the saved week, including the weekend, and changes it. Saving replaces the week in one transaction. Migration 013 allows one record per doctor and day. |
| Tests and coverage | Every acceptance criterion has a test that names it. Coverage gate: 100 % for each service, 80 % overall. New tests on a real MySQL database. |
| Security | Linking a Google account removes the password of an account that nobody had verified, so somebody who registered another person's email cannot keep access. |
| Fixes | Documents work on a database built by the migrations. A failed email no longer makes an approval look failed. |
| Automatic checks | GitHub Actions run the structural checks, the server tests, the coverage gate and the database tests. |
| User interface | Design tokens, shared components, mobile menu, keyboard navigation, readable errors with "Try again", lists of documents with download. |
| MCP server | Five tools over the service layer. The booking rules moved from the controller to the service, so they apply to HTTP and MCP. |
| Symptom assistant | Suggests a specialty with a model, or with keyword rules when the model is not available. |
| Validation | Every route that accepts input validates it and answers in one error format. |
| Authorization | Each protected service checks the rights of the user. A user can no longer cancel another patient's appointment or upload documents in another's name. |
| Google sign-in | Sign-in with Google, linked to the existing account with the same verified email. |
| Database | Numbered migrations; doctors and specialties are many-to-many. |

When updating an existing database, run `npm run db:migrate` in `server/`. **Migration 013 deletes duplicate schedule records** (the newest one for each doctor and day stays) and they cannot be restored: make a copy of `doctors_schedule` and deploy the new code first.

## Use Cases

### Actors

| Actor | Description |
| --- | --- |
| Guest | A visitor who is not signed in |
| Patient | A signed-in user with the role `user` |
| Doctor | A user whose application was approved by an administrator |
| Nurse | A signed-in user with the same rights as a patient |
| Administrator | Manages doctors |
| AI assistant | An MCP client that acts as one signed-in user, never as an administrator |

### Overview

The criteria (AC) are described in [`SPEC.md`](SPEC.md).

| ID | Use case | Actor | Where | Criteria |
| --- | --- | --- | --- | --- |
| UC-1 | Register and verify the email | Guest | `/register`, `/verify-email` | AC-6 |
| UC-2 | Sign in with email or Google | Guest | `/login`, `/register` | AC-2, AC-33 |
| UC-3 | Browse doctors by department and specialty | Anyone | `/doctors` | AC-10, AC-11 |
| UC-4 | Book an appointment | Patient | `/doctors/:doctorId` | AC-1, AC-9, AC-19, AC-22 |
| UC-5 | View and cancel appointments | Patient, doctor | `/upcomming-appointments` | AC-4, AC-32 |
| UC-6 | Get a suggested specialist | Patient | `/symptom-assistant` | AC-8, AC-12 to AC-15 |
| UC-7 | Upload, list and download documents | Any signed-in user | `/my-documents` | - |
| UC-8 | Apply to become a doctor | Patient | `/become-a-doctor` | - |
| UC-9 | Approve or decline a doctor | Administrator | `/manage-staff` | AC-3 |
| UC-10 | Set the weekly schedule | Doctor | `/schedule` | AC-5 |
| UC-11 | Book or cancel through an AI assistant | AI assistant | MCP server | AC-7, AC-16 to AC-21 |

### Diagram

Mermaid has no use-case diagram type, so this one is a flowchart: actors are rounded boxes, use cases are ovals inside the system. A dotted arrow marked «include» means that one use case uses another.

```mermaid
flowchart LR
    Guest("👤 Guest")
    Patient("👤 Patient or nurse")
    Doctor("👤 Doctor")
    Admin("👤 Administrator")
    AI("🤖 AI assistant")

    subgraph System["MediCare"]
        UC1(["UC-1 Register and verify the email"])
        UC2(["UC-2 Sign in with email or Google"])
        UC3(["UC-3 Browse doctors"])
        UC6(["UC-6 Get a suggested specialist"])
        UC8(["UC-8 Apply to become a doctor"])
        UC4(["UC-4 Book an appointment"])
        UC11(["UC-11 Book or cancel through MCP"])
        UC5(["UC-5 View and cancel appointments"])
        UC7(["UC-7 Upload, list and download documents"])
        UC10(["UC-10 Set the weekly schedule"])
        UC9(["UC-9 Approve or decline a doctor"])
    end

    Google("⚙️ Google")
    Mail("⚙️ Email server")
    Mail2("⚙️ Email server")
    Model("⚙️ AI model, optional")
    Azure("⚙️ Azure Blob Storage")

    Guest ---- UC1
    Guest ---- UC2
    Guest ---- UC3
    Patient ---- UC3
    Patient ---- UC6
    Patient ---- UC8
    Patient ---- UC4
    Patient ---- UC5
    AI --- UC11
    Patient ---- UC7
    Doctor ---- UC5
    Doctor ---- UC7
    Doctor ---- UC10
    Admin ---- UC7
    Admin ---- UC9

    UC11 -. "«include»" .-> UC4
    UC11 -. "«include»" .-> UC5

    UC1 --- Mail
    UC2 --- Google
    UC4 --- Mail
    UC6 --- Model
    UC7 --- Azure
    UC9 --- Mail2
```

UC-4 to UC-10 need a signed-in user (UC-2); UC-11 needs the token of one, and also lists the doctors as UC-3 does. To keep the diagram readable, only the main actors of each use case are connected.

### UC-1: Register and verify the email
1. The guest enters name, phone number, email and password.
2. The system creates an unverified account and sends a link that is valid for 24 hours.
3. The guest opens the link and the account becomes verified.

**Otherwise:** the email is already used → "User already exists!"; the link is expired or already used → an error, and the account stays as it was. Sign-in is refused until the email is verified.

### UC-2: Sign in with email or Google
1. The guest enters email and password, or chooses a Google account.
2. The system checks them and returns a session token that is valid for 4 hours.
3. The user returns to the page that asked for a login.

**Otherwise:** wrong email or password → one general message; Google does not report a verified email → refused. See [Google Sign-In](#google-sign-in).

### UC-4: Book an appointment
1. The patient opens a doctor, chooses a date and sees the free slots.
2. The patient chooses a slot and books it.
3. The system saves a confirmed appointment and sends an email.

**Otherwise:** a guest is asked to log in; the slot was just taken → "Time slot is already booked"; the patient has another appointment at the same time, the time is in the past or is not a slot, or the doctor is not approved → refused with the reason. If only the email fails, the booking stays valid.

### UC-5: View and cancel appointments
1. The patient or the doctor opens the list of upcoming appointments.
2. The user chooses Cancel and confirms.
3. The appointment becomes `cancelled`, leaves the list, and its slot is free again.

**Otherwise:** choosing No changes nothing; a past or already cancelled appointment, or one of other people, is refused.

### UC-6: Get a suggested specialist
1. The patient describes symptoms in 10 to 500 characters.
2. The system suggests a specialty that exists in the database, with a link to its doctors.

**Otherwise:** an emergency → the message to call 112; the model is not available → a suggestion by keywords, labelled as such; nothing matches → the patient is offered all doctors.

### UC-8 and UC-9: Become a doctor
1. The patient sends department, specialty, license number, experience, description and a picture.
2. The administrator opens the pending doctors and approves or declines the application.
3. On approval the profile becomes active, the user gets the role `doctor`, and an email is sent.
4. The doctor signs in again to get a token with the new role.

**Otherwise:** a declined profile is not shown in the list of doctors and cannot be booked.

### UC-10: Set the weekly schedule
1. The doctor opens the schedule and sees the saved week.
2. The doctor chooses working days, hours, slot duration and price, and saves.
3. The new week replaces the old one, and patients see the new free slots.

**Otherwise:** the start is not before the end → refused; saving fails → the old week stays. Appointments that are already booked are not changed.

### UC-11: Book or cancel through an AI assistant
1. The user asks, for example, "When is the dermatologist free on Monday? Book the first slot."
2. The assistant calls `list_doctors`, `check_available_slots` and, after the user confirms, `book_appointment`.
3. The service applies the same rules as in UC-4 and the appointment is visible in the web application.

**Otherwise:** the token is missing, invalid, expired or of an administrator → an error, and nothing is done; another patient's appointment → refused. See [MCP Server](#mcp-server).

## Technology Stack

### Frontend
- **React 19** - Modern UI library
- **Vite** - Fast build tool and development server
- **React Router 7** - Client-side routing
- **Lucide React** - Icon library
- **@react-oauth/google** - Google sign-in button
- **CSS3** - Plain CSS with design tokens, no framework

### Backend
- **Node.js** - JavaScript runtime
- **Express 5** - Web application framework
- **Sequelize 6** - SQL ORM for database management
- **MySQL2** - MySQL database driver
- **sequelize-cli** - Numbered migrations

### Authentication & Security
- **JSON Web Tokens (JWT)** - Token-based authentication
- **bcrypt** - Password hashing
- **google-auth-library** - Verification of Google ID tokens
- **Helmet** - Security middleware
- **CORS** - Cross-origin resource sharing
- **express-validator** - Request validation

### Additional Services
- **Nodemailer** - Email service for notifications
- **Multer** - File upload handling
- **Luxon** - Dates in the time zone of the clinic
- **Azure Blob Storage** - Patient documents
- **Cloudinary** - Profile pictures in production
- **Google Gemini or Ollama** - Optional model of the symptom assistant
- **Model Context Protocol (MCP)** - Own JSON-RPC server over stdio, no SDK
- **Playwright, axe, node:test** - Tests
- **monocart-coverage-reports** - Coverage

## Architecture

```mermaid
flowchart LR
    Browser[React client] -->|HTTP| Controllers[Routes and controllers]
    Assistant[AI assistant] -->|JSON-RPC over stdio| MCP[MCP tools]
    Controllers --> Services[Services: rules and rights]
    MCP --> Services
    Services --> Models[Sequelize models]
    Models --> DB[(MySQL)]
```

Rules and rights are checked in the services, so both ways in get the same answers. Guards on the routes are only an early first check. Known exceptions are listed in [`SPEC.md`](SPEC.md).

## Project Structure

```
MedicalCenterInformationSystem/
├── client/                 # React frontend application
│   ├── public/            # Static assets
│   │   └── images/        # Image files
│   ├── src/
│   │   ├── Components/    # React components
│   │   │   ├── Common/    # Shared states, toasts, dialogs, forms
│   │   │   ├── NavBar/    # Navigation bar
│   │   │   ├── Footer/    # Footer component
│   │   │   └── SiteMain/  # Main application routes
│   │   │       ├── HomePage/
│   │   │       ├── AboutPage/
│   │   │       ├── ContactPage/
│   │   │       ├── LoginPage/
│   │   │       ├── RegisterPage/
│   │   │       ├── Dashboard/        # Role-specific dashboards
│   │   │       ├── DoctorsList/
│   │   │       ├── DoctorDetails/
│   │   │       ├── DoctorSchedule/
│   │   │       ├── DoctorRegister/
│   │   │       ├── Upcomming/        # Upcoming appointments
│   │   │       ├── AdminManagement/
│   │   │       ├── MyDocuments/
│   │   │       ├── SymptomAssistant/
│   │   │       ├── ProtectedRoutes/  # Route guards
│   │   │       └── VerifyEmail/
│   │   ├── Contexts/      # React context providers
│   │   ├── Hooks/         # Custom React hooks
│   │   ├── services/      # API service functions
│   │   ├── Constants/     # Application constants
│   │   ├── styles/        # CSS stylesheets, tokens in variables.css
│   │   └── utils/         # Dates, focus, session
│   ├── e2e/               # Browser tests (API mocked)
│   ├── test/              # Design token and contrast tests
│   ├── package.json
│   └── vite.config.js
│
├── mcp-server/            # MCP server over the service layer
│   ├── server.js          # stdio
│   ├── protocol.js        # JSON-RPC
│   ├── actor.js           # Session token -> user
│   ├── tools.js           # The tools
│   ├── validateArgs.js    # Argument checks
│   └── env.js             # Process setup
├── checks/                # Self-checks of the course
├── .github/workflows/     # GitHub Actions
├── SPEC.md                # Specification and acceptance criteria
├── AGENTS.md              # Instructions for AI agents
├── package.json           # Root scripts: start, dev, test, check, mcp
│
└── server/                # Node.js backend application
    ├── src/
    │   ├── config/        # Configuration files
    │   │   ├── db.js      # Database configuration
    │   │   ├── expressInit.js  # Express setup
    │   │   ├── routes.js  # API routes
    │   │   ├── config.js  # Migration configuration
    │   │   ├── mail.js    # Email configuration
    │   │   ├── cloudinary.js   # Profile pictures in production
    │   │   └── fileStorage.js  # File upload config
    │   ├── controllers/   # Request handlers
    │   │   ├── authController.js
    │   │   ├── doctorController.js
    │   │   ├── appointmentsController.js
    │   │   ├── adminController.js
    │   │   ├── documentController.js
    │   │   ├── internalController.js
    │   │   └── triageController.js
    │   ├── integrations/  # The model provider (modelClient.js)
    │   ├── migrations/    # Numbered migrations
    │   ├── services/      # Business logic
    │   │   ├── aiTriageService.js
    │   │   ├── triageRules.js
    │   │   ├── authorization.js
    │   │   ├── authService.js
    │   │   ├── doctorService.js
    │   │   ├── appointmentsService.js
    │   │   ├── adminService.js
    │   │   ├── userServices.js
    │   │   ├── doctorSchedule.js
    │   │   ├── documentsService.js
    │   │   ├── blobStorageService.js
    │   │   ├── internalService.js
    │   │   └── tokenService.js
    │   ├── models/        # Sequelize models
    │   │   ├── User.js
    │   │   ├── Doctor.js
    │   │   ├── DoctorSpecialty.js  # doctors <-> specialties (M:N)
    │   │   ├── Document.js
    │   │   ├── TriageLog.js
    │   │   ├── Appointment.js
    │   │   ├── DoctorSchedule.js
    │   │   ├── Departments.js
    │   │   ├── Specialties.js
    │   │   ├── Nurse.js
    │   │   └── EmailToken.js
    │   ├── middlewares/   # Express middlewares
    │   │   ├── guard.js    # Authentication guards
    │   │   ├── session.js  # Session management
    │   │   └── validate.js # Validation errors
    │   ├── utils/         # Utility functions
    │   │   ├── jwt.js     # JWT token handling
    │   │   ├── dbSync.js  # Database synchronization
    │   │   ├── seedDatabase.js  # Database seeding
    │   │   ├── clinicTime.js    # Dates in Europe/Sofia
    │   │   ├── errors.js        # Service errors
    │   │   ├── errorParser.js
    │   │   └── blacklist.js
    │   └── constants/     # Server-side constants
    ├── test/              # Server tests
    ├── test-db/           # Tests on a real MySQL database
    ├── coverage.mjs       # Coverage and its gate
    ├── uploads/           # Uploaded files directory
    ├── package.json
    └── index.js           # Application entry point
```

## Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (v22.18 or higher; developed on v24)
- **npm** (comes with Node.js)
- **MySQL** (v8.0 or higher)
- **Git** (for cloning the repository)

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd MedicalCenterInformationSystem
   ```

2. **Install frontend dependencies**
   ```bash
   cd client
   npm install
   ```

3. **Install backend dependencies**
   ```bash
   cd ../server
   npm install
   ```

## Configuration

### Environment Variables

Create a `.env` file in the `server/` directory with the following variables:

#### Database Configuration
```env
DB_NAME=your_database_name
DB_USER=your_mysql_username
DB_PASS=your_mysql_password
DB_HOST=localhost
DB_PORT=3306
DB_SSL=false
```

#### Server Configuration
```env
PORT=3033
CLIENT_URL=http://localhost:5173
SERVER_URL=http://localhost:3033
NODE_ENV=development
```

#### Cloudinary (required when `NODE_ENV=production`)
Profile pictures are stored locally under `uploads/` in development. In production they are uploaded to Cloudinary (JPEG/PNG, max 5MB).

```env
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

#### JWT Configuration
```env
JWT_SECRET=your_secret_jwt_key_here
```

#### Google sign-in
Use the same client ID in `server/.env` and in `client/.env`. See [Google Sign-In](#google-sign-in) for how to create it. No client secret is used.

```env
GOOGLE_CLIENT_ID=your_client_id
```

#### Azure Blob Storage (patient documents)
Required: the server does not start without a valid connection string. The default container is `medical-documents`.

```env
AZURE_STORAGE_CONNECTION_STRING=your_connection_string
AZURE_STORAGE_CONTAINER_NAME=your_container
```

#### Email Configuration (SMTP)
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
SMTP_SENDER=your_email@gmail.com
```

> **Note**: For Gmail, you'll need to generate an App Password. For other email providers, adjust the SMTP settings accordingly.

#### AI model (optional)
The symptom assistant works without a model by using keyword rules. Use a hosted model only locally and with demo data.

```env
MODEL_PROVIDER=gemini
GEMINI_API_KEY=your_api_key
MODEL_NAME=gemini-3.5-flash-lite
MODEL_TIMEOUT_MS=5000
```

To use a local model through Ollama (for example MedGemma) instead:

```env
MODEL_PROVIDER=ollama
MODEL_NAME=name_shown_by_ollama_list
MODEL_BASE_URL=http://localhost:11434
MODEL_TIMEOUT_MS=30000
```

#### MCP server (optional)
The session token of the user the MCP server acts for. It can be exported in the shell instead. See [MCP Server](#mcp-server).

```env
MCP_TOKEN=
```

### Client

Create a `.env` file in the `client/` directory:

```env
VITE_SERVER_URL=http://localhost:3033
VITE_GOOGLE_CLIENT_ID=your_client_id
```

## Database Setup

1. **Create MySQL Database**
   ```sql
   CREATE DATABASE your_database_name;
   ```

2. **Run the Migrations**
   Navigate to the `server/` directory and run:
   ```bash
   npm run db:migrate
   ```
   Every schema change is a numbered migration in `server/src/migrations/`. `npm run db:migrate:status` shows what has run, `npm run db:migrate:undo` reverts the last one. `npm run sync:db` is for experiments only: it changes the tables without a migration.

3. **Seed Database (Optional)**
   To populate the database with sample data:
   ```bash
   npm run seed:db
   ```
   This will create sample departments, specialties, users of every role, doctors with schedules, and appointments. The number of users is random. Emails are `admin1@medicalcenter.bg`, `doctor1@medicalcenter.bg`, `nurse1@medicalcenter.bg`, `patient1@example.bg` and so on; the shared password is printed at the end.

   Use the seed only on an empty local database. `npm run seed:db -- --clear` **deletes the existing data** first.

## Running the Application

### Development Mode

Run each command from the root folder, in its own terminal.

1. **Start the Backend Server**
   ```bash
   npm run dev:server
   ```
   The server will start on `http://localhost:3033` (or the port specified in your `.env` file).

2. **Start the Frontend Development Server**
   ```bash
   npm run dev:client
   ```
   The frontend will be available at `http://localhost:5173` (default Vite port).

### Production Build

1. **Build the Frontend**
   ```bash
   cd client
   npm run build
   ```
   This creates an optimized production build in the `client/dist/` directory.

2. **Preview Production Build**
   ```bash
   npm run preview
   ```

3. **Start the Backend** (from the root folder)
   ```bash
   npm start
   ```

## API Endpoints

All paths start with `/api`. Protected routes need `Authorization: Bearer <token>`. The rules are checked again in the service layer.

Invalid input is answered with 400 and one format:

```json
{ "message": "readable text", "errors": [{ "field": "...", "msg": "..." }] }
```

Other errors have only `message`: 401 not signed in or wrong role, 403 not allowed, 404 not found, 409 conflict. Unexpected errors are usually 500.

### Authentication (`/auth`)
| Request | What it does | Who |
| --- | --- | --- |
| `POST /auth/register` | Registers a user and sends a verification email | Guest |
| `POST /auth/login` | Signs in with email and password | Guest |
| `POST /auth/google` | Signs in with a Google ID token | Guest |
| `POST /auth/verify-email` | Verifies an email with a token | Anyone |
| `GET /auth/logout` | Signs out | Signed-in user |

### Doctors (`/doctor`)
| Request | What it does | Who |
| --- | --- | --- |
| `GET /doctor` | Lists active doctors; optional `department`, `specialty` | Anyone |
| `GET /doctor/:doctorId` | One doctor | Anyone |
| `GET /doctor/:doctorId/schedule` | Free slots on a `date` (YYYY-MM-DD) | Anyone |
| `POST /doctor/register` | Applies to become a doctor, with a picture | Signed-in user |
| `GET /doctor/schedule` | The saved weekly schedule of the signed-in doctor | Approved doctor |
| `POST /doctor/schedule` | Saves a weekly schedule; replaces the old one | Approved doctor |
| `PATCH /doctor/:doctorId/approve` | Approves a doctor | Administrator |
| `PATCH /doctor/:doctorId/decline` | Declines a doctor | Administrator |

### Appointments (`/appointments`)
| Request | What it does | Who |
| --- | --- | --- |
| `POST /appointments` | Books a slot | Signed-in user, for themselves |
| `GET /appointments/patient/:patientId` | Upcoming appointments of a patient; optional `status` | The patient or an administrator |
| `GET /appointments/doctor/:doctorId` | Upcoming appointments of a doctor (the user ID of the doctor); optional `filter`: `today`, `week`, `month`, `all` | That doctor |
| `PATCH /appointments/:id/cancel` | Cancels an appointment | Its patient, its doctor or an administrator |

### Documents (`/document`)
| Request | What it does | Who |
| --- | --- | --- |
| `POST /document` | Uploads a file | Signed-in user; on behalf of another: doctor or administrator |
| `GET /document` | Lists documents | Signed-in user, own documents; administrator, all |
| `GET /document/:documentId/download` | Downloads a document | Owner, uploader or administrator |
| `DELETE /document/:documentId` | Deletes a document | Owner, uploader or administrator |

### Symptom Assistant (`/triage`)
| Request | What it does | Who |
| --- | --- | --- |
| `POST /triage` | Suggests a specialty for `{ "symptoms": "..." }` | Signed-in user |

### Other
| Request | What it does | Who |
| --- | --- | --- |
| `GET /admin/staff` | Lists doctors; optional `filter`: `pending`, `approved`, `doctors`, `declined`, `nurses` (always empty) | Administrator |
| `GET /internal/specialties-departments` | Lists specialties and departments for forms | Signed-in user |

## Google Sign-In

Users can sign in with Google on `/login` and `/register`. Google proves who the user is; after that the application uses its own session token, the same as for a password.

```mermaid
sequenceDiagram
    participant U as Browser
    participant G as Google
    participant S as Server
    participant D as MySQL
    U->>G: Google button
    G-->>U: ID token
    U->>S: POST /api/auth/google { idToken }
    S->>S: Verify signature, expiry, audience (google-auth-library)
    S->>S: Require a verified email
    S->>D: Find the user by email
    S->>D: Link the account or create a new one
    S-->>U: User and session token (JWT, 4 hours)
```

### How accounts are linked

There is one account per email.

| Situation | Result |
| --- | --- |
| No account with this email | A new account: role `user`, provider `google`, verified, no password and no phone number |
| A verified local account | `googleId` is saved; the password still works, so the user can sign in both ways |
| A local account that nobody verified | `googleId` is saved, the account becomes verified and **its password is removed**, because somebody else may have registered the address |
| An account that is already linked | Signs in |
| Google does not report a verified email | Refused |

### Responses of `POST /api/auth/google`

| Status | When |
| --- | --- |
| 200 | `{ id, username, email, role, accessToken }` |
| 400 | The token is missing, contains no email, or the user is already signed in |
| 401 | The token is invalid, expired or issued for another application |
| 403 | Google has not verified the email |

### Setup

1. In the [Google Cloud console](https://console.cloud.google.com) create an OAuth client ID of type **Web application**. The application can stay in "Testing" mode with yourself as a test user.
2. Add each address of the client as an **Authorized JavaScript origin**, for example `http://localhost:5173` and the live address. The button returns an ID token directly to the page, so no client secret is needed.
3. Put the client ID in both files and restart both applications:
   ```env
   # server/.env
   GOOGLE_CLIENT_ID=your_client_id.apps.googleusercontent.com

   # client/.env
   VITE_GOOGLE_CLIENT_ID=your_client_id.apps.googleusercontent.com
   ```

> **Important**: always set `GOOGLE_CLIENT_ID` on a server that other people can reach. Without it the server does not check for which application a Google token was issued.

Code: `server/src/services/authService.js` (`loginWithGoogle`), `client/src/services/authService.js`, `client/src/App.jsx`.

## MCP Server

`mcp-server/` lets an AI assistant use the application as one signed-in user. MCP (Model Context Protocol) is a standard way to give an assistant tools that it can call. The assistant starts the server as a local process; it has no port and is not part of the public deployment.

### How a call works

1. The assistant writes one line of JSON-RPC to stdin.
2. `protocol.js` reads the message and finds the tool.
3. `actor.js` turns `MCP_TOKEN` into a user. The token is checked on every call.
4. `validateArgs.js` checks the arguments against the schema of the tool.
5. `tools.js` calls the same service function as the HTTP API.
6. The service checks the rules and the rights, and the result goes back on stdout.

### Tools

| Tool | Arguments (\* required) | What it does | Who |
| --- | --- | --- | --- |
| `list_doctors` | `department`, `specialty` (exact names) | Lists the active doctors | Any signed-in user |
| `check_available_slots` | `doctorId`\*, `date`\* (YYYY-MM-DD) | Shows a doctor's free slots, duration and price | Any signed-in user |
| `list_my_appointments` | `status` | Lists the user's upcoming appointments as a patient | Only the user's own |
| `book_appointment` | `doctorId`\*, `date`\*, `time`\* (HH:MM), `isInitial`, `isNzok` | Books a slot and sends a confirmation email | The user, for themselves |
| `cancel_appointment` | `appointmentId`\*, `reason` (up to 500 characters) | Cancels an upcoming appointment | Its patient or its doctor |

An administrator cannot call any of them. No tool takes a user ID: the user is always the one of the token.

Administration, documents, profiles, schedules and the symptom assistant are not exposed on purpose.

### Setup

The database must be migrated and seeded, and `server/.env` filled in.

1. Start the backend and sign in as a seeded patient:
   ```bash
   curl -s -X POST http://localhost:3033/api/auth/login -H 'Content-Type: application/json' \
     -d '{"email":"patient1@example.bg","password":"your_password"}'
   ```
2. Put the returned `accessToken` in the environment, or in `server/.env`. It expires after 4 hours; then sign in again.
   ```bash
   export MCP_TOKEN=the_access_token
   ```
3. Start an MCP client **from the project folder, in the same terminal**:

   **Gemini CLI** reads `.gemini/settings.json`, where the server is named `my-project`:
   ```bash
   gemini mcp list
   gemini
   ```

   **Claude Code**:
   ```bash
   claude mcp add medicare -e MCP_TOKEN="$MCP_TOKEN" -- node "$PWD/mcp-server/server.js"
   claude
   ```
   This stores the token in the settings of Claude Code. Remove it afterwards with `claude mcp remove medicare`.

   **Other clients** should run `node mcp-server/server.js` with `MCP_TOKEN` in the environment.
4. Type `/mcp` in the client. It should show five tools.

### Examples

| You ask | Tools |
| --- | --- |
| Which dermatologists work in the center? | `list_doctors` |
| When is the first one free on Monday? | `check_available_slots` |
| Book the first free slot. | `book_appointment` |
| What appointments do I have? | `list_my_appointments` |
| Cancel that appointment. | `cancel_appointment` |

To try it without an assistant (the first two messages need no token and no database):

```bash
printf '%s\n' \
  '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18"}}' \
  '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' \
  '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_doctors","arguments":{}}}' \
  | npm run --silent mcp
```

### Errors

| Case | Answer |
| --- | --- |
| Invalid JSON, invalid message, unknown method, unknown tool | JSON-RPC error -32700, -32600, -32601, -32602 |
| Missing, invalid, expired or administrator token | Tool result with `isError: true` |
| Wrong arguments, or the service refuses | Tool result with `isError: true` and the reason |
| Unexpected error | A general message; stderr gets only the names of the tool and the error |

### Security

- The server does what its user may do, and nothing more. Keep the token secret and do not commit it.
- Tool results reach the model of the MCP client: names of doctors, free slots and the user's own appointments. **Use a seeded patient and demo data only.**
- Results contain no emails, phone numbers or documents. Messages, arguments and the token are never logged.
- Signing out in the web application does not stop the token in the MCP server; it works until it expires.

## Symptom Assistant

A signed-in user describes symptoms and gets a suggested specialty. It is not a diagnosis.

1. Emergency rules run first. A match shows 112 and the model is not called.
2. Emails, phone numbers and similar long numbers are removed from the text.
3. The model answers, with a time limit (5 seconds by default) and at most 5 calls per user per minute.
4. The answer is checked: the specialty must exist in the database.
5. Without a key, or if the model is slow, limited or wrong, keyword rules answer and the user is told.

Symptoms are never stored or logged. One row in `triage_logs` keeps only the source, specialty, reason for the fallback, model and duration. The model is for local use and demo data; the public deployment uses the keyword rules.

## Tests and Checks

Run from the root folder. Only `test:db` needs a database; no test needs a mail server or a model key.

| Command | What it runs |
| --- | --- |
| `npm test` | Server tests, then client token tests |
| `npm run test:e2e` | Browser tests with Playwright and axe, API mocked |
| `npm run coverage` | Server and browser tests; fails under 100 % for a service or 80 % overall. Report: `coverage/report/index.html` |
| `npm run coverage:server` | The same for the server only, without a browser |
| `npm run test:db` | Migrations, seed and rules on a real MySQL database |
| `npm run check` | Structural checks of `SPEC.md` and the repository |

The contrast tests of the client fail on purpose: the brand colours are kept until a high contrast theme exists. `npm test` therefore ends with an error after the server tests pass. The coverage leaves out the contrast tests. The checks, the server tests, the coverage and the database tests also run in GitHub Actions (`.github/workflows/checks.yml`).

Each acceptance criterion in `SPEC.md` has an ID, and a test whose title contains it. The traceability table there lists them.

Tests marked `todo` describe what is not implemented yet. They do not fail the run.

`test:db` **deletes everything** in the database it uses. It accepts only a database on this machine whose name ends in `_test`, for example:

```bash
docker run --rm -d --name medicare-test-db -p 3307:3306 -e MYSQL_ALLOW_EMPTY_PASSWORD=yes -e MYSQL_DATABASE=medicare_test mysql:8.0
TEST_DB_PORT=3307 TEST_DB_USER=root TEST_DB_NAME=medicare_test npm run test:db
```

## Database Models

### ER Diagram

The tables as the migrations 001 to 013 create them. Not shown: `created_at` and `updated_at` (`triage_logs` has only `created_at`), and the table `SequelizeMeta` of the migrations.

```mermaid
erDiagram
    users ||--o{ doctors : "has profile (user_id)"
    users ||--o{ nurse : "has profile (user_id)"
    users ||--o{ emailtoken : "verifies with (user_id)"
    users |o--o{ appointments : "books (patient_id)"
    users |o--o{ appointments : "cancels (cancelled_by)"
    users ||--o{ documents : "owns (owner_id)"
    users ||--o{ documents : "uploads (uploaded_by)"
    departments ||--o{ doctors : "employs"
    departments ||--o{ nurse : "employs"
    specialties ||--o{ nurse : "qualifies"
    doctors ||--o{ doctor_specialties : "has"
    specialties ||--o{ doctor_specialties : "given to"
    doctors ||--o{ doctors_schedule : "works by"
    doctors ||--o{ appointments : "receives"
    specialties |o--o{ triage_logs : "suggested in"

    users {
        uuid id PK
        varchar username
        varchar email UK
        varchar password "nullable, bcrypt hash"
        enum role "admin, user, doctor, nurse"
        varchar google_id UK "nullable"
        enum provider "local, google"
        boolean is_verified
        varchar phone_number UK "nullable"
        varchar verification_code UK "nullable"
        datetime deleted_at "nullable, soft delete"
    }
    departments {
        int id PK
        varchar name
    }
    specialties {
        int id PK
        varchar name
    }
    doctors {
        int id PK
        uuid user_id FK
        int department_id FK
        varchar license_number
        varchar education "nullable"
        text description
        int experience "nullable, years"
        boolean is_active "approved"
        boolean is_nzok
        varchar profile_picture
    }
    doctor_specialties {
        int id PK
        int doctor_id FK "unique with specialty_id"
        int specialty_id FK
        boolean is_primary
    }
    nurse {
        int id PK
        uuid user_id FK
        int department_id FK
        int specialty_id FK
        varchar license_number
        int experience "nullable, years"
        varchar profile_picture
        boolean is_active
    }
    doctors_schedule {
        int id PK
        int doctor_id FK "unique with day_of_week"
        enum day_of_week "Monday to Sunday"
        boolean is_available
        time start_time "nullable"
        time end_time "nullable"
        int duration "minutes"
        boolean is_free
        decimal price
    }
    appointments {
        int id PK
        int doctor_id FK
        uuid patient_id FK "nullable"
        date appointment_date
        time appointment_time
        enum status "pending, confirmed, completed, cancelled, no-show"
        boolean is_initial "nullable"
        boolean is_nzok "nullable"
        int duration "minutes"
        decimal price
        datetime cancelled_at "nullable"
        uuid cancelled_by FK "nullable"
        text cancellation_reason "nullable"
        datetime date_time "nullable"
        tinyint active_slot "computed, NULL when cancelled"
    }
    documents {
        uuid document_id PK
        uuid owner_id FK
        uuid uploaded_by FK
        varchar document_name
        varchar document_path "path in Azure"
        enum document_type "discharge_summary, lab_result, imaging_result, prescription, referral, other"
        varchar mime_type "nullable"
        int file_size "nullable"
        boolean is_encrypted
        varchar encryption_key_id "nullable"
        varchar encryption_iv "nullable, not used"
        varchar check_sum "SHA-256"
        enum status "active, archived, deleted"
        datetime deleted_at "nullable, soft delete"
    }
    emailtoken {
        int id PK
        uuid user_id FK
        varchar token
        datetime expires_at "24 hours"
        datetime deleted_at "nullable, soft delete"
    }
    triage_logs {
        int id PK
        enum source "model, fallback, rules"
        int specialty_id FK "nullable"
        varchar fallback_reason "nullable"
        varchar model "nullable"
        int duration_ms
    }
```

- Doctors and specialties are many-to-many through `doctor_specialties`.
- `appointments` is unique by `doctor_id`, `appointment_date`, `appointment_time` and `active_slot`. A cancelled row has `active_slot` NULL, so its slot can be booked again.
- The application expects one doctor profile per user; the database does not enforce it.
- `triage_logs` is not connected to `users` on purpose.

### User Model
- `id` (UUID) - Primary key
- `username` - User's display name
- `email` - Unique email address
- `password` - Hashed password (empty for users who sign in only with Google)
- `role` - Enum: 'admin', 'user', 'doctor', 'nurse'
- `phoneNumber` - Unique phone number (empty for new Google users)
- `isVerified` - Email verification status
- `provider` - Enum: 'local', 'google'
- `googleId` - For OAuth integration (optional)

### Doctor Model
- `id` (Integer) - Primary key
- `userId` (UUID) - Foreign key to User
- `departmentId` - Foreign key to Departments
- `licenseNumber` - Medical license number
- `education` - Educational background
- `description` - Doctor bio
- `experience` - Years of experience
- `isActive` - Approval status
- `isNzok` - NZOK support flag
- `profilePicture` - Profile image path
- Specialties: many-to-many through `doctor_specialties` (`doctorId`, `specialtyId`, `isPrimary`)

### Appointment Model
- `id` (Integer) - Primary key
- `doctorId` - Foreign key to Doctor
- `patientId` (UUID) - Foreign key to User
- `appointmentDate` - Date of appointment
- `appointmentTime` - Time of appointment
- `status` - Enum: 'pending', 'confirmed', 'completed', 'cancelled', 'no-show'
- `isInitial` - Initial consultation flag
- `isNzok` - NZOK coverage flag
- `duration` - Appointment duration in minutes
- `price` - Appointment price
- `cancelledAt` - Cancellation timestamp
- `cancelledBy` - User who cancelled
- `cancellationReason` - Reason for cancellation
- `dateTime` - Start of the appointment, filled in by the application
- `activeSlot` - Computed by MySQL; empty for cancelled appointments
- One active appointment per doctor, date and time (unique index)

### DoctorSchedule Model
- `id` (Integer) - Primary key
- `doctorId` - Foreign key to Doctor
- `dayOfWeek` - Enum: 'Monday' through 'Sunday'
- `isAvailable` - Availability flag
- `startTime` - Work start time
- `endTime` - Work end time
- `duration` - Appointment slot duration
- `isFree` - Free appointment flag
- `price` - Appointment price
- One record per doctor and day (unique index)

### Document Model
- `documentId` (UUID) - Primary key
- `ownerId`, `uploadedBy` (UUID) - Foreign keys to User
- `documentName`, `documentPath` - Display name and path in Azure
- `documentType` - Enum: 'discharge_summary', 'lab_result', 'imaging_result', 'prescription', 'referral', 'other'
- `mimeType`, `fileSize`, `checkSum` - File information
- `status` - Enum: 'active', 'archived', 'deleted'; deleted rows are kept

### TriageLog Model
- `id` (Integer) - Primary key
- `source` - Enum: 'model', 'fallback', 'rules'
- `specialtyId` - Suggested specialty (optional)
- `fallbackReason`, `model`, `durationMs` - How the answer was made
- Never holds symptoms or a user ID

### Other Models
- `Departments`, `Specialties` - `id` and `name`
- `Nurse` - Profile of a nurse
- `EmailToken` - Email verification token, valid for 24 hours

## Authentication & Authorization

### Authentication Flow

1. **Registration**
   - User provides username, email, phone number, and password
   - Password is hashed using bcrypt
   - Verification token is generated and sent via email
   - User must verify email before login

2. **Login**
   - User provides email and password
   - Credentials are validated
   - JWT token is generated with user information (id, email, role, username)
   - Token expires after 4 hours
   - Token is stored in the client's sessionStorage
   - Google sign-in issues the same token; see [Google Sign-In](#google-sign-in)

3. **Token Validation**
   - Protected routes require valid JWT token in Authorization header
   - Token is verified and decoded on each request
   - Blacklisted tokens (from logout) are rejected; the list is in memory, so it is empty after a restart

4. **Authorization**
   - Each protected service function receives the user and checks the rights itself
   - The MCP server calls the same functions, so it has the same rules

### Token Format
```javascript
{
  id: "user-uuid",
  email: "user@example.com",
  role: "user",
  userName: "username"
}
```

## Role Permissions

### Admin
- List doctors, approve and decline doctor registrations
- View a patient's appointments and cancel any appointment
- View, download and delete documents, upload on behalf of a patient (through the API)
- Cannot use the MCP server

### Doctor
- Create, view and change a weekly schedule with availability and pricing (after admin approval)
- View and cancel own appointments
- Upload documents on behalf of a patient (through the API)

### User (Patient)
- Register and manage account
- View available doctors
- Book appointments
- View own appointments
- Cancel own appointments
- Upload and download own documents; delete them through the API
- Use the symptom assistant
- Use the MCP server
- Apply to become a doctor (requires admin approval)

### Nurse
- The same permissions as a patient
- The dashboard shows only documents; appointments and the symptom assistant have no card there

## Known Limitations

- Text contrast of the brand colours is below WCAG 2.2 AA. Themes, one of them with high contrast, are planned.
- After a doctor changes the duration or the start of a day, a free slot may overlap an appointment that is already booked.
- Pending and declined doctors are shown in the same list, and a declined doctor keeps the role `doctor`.
- The session ends after 4 hours without a warning. There is no password reset.
- The emergency and keyword rules of the symptom assistant are simple and not medically reviewed.
- Browser tests use a mocked API: no automatic test uses the screen, the server and the database together.

The full list is in [`docs/todo-requirements-plan.md`](docs/todo-requirements-plan.md) (in Bulgarian), phases 9 and 10.

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## License

This project is licensed under the ISC License.

---

**Note**: Make sure to keep your `.env` file secure and never commit it to version control. The `.gitignore` file is already configured to exclude environment files.

