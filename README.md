# ONEHUB

ONEHUB is a portfolio project for a locally run app directory. It organizes popular everyday apps into searchable departments and includes a React web interface, an Express API, Google Sign-In, guest browsing, and a MySQL-backed administrator workspace.

This repository is intended for local development and demonstration. It does not include hosted services or deployment configuration.

## Features

- Browse, search, and filter a catalogue of 104 apps across 11 departments.
- Use the public directory as a guest; guest favourites and recent apps are stored in the browser.
- Optionally sign in with Google OAuth; guest browsing is available without an account.
- Store signed-in favourites and recent activity in MySQL.
- Manage apps, links, departments, featured status, and uploaded logos through the administrator workspace.
- Protect administrator requests with signed, HttpOnly session cookies, database-backed role checks, same-origin write checks, and sign-in rate limits.
- Record administrator changes in an audit log.
- Seed a useful catalogue for local demonstration.

## Technology stack

| Area | Technologies |
| --- | --- |
| Frontend | React 18, React Router, Vite 6, Tailwind CSS, Lucide icons |
| Backend | Node.js (ES modules), Express 4, Helmet, express-rate-limit |
| Database | MySQL 8, Prisma ORM 6 |
| Authentication | bcryptjs password hashes for administrator access, signed session cookies, Google OAuth verification |

## Architecture

```mermaid
flowchart LR
  Browser[React app in browser] -->|/api requests| Vite[Vite dev server :5173]
  Vite -->|proxy| API[Express API :3001]
  API --> Prisma[Prisma client]
  Prisma --> DB[(MySQL 8)]
  API --> Uploads[Local logo uploads]
```

The browser uses the Vite development server on port `5173`; Vite forwards `/api` requests to the Express API on port `3001`. The API reads and writes catalogue, user activity, roles, and audit records through Prisma. Public catalogue browsing also has a client-side fallback dataset so the directory interface can remain usable if the API is unavailable.

See [Architecture documentation](docs/ARCHITECTURE.md) for component responsibilities, authentication flow, and trust boundaries.

## Project structure

```text
ONEHUB/
├── client/
│   ├── public/                 Static assets and app icons
│   ├── src/
│   │   ├── components/         Directory, account, and admin UI
│   │   ├── data/               Catalogue fallback and seed source
│   │   ├── lib/                API and browser-storage helpers
│   │   └── styles.css          Application styles
│   ├── .env.example            Public frontend configuration template
│   └── vite.config.js          Local API proxy
├── docs/
│   ├── API.md                  REST API reference
│   ├── ARCHITECTURE.md         Component and authentication flows
│   ├── APP_LOGO_SOURCES.md     Logo source and attribution notes
│   ├── DATABASE_SCHEMA.md      Data model and relationship overview
│   └── screenshots/            Optional sanitized project screenshots
├── server/
│   ├── prisma/
│   │   ├── migrations/         Checked-in MySQL migrations
│   │   ├── schema.prisma       Source of truth for database models
│   │   ├── seed.js             Local catalogue seed
│   │   └── create-admin.js     One-time admin bootstrap
│   ├── src/
│   │   ├── lib/                Prisma and session helpers
│   │   ├── middleware/         Authentication and request checks
│   │   ├── routes/             Auth, catalogue, activity, and admin API
│   │   └── index.js            Local Express API entry point
│   ├── .env.example            Private server configuration template
│   └── package-lock.json       Locked backend dependencies
├── .github/workflows/ci.yml    Automated tests and frontend build
├── .gitignore                 Local files and secrets excluded from Git
└── README.md
```

Uploaded logos are stored at runtime in `server/uploads/`; that directory is ignored by Git. The full model definitions and relations are in [`server/prisma/schema.prisma`](server/prisma/schema.prisma), and a readable overview is in [Database schema](docs/DATABASE_SCHEMA.md).

## Requirements

- Node.js 20 or newer
- npm
- MySQL Server 8.0 or newer, running locally

## Local installation

### 1. Create a local MySQL database

Start MySQL, then connect as a local MySQL administrator and create a database and user. Replace the example password with a unique password for your own machine; do not commit it.

```sql
CREATE DATABASE onehub CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'onehub'@'localhost' IDENTIFIED BY 'replace-with-a-local-password';
GRANT ALL PRIVILEGES ON onehub.* TO 'onehub'@'localhost';
```

If you already have a local database and user, use those values in the server environment instead.

### 2. Configure the server

```bash
cd server
npm ci
cp .env.example .env
```

Edit `server/.env` on your computer. This file is ignored by Git. Set `DATABASE_URL` for your local MySQL database and create a unique `SESSION_SECRET` of at least 32 characters. For the example database above, the URL format is:

```text
mysql://onehub:YOUR_LOCAL_MYSQL_PASSWORD@127.0.0.1:3306/onehub
```

Do not paste real secrets into this README, source files, or GitHub. Keep `server/.env` private.

### 3. Configure the frontend

In another terminal, from the repository root:

```bash
cd client
npm ci
cp .env.example .env
```

`VITE_GOOGLE_CLIENT_ID` can stay as the example placeholder for guest use and administrator password sign-in. To enable Google sign-in, replace it with the OAuth 2.0 Web client ID and set the same value as `GOOGLE_CLIENT_ID` in `server/.env`. In Google Cloud Console, create a Web application OAuth client and add the exact local browser origin (normally `http://127.0.0.1:5173` or `http://localhost:5173`) as an Authorized JavaScript origin. This app uses the Google Identity Services credential popup and does not need a redirect URI or `GOOGLE_CLIENT_SECRET`. It requests basic identity only (`openid`, `email`, and `profile`); Google's [OAuth app state documentation](https://developers.google.com/identity/protocols/oauth2/production-readiness/overview) describes the Testing-mode test-user exception for Sign in with Google/basic-identity-only requests. Workspace administrator policies can still restrict access. Do not put provider secrets in client variables.

### 4. Apply the database migration and seed the catalogue

From `server/`:

```bash
npm run db:generate
npm run db:deploy
npm run db:seed
```

`db:deploy` applies the checked-in migrations. For local schema development, use `npm run db:migrate -- --name describe_change` to create and apply a migration, then commit the resulting migration directory. The seed creates or updates the 11 departments and 104 catalogue entries from the client catalogue source. It also refreshes seeded app links and department assignments; treat it as setup/reset work if you have edited those seeded records through the admin UI.

### 5. Create the administrator account

Add `ADMIN_BOOTSTRAP_EMAIL` and a unique `ADMIN_BOOTSTRAP_PASSWORD` of at least 14 characters to your private `server/.env`. Optionally set `ADMIN_BOOTSTRAP_NAME`. Then, from `server/`, run:

```bash
npm run admin:create
```

The script creates or updates the administrator and stores only a bcrypt password hash. It does not print the password. Remove the bootstrap password from `server/.env` after setup. Never add admin credentials to this repository.

### 6. Run the application locally

Keep both processes running in separate terminals.

Terminal 1, from `server/`:

```bash
npm run dev
```

Terminal 2, from `client/`:

```bash
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173) for the directory. Open [http://127.0.0.1:5173/admin](http://127.0.0.1:5173/admin) for administrator sign-in. The API health check is [http://127.0.0.1:3001/api/health](http://127.0.0.1:3001/api/health).

## Environment variables

The templates contain placeholder values only. Copy them to local `.env` files and fill in values on your computer.

### `server/.env`

| Variable | Purpose | Required for |
| --- | --- | --- |
| `PORT` | Local Express port; defaults to `3001` | Optional override |
| `NODE_ENV` | Runtime mode, normally `development` locally | Local development |
| `DATABASE_URL` | Prisma connection string for local MySQL | Database-backed features |
| `SESSION_SECRET` | Private signing secret, at least 32 characters | Admin and signed-in sessions |
| `WEB_ORIGIN` | Comma-separated local browser origins permitted for writes | API write requests |
| `ADMIN_BOOTSTRAP_EMAIL` | Email for one-time administrator creation | `npm run admin:create` only |
| `ADMIN_BOOTSTRAP_PASSWORD` | Unique password, minimum 14 characters | `npm run admin:create` only |
| `ADMIN_BOOTSTRAP_NAME` | Optional display name for the administrator | Optional |
| `GOOGLE_CLIENT_ID` | Google OAuth 2.0 Web application client ID | Google sign-in only |

### `client/.env`

| Variable | Purpose | Required for |
| --- | --- | --- |
| `VITE_GOOGLE_CLIENT_ID` | Matching public Google OAuth Web client ID | Google sign-in only |

All `VITE_` values are included in browser code, so they must never contain secrets. Keep database credentials, session secrets, and admin bootstrap values in `server/.env` only.

## API and database reference

- [REST API documentation](docs/API.md) lists routes, access levels, payloads, and admin bootstrap behavior.
- [Database schema and ER diagram](docs/DATABASE_SCHEMA.md) summarize tables and relationships.
- [Architecture documentation](docs/ARCHITECTURE.md) explains application components and authentication flow.
- [Prisma schema](server/prisma/schema.prisma) and checked-in [MySQL migrations](server/prisma/migrations/) define the actual schema, including the additive profile-name migration.
- The API runs at `http://127.0.0.1:3001`; local frontend requests use the `/api` proxy.

## Tests and production build

Run the automated checks from the corresponding project folders:

```bash
cd server && npm ci && npx prisma validate && npm run db:generate && npm test
cd ../client && npm ci && npm test && npm run build
```

The backend authentication tests use a test database adapter and do not require a running MySQL server. Prisma validation/client generation validate the schema, but they do not apply migrations or change database records. The frontend build writes generated files under ignored `client/dist/`.

GitHub Actions runs the same schema validation, backend tests, frontend tests, and production frontend build for pushes and pull requests. No deployment or publishing job is configured.

## Screenshots

Add sanitized project screenshots to `docs/screenshots/` and link them here. Suggested captures: public home, app catalogue, department browse, profile, and administrator workspace. Do not include passwords, tokens, private account details, or other personal information in screenshots.

<!-- Example: ![ONEHUB app directory](docs/screenshots/home.png) -->

No screenshots are included yet; add review-ready captures before sharing the repository as a portfolio.

## Project notes

The privacy and terms pages in the app are product previews and have not been legally reviewed. App names and logos belong to their respective owners; see [logo source notes](docs/APP_LOGO_SOURCES.md). This repository is a software portfolio project and does not provide the third-party services listed in its catalogue.
