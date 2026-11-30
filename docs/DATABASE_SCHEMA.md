# ONEHUB database schema

ONEHUB uses MySQL 8 with Prisma. The canonical model definitions are in [`../server/prisma/schema.prisma`](../server/prisma/schema.prisma); the checked-in incremental SQL migrations are in [`../server/prisma/migrations/`](../server/prisma/migrations/), including the initial schema and additive profile-name migration.

## Tables

| Table | Purpose |
| --- | --- |
| `users` | Account profile with separate Google name, ONEHUB display name, and unique username, plus optional phone data and a password hash for administrator access. Email and phone are independently unique when present. Phone is not an authentication method. |
| `user_identities` | Links a user to an external sign-in provider subject, such as Google. Provider and subject form a unique pair. |
| `roles` | Named authorization roles, including `ADMIN`. |
| `user_roles` | Join table assigning roles to users; a user/role pair is unique. |
| `departments` | Catalogue group name, description, icon/color keys, enabled state, and display order. |
| `apps` | Canonical app catalogue records, descriptions, logo URL, availability, visibility, and sort/featured values. |
| `app_departments` | Many-to-many relationship between apps and departments. |
| `app_links` | Website, Android, iOS, or other URL for each app. An app has at most one link of each type. |
| `app_favourites` | Signed-in users' saved apps. A user/app pair is unique. |
| `recent_apps` | Signed-in users' recent app activity and open count. A user/app pair is unique. |
| `admin_audit_logs` | Administrator, action, resource, optional structured details, IP address, and creation time. |

## Relationships

```mermaid
erDiagram
  User ||--o{ UserIdentity : authenticates_with
  User ||--o{ UserRole : assigned
  Role ||--o{ UserRole : grants
  App ||--o{ AppDepartment : categorized_as
  Department ||--o{ AppDepartment : contains
  App ||--o{ AppLink : has
  User ||--o{ AppFavourite : saves
  App ||--o{ AppFavourite : is_saved
  User ||--o{ RecentApp : opens
  App ||--o{ RecentApp : is_opened
  User ||--o{ AdminAuditLog : performs
```

Most dependent records are deleted when their user or app is deleted, as defined by Prisma cascade relations. Department deletion is restricted while it is assigned to an app. Audit records retain a required actor relation, so the actor user cannot be removed while referenced by audit history. No OTP-only tables exist. The phone and password hash fields are retained because they are part of user profile and administrator account data.

## Local database lifecycle

From `server/`, run `npm run db:generate` to generate Prisma Client, `npm run db:deploy` to apply checked-in migrations, and `npm run db:seed` to load the demonstration catalogue. For schema changes, create a migration with `npm run db:migrate -- --name describe_change` and review the generated SQL before committing it.
