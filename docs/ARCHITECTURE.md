# ONEHUB architecture

ONEHUB is a locally run, three-tier application. The browser renders the React interface, a same-origin `/api` path reaches the Express API through Vite during development, and Prisma reads and writes the MySQL database. The project does not include hosting or deployment configuration.

## Component map

```mermaid
flowchart LR
  Person[Visitor or signed-in user] --> Browser[React 18 app]
  Browser -->|Same-origin /api requests| Vite[Vite dev server]
  Vite -->|Proxy to 127.0.0.1:3001| API[Express API]
  API --> Auth[Google ID-token verification and session cookies]
  Auth --> Google[Google Identity Services]
  API --> Guard[Role checks, origin checks, rate limits, input validation]
  Guard --> Routes[Auth, catalogue, activity, admin routes]
  Routes --> Prisma[Prisma ORM]
  Prisma --> MySQL[(MySQL 8)]
  Routes --> Uploads[Local uploaded logos]
  Browser --> Guest[Guest favourites and recent apps in browser storage]
```

## Main responsibilities

- `client/src/App.jsx` coordinates routes, catalogue data, favourites, recent activity, and account state.
- `client/src/components/` contains the public directory, account pages, and administrator interface.
- `client/src/lib/` contains browser API helpers and guest-session storage behavior.
- `server/src/index.js` configures Express, security headers, JSON parsing, cookies, health checks, and API route mounting.
- `server/src/routes/` implements authentication, public catalogue reads, user activity, and administrator operations.
- `server/src/middleware/` enforces authenticated-user/admin roles and same-origin write checks.
- `server/src/lib/session.js` signs and verifies seven-day HttpOnly session cookies.
- `server/prisma/schema.prisma` defines the relational model; checked-in migrations update existing MySQL databases incrementally.
- `server/prisma/seed.js` loads or refreshes the demonstration catalogue. It is optional and may overwrite seeded catalogue edits.

## Authentication and authorization flow

```mermaid
sequenceDiagram
  actor Visitor
  participant UI as ONEHUB browser
  participant API as Express API
  participant Google as Google Identity Services
  participant DB as MySQL via Prisma

  Visitor->>UI: Choose Google sign-in
  UI->>Google: Request basic identity credential
  Google-->>UI: Return signed ID token
  UI->>API: POST /api/auth/google with credential
  API->>Google: Verify signature, issuer, expiry, and client audience
  Google-->>API: Verified identity claims
  API->>DB: Find/link/create account and Google identity
  API->>DB: Read existing roles; never assign ADMIN here
  API-->>UI: HttpOnly session cookie and public profile
  UI->>API: Protected request with cookie
  API->>DB: Reload user and role membership
  API-->>UI: Authorized result or 401/403
```

Guest access does not create a server account or require Google. Guest favourites and recent apps stay in browser storage; authenticated favourites and recent activity are stored in MySQL. Administrator access requires an existing `ADMIN` role on every protected request. Google sign-in does not grant privileges.

## Local request and trust boundaries

The Vite proxy keeps browser API requests on the website origin during development. The API verifies write origins using `WEB_ORIGIN`, limits credential and administrator sign-in attempts, validates user-controlled profile/catalogue input, and uses signed `HttpOnly`, `SameSite=Lax` cookies. The Google credential is verified by the backend against `GOOGLE_CLIENT_ID`; no Google client secret is used by this ID-token flow.

This is a portfolio project, not a hosted service. Before any future public release, hosting, operational monitoring, domain origin, privacy/legal pages, and OAuth production readiness would need separate review.

## Related references

- [REST API](API.md)
- [Database schema and ER diagram](DATABASE_SCHEMA.md)
- [Prisma schema](../server/prisma/schema.prisma)
