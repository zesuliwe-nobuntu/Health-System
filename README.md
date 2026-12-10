\# Emergency Care Platform



Monorepo: NestJS API (`apps/api`), Next.js web (`apps/web`), Expo mobile (`apps/mobile`), shared types (`packages/shared-types`).



\## First-time setup



\### 1. Install dependencies

```bash

npm install

```



\### 2. Configure environment

```bash

Copy-Item apps\\api\\.env.example apps\\api\\.env

```



Edit `apps\\api\\.env` and set these three values to your own:



| Variable | Where to get it |

|---|---|

| `DATABASE\_URL` | Free Postgres at https://neon.tech — create a project, copy the \*\*pooled\*\* connection string |

| `REDIS\_URL` | Free Redis at https://upstash.com — create a database, copy the \*\*`rediss://`\*\* URL |

| `FIELD\_ENCRYPTION\_KEY` | Any long random string (e.g. 48 chars). \*\*Keep it stable\*\* — changing it breaks decryption of stored secrets |



Leave the other variables as they are for local development.



\### 3. Set up the database

```bash

npm run prisma:migrate -w apps/api -- --name init

npm run prisma:seed -w apps/api

```



The seed creates one pilot hospital, two ambulances, and eight test users.



\### 4. Run

Two terminals:

```bash

\# terminal 1

npm run dev:api          # http://localhost:3001, Swagger at /docs



\# terminal 2

npm run dev:web          # http://localhost:3000

```



\## Test users



All users have password `Password123!`:



| Email | Role |

|---|---|

| `admin@ecp.test` | System admin |

| `handler@ecp.test` | Call handler |

| `supervisor@ecp.test` | Clinical supervisor |

| `crew@ecp.test` | Ambulance crew (AMB-01) |

| `crew2@ecp.test` | Ambulance crew (AMB-02) |

| `reception@ecp.test` | Hospital reception |

| `clinician@ecp.test` | Clinician |

| `coordinator@ecp.test` | Duty coordinator |



These are \*\*fixed test fixtures\*\*, not secrets. Don't change them — the demo and CI rely on them.



\## Do not commit



\- `apps/api/.env` — holds your real database and Redis credentials

\- `.neon` — Neon CLI local state

\- Any file with a real connection string



These are in `.gitignore`.



\## Troubleshooting



\- \*\*`DATABASE\_URL not found`\*\* — you skipped step 2. Copy `.env.example` to `.env` and fill in your Neon URL.

\- \*\*`P1001: Can't reach database server`\*\* — your Neon compute is idle; add `\&connect\_timeout=15` to the end of `DATABASE\_URL`, or open the Neon console once to wake it.

\- \*\*`ECONNRESET` from ioredis\*\* — your `REDIS\_URL` starts with `redis://`. It must start with `rediss://` (TLS).

\- \*\*`FIELD\_ENCRYPTION\_KEY is required`\*\* — you didn't set it in `.env`. Any 48-char string will do; just don't change it after seeding.

