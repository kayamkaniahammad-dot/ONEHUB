# ONEHUB REST API

Base path: `/api`. The Vite dev server proxies this path to Express. JSON writes use same-origin checks. Admin access uses an HttpOnly, SameSite=Lax, signed session cookie. Admin APIs verify the user's `ADMIN` role from MySQL on every request.

## Health and public catalogue

| Method | Path | Access | Result |
| --- | --- | --- | --- |
| GET | `/health` | Public | Express and MySQL status; returns 503 when the database is unavailable |
| GET | `/catalog/apps` | Public | Enabled apps; supports `q` and `departmentId` query parameters |
| GET | `/catalog/apps/:id` | Public | One enabled app |
| GET | `/catalog/departments` | Public | Enabled departments and enabled app counts |

App JSON preserves the existing client shape: `id`, `name`, `description`, `logo`, `websiteUrl`, `androidUrl`, `iosUrl`, `webAvailability`, `departmentIds`, `active`, `featured`, `sortOrder`, and `addedAt`.

## User authentication and activity

| Method | Path | Access | Result |
| --- | --- | --- | --- |
| GET | `/auth/config` | Public | Configured provider status, never secret values |
| GET | `/auth/session` | Public | Current signed-in user, if any |
| POST | `/auth/google` | Same origin | Verify a Google ID token and create a session |
| PATCH | `/auth/profile` | Signed-in user, same origin | Update `displayName` or `username` independently |
| POST | `/auth/logout` | Same origin | Clear the session cookie |
| GET | `/me/favourites` | Signed-in user | `{ "appIds": ["whatsapp"] }` |
| PUT | `/me/favourites/:appId` | Signed-in user | JSON `{ "favourite": true }` |
| GET | `/me/recent` | Signed-in user | Recent app IDs, open timestamps, and counts |
| POST | `/me/recent/:appId` | Signed-in user | Record an app open |

The login screen offers Google sign-in and guest access. Guest favourites and recent activity remain in browser storage. On first successful Google sign-in, a user is created and the Google provider subject is saved in `user_identities`. Existing accounts with a matching verified Google email are linked to that identity. Google sign-in never assigns an administrator role; the bootstrap process and database role assignments remain separate.

User profiles keep `googleName` (the provider name), `displayName` (the name shown across ONEHUB), and `username` (a unique optional handle) separate. Existing display names are backfilled from the previous `name` field by the additive `20261130000000_user_names` migration. Subsequent Google sign-ins refresh `googleName` and do not overwrite `displayName`. `PATCH /auth/profile` accepts either `{ "displayName": "A name" }` or `{ "username": "a.handle" }`; usernames are normalized to lowercase, limited to 3–30 letters/numbers/dots/underscores/hyphens, and checked for uniqueness. Duplicate usernames return 409.

Session cookies are HttpOnly, SameSite=Lax, signed by `SESSION_SECRET`, and expire after seven days. In production mode the cookie also uses the Secure flag. `POST /auth/logout` clears the session cookie. Expired or invalid cookies are rejected by `GET /auth/session`.

## Administrator authentication and APIs

| Method | Path | Access | Result |
| --- | --- | --- | --- |
| POST | `/admin/auth/login` | Same origin, rate limited | Verify email/password hash and set secure session cookie |
| GET | `/admin/session` | `ADMIN` role | Verify admin session and return admin profile |
| GET | `/admin/stats` | `ADMIN` role | App/department counts and recently added apps |
| GET | `/admin/apps` | `ADMIN` role | List all apps; supports `q` |
| POST | `/admin/apps` | `ADMIN` role | Create an app and department links |
| PUT | `/admin/apps/:id` | `ADMIN` role | Update app, links, logo, departments, active/featured flags |
| DELETE | `/admin/apps/:id` | `ADMIN` role | Delete app and cascading user activity; audit entry is kept |
| GET | `/admin/departments` | `ADMIN` role | List departments and assigned app counts |
| POST | `/admin/departments` | `ADMIN` role | Add department |
| PUT | `/admin/departments/:id` | `ADMIN` role | Update department description, icon, active state, and order |
| PATCH | `/admin/departments/order` | `ADMIN` role | JSON `{ "departmentIds": ["communication", "social-media"] }` |
| GET | `/admin/audit` | `ADMIN` role | Most recent 100 administrative changes |

Create/update app requests use `multipart/form-data`: a `record` field containing app JSON and an optional `logo` image file. Logos must be PNG/JPEG/WebP (2 MB maximum). External app links must be HTTPS. App assignment IDs must refer to existing departments.

Example app record:

```json
{
  "id": "example-service",
  "name": "Example Service",
  "description": "Short description.",
  "websiteUrl": "https://example.com/",
  "androidUrl": "",
  "iosUrl": "",
  "logo": "https://cdn.example.com/brand.png",
  "webAvailability": "Browser web app available.",
  "departmentIds": ["communication"],
  "active": true,
  "featured": false,
  "sortOrder": 0
}
```

## Admin bootstrap

Create the database schema and catalogue seed first. Set `ADMIN_BOOTSTRAP_EMAIL` and a unique `ADMIN_BOOTSTRAP_PASSWORD` of at least 14 characters in the server environment, run `npm run admin:create`, and unset the bootstrap password. The database stores only a bcrypt hash. No admin password or API secret is embedded in the frontend.

New admin API errors include 401 (no valid session), 403 (signed-in account lacks `ADMIN`), 404 (missing resource), 409 (duplicate unique value), and 400 (invalid input). Role membership is read from MySQL per protected request; removing the role blocks access even while the signed cookie remains valid.
