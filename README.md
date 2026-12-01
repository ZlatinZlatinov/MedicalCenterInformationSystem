# Medical Center Information System (MediCare)

Live: https://medicalcenterinformationsystem.onrender.com

A full-stack web application for managing medical center operations, including appointment scheduling, doctor management, and patient services. The system supports multiple user roles with role-based access control and provides a seamless experience for patients, doctors, and administrators.

## Table of Contents

- [Features](#features)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Database Setup](#database-setup)
- [Running the Application](#running-the-application)
- [Tests and Checks](#tests-and-checks)
- [API Endpoints](#api-endpoints)
- [MCP Server](#mcp-server)
- [Database Models](#database-models)
- [Authentication & Authorization](#authentication--authorization)
- [Role Permissions](#role-permissions)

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
  - NHOK (National Health Insurance Fund) support
  - Doctor approval workflow by administrators

- **Appointment System**
  - Book appointments with available doctors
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
  - Viewing and changing the saved week

- **Admin Dashboard**
  - List of doctors with filters
  - Approving and declining doctors

- **Patient Dashboard**
  - View personal appointments
  - Access to doctor information
  - Appointment history

- **Doctor Dashboard**
  - Manage personal schedule
  - View and cancel appointments

- **Symptom Assistant**
  - Suggests a specialist from a description of symptoms (not a diagnosis)
  - Uses an AI model when one is configured, keyword rules otherwise
  - Emergency descriptions show 112 and are not sent to the model

- **Email Notifications**
  - Email verification on registration
  - Appointment confirmation emails
  - Doctor approval notifications

## Technology Stack

### Frontend
- **React 19** - Modern UI library
- **Vite** - Fast build tool and development server
- **React Router 7** - Client-side routing
- **Lucide React** - Icon library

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

### Additional Services
- **Nodemailer** - Email service for notifications
- **Multer** - File upload handling
- **express-validator** - Request validation
- **Azure Blob Storage** - Patient documents
- **Cloudinary** - Profile pictures in production
- **Playwright, axe, node:test** - Tests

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
│   ├── test/              # Token and contrast tests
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
├── package.json           # Root scripts: start, dev, test, check, mcp
│
└── server/                # Node.js backend application
    ├── src/
    │   ├── config/        # Configuration files
    │   │   ├── db.js      # Database configuration
    │   │   ├── expressInit.js  # Express setup
    │   │   ├── routes.js  # API routes
    │   │   ├── mail.js    # Email configuration
    │   │   └── fileStorage.js  # File upload config
    │   ├── controllers/   # Request handlers
    │   │   ├── authController.js
    │   │   ├── doctorController.js
    │   │   ├── appointmentsController.js
    │   │   ├── adminController.js
    │   │   ├── documentController.js
    │   │   ├── internalController.js
    │   │   └── triageController.js
    │   ├── integrations/  # The model provider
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

#### Google sign-in (optional)
The client ID is needed in `server/.env` and in `client/.env`. The ID token is verified on the server.

```env
GOOGLE_CLIENT_ID=your_client_id
```

#### Azure Blob Storage (patient documents)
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
   This will create sample departments, specialties, doctors, and other test data.

## Running the Application

### Development Mode

1. **Start the Backend Server**
   ```bash
   cd server
   npm run dev
   ```
   The server will start on `http://localhost:3033` (or the port specified in your `.env` file).

2. **Start the Frontend Development Server**
   Open a new terminal and run:
   ```bash
   cd client
   npm run dev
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

## API Endpoints

All paths start with `/api`. Protected routes need `Authorization: Bearer <token>`. The rules are checked again in the service layer.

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
| `GET /appointments/doctor/:doctorId` | Appointments of a doctor (the user ID of the doctor); optional `filter` | That doctor |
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
| `GET /admin/staff` | Lists doctors; optional `filter` | Administrator |
| `GET /internal/specialties-departments` | Lists specialties and departments for forms | Signed-in user |

## MCP Server

`mcp-server/` lets an AI assistant use the application as one signed-in user. It speaks JSON-RPC over stdio and calls the same services as the HTTP API.

| Tool | What it does |
| --- | --- |
| `list_doctors` | Lists the active doctors |
| `check_available_slots` | Shows a doctor's free slots on a date |
| `list_my_appointments` | Lists the user's upcoming appointments |
| `book_appointment` | Books a slot for the user |
| `cancel_appointment` | Cancels an appointment |

1. Start the backend and sign in as a seeded patient (an administrator's token is refused):
   ```bash
   curl -s -X POST http://localhost:3033/api/auth/login -H 'Content-Type: application/json' \
     -d '{"email":"patient@example.com","password":"your_password"}'
   ```
2. Put the returned `accessToken` in the environment. It expires after 4 hours.
   ```bash
   export MCP_TOKEN=the_access_token
   ```
3. Start an MCP client from the project folder. Gemini CLI reads `.gemini/settings.json`; other clients should run `node mcp-server/server.js`. To start it by hand: `npm run --silent mcp`.

Tool results reach the model of the MCP client, so use demo data only.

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

The contrast tests of the client fail on purpose: the brand colours are kept until a high contrast theme exists. The checks, the server tests, the coverage and the database tests also run in GitHub Actions (`.github/workflows/checks.yml`).

Tests marked `todo` describe what is not implemented yet. They do not fail the run.

`test:db` **deletes everything** in the database it uses. It accepts only a database on this machine whose name ends in `_test`, for example:

```bash
docker run --rm -d --name medicare-test-db -p 3307:3306 -e MYSQL_ALLOW_EMPTY_PASSWORD=yes -e MYSQL_DATABASE=medicare_test mysql:8.0
TEST_DB_PORT=3307 TEST_DB_USER=root TEST_DB_NAME=medicare_test npm run test:db
```

## Database Models

### User Model
- `id` (UUID) - Primary key
- `username` - User's display name
- `email` - Unique email address
- `password` - Hashed password
- `role` - Enum: 'admin', 'user', 'doctor', 'nurse'
- `phoneNumber` - Unique phone number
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
- `isNzok` - NHOK support flag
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
- `isNzok` - NHOK coverage flag
- `duration` - Appointment duration in minutes
- `price` - Appointment price
- `cancelledAt` - Cancellation timestamp
- `cancelledBy` - User who cancelled
- `cancellationReason` - Reason for cancellation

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
   - Google sign-in issues the same token; accounts are linked only when Google reports a verified email

3. **Token Validation**
   - Protected routes require valid JWT token in Authorization header
   - Token is verified and decoded on each request
   - Blacklisted tokens (from logout) are rejected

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
- View documents, upload on behalf of a patient
- Cannot use the MCP server

### Doctor
- Create, view and change a weekly schedule with availability and pricing (after admin approval)
- View and cancel own appointments
- Upload documents on behalf of a patient

### User (Patient)
- Register and manage account
- View available doctors
- Book appointments
- View own appointments
- Cancel own appointments
- Upload, download and delete own documents
- Use the symptom assistant
- Apply to become a doctor (requires admin approval)

### Nurse
- The same permissions as a patient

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

