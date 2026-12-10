# CareerConnect API

CareerConnect API is the Express/Mongoose backend for the CareerConnect job portal. It provides JWT authentication, public job browsing, and role-protected recruiter/admin management.

- Live API: https://careerconnect-api-1mvm.onrender.com
- Backend repository: https://github.com/patidarritesh73-cmd/CareerConnect-API
- Frontend: hosted separately on Vercel
- MongoDB database name: `careerconnect`

## Features

- JWT registration, login, and current-user verification.
- Candidate, recruiter, and admin roles; public registration always creates a candidate.
- Public job and company reads; protected job, company, candidate, application, saved-job, and dashboard operations.
- Candidate records are visible to their creating recruiter and recruiters with an application for one of their jobs; admins can access all records. Legacy candidates without a creator or qualifying application remain admin-only.
- Candidate profiles are linked to authenticated accounts; candidates can apply to open jobs, review their own application history, and save jobs.
- Applications use server-derived candidate identity, reject duplicate applications, and keep status changes recruiter/admin controlled.
- Job search, company/experience/salary filters, sorting, and bounded pagination. Recruiter job and application views remain ownership-scoped; admins retain global access.
- Mongoose validation, reference checks, centralized JSON errors, Helmet, CORS, and request rate limits.

## Technology and layout

- Node.js, Express, MongoDB, and Mongoose
- JSON Web Tokens and bcrypt
- Helmet, CORS, and express-rate-limit

```text
src/
  config/       MongoDB connection
  controllers/  HTTP request handlers
  middleware/   Authentication, authorization, errors, request logging
  models/       User, company, job, candidate, and application schemas
  routes/       Express API routes
  services/     Database operations
  utils/        JWT helpers and legacy utilities
  app.js        Express app configuration
  server.js     Environment loading and server startup
test/           Node.js built-in test runner tests
```

## Local setup

Requirements: a supported Node.js LTS release, npm, and a MongoDB database.

```bash
npm install
```

Copy `.env.example` to `.env` and set the variables for your local environment. `JWT_SECRET` must be a private signing key and must be identical anywhere tokens are signed or verified. Do not commit `.env` or use production credentials for local tests.

```bash
npm run dev
npm test
```

The API listens on `PORT` (default `5000`) and connects to the database configured by `MONGODB_URI`. The unauthenticated health endpoint is `GET /api/status`.

## Environment variables

| Name | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string for the `careerconnect` database |
| `JWT_SECRET` | Private JWT signing and verification key |
| `JWT_EXPIRES_IN` | JWT lifetime; defaults to one hour |
| `PORT` | HTTP port supplied by the host |
| `NODE_ENV` | Runtime environment |

Never log or publish secret values. Configure the production variables in the hosting provider's secret settings.

## Initial company catalog

Companies are a shared catalog. If `GET /api/companies` returns an empty list, an authorized recruiter or admin can create the first company through the existing protected API; no company-management UI is provided.

Public registration creates candidate accounts only. Use an account that has already been provisioned as a recruiter or admin, then authenticate locally through `POST /api/auth/login`. Keep the returned token in a trusted API client's protected bearer-token field or another secure local secret store. Do not put real credentials or tokens in source files, documentation, shell history, screenshots, or chat.

For local development, the request below uses a token supplied through a local environment variable. The placeholder must be replaced only in your local API client; do not commit a real token.

```bash
curl --request POST "http://localhost:5000/api/companies" \
  --header "Content-Type: application/json" \
  --header "Authorization: Bearer ${CAREERCONNECT_AUTH_TOKEN}" \
  --data '{
    "name": "Example Company",
    "industry": "Software",
    "location": "Bhopal",
    "website": "https://example.com",
    "companySize": "11-50",
    "description": "Example shared-catalog company"
  }'
```

`name`, `industry`, and `location` are required by the Company schema; `website`, `companySize`, and `description` are optional. After creation, use the returned company ID in the job form. Run this request only against a local or otherwise authorized non-production environment.

## API endpoints

All routes are prefixed with `/api`.

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /auth/register` | Public | Register a candidate account |
| `POST /auth/login` | Public | Authenticate and receive a JWT |
| `GET /auth/me` | Authenticated | Return the current database-backed user and role |
| `GET /jobs` | Public | Search, filter, sort, and paginate jobs |
| `GET /jobs/:id` | Public | Read one job |
| `POST /jobs` | Recruiter/admin | Create a job |
| `PUT`, `PATCH`, `DELETE /jobs/:id` | Recruiter/admin | Manage an owned job (admins may manage all jobs) |
| `GET /companies`, `GET /companies/:id` | Public | Read companies |
| `POST /companies`, `PATCH /companies/:id`, `DELETE /companies/:id` | Recruiter/admin | Manage companies |
| `GET /candidates`, `GET /candidates/:id` | Recruiter/admin | Read candidate records |
| `POST /candidates`, `PUT`, `PATCH`, `DELETE /candidates/:id` | Recruiter/admin | Manage candidate records |
| `GET /candidates/me`, `PUT /candidates/me` | Candidate | Read or update the authenticated candidate's own profile |
| `POST /applications` | Candidate | Apply to an open job using the candidate identity linked to the account |
| `GET /applications/mine` | Candidate | Read own application history and status counts |
| `GET /applications`, `GET /applications/:id` | Recruiter/admin | Read applications; recruiters are scoped to their jobs |
| `PUT`, `PATCH`, `DELETE /applications/:id` | Recruiter/admin | Manage an application; PATCH accepts status only |
| `GET`, `POST /saved-jobs`, `DELETE /saved-jobs/:jobId` | Candidate | List, save, or remove own saved jobs |
| `GET /dashboard` | Recruiter/admin | Read recruiter-scoped or admin-global dashboard statistics |
| `GET /status` | Public | Check API health |

Authenticated requests use `Authorization: Bearer <token>`. Job reads accept `page`, `limit`, `search`, `location`, `employmentType`, `status`, `companyId`, `experienceMin`, `experienceMax`, `salaryMin`, `salaryMax`, `sortBy`, and `order`. Recruiter application reads accept `page`, `limit`, `status`, `jobId`, and `search`. Application management routes require recruiter or admin authorization; candidates cannot update application statuses.

## Authentication flow

Passwords are hashed before storage. Public registration cannot choose a privileged role. Login signs a JWT with `JWT_SECRET`; authentication verifies the same configured key and reloads the account from MongoDB so role changes take effect on the next request. The frontend logout clears its stored JWT; tokens expire according to `JWT_EXPIRES_IN`.

## Deployment

The API is hosted on Render and uses MongoDB. Configure `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `NODE_ENV`, and the host-provided `PORT` in Render's environment settings. The frontend's deployment API URL and the backend CORS allowlist must agree. Deployment is not performed by this project workflow.

## Tests

Run both test commands from `careerconnect-api`:

```bash
npm test
npm run test:integration
```

`npm test` runs the unit and route tests without a database. `npm run test:integration` runs database-backed application, job, candidate, and authentication tests using the isolated `MongoMemoryServer` configured by `test/helpers/mongoMemoryServer.js`. The helper binds MongoDB to `127.0.0.1` and rejects a non-loopback URI. Integration tests use a temporary in-memory database and loopback HTTP server; neither command connects to production MongoDB or MongoDB Atlas.
