# e-SK Manage

Project and financial management for the **Sangguniang Kabataan (SK)**: youth records (KK profiling), plans and budgets, programs, assemblies, documents and reports, with the SK's spending open to the public. It starts with Barangay Tawiran, Santa Cruz, Marinduque, and is built so any barangay can adopt it.

**Team members**
- Djan Carlo C. Palmero
- Dianne P. Mantala
- Angel Rose A. Dela Torre
- Mhervin M. Mabuti
- Joyzel H. Saguid

| Document | What it is |
|---|---|
| [PROJECT_PLAN.md](PROJECT_PLAN.md) | Source of truth: stack, modules, rules, phases, glossary |
| [DESIGN_BRIEF.md](DESIGN_BRIEF.md) | Visual and UX direction |
| [GAP_CHECK.md](GAP_CHECK.md) | Features of the old version compared with the plan, with decisions |

---

## Stack

TypeScript everywhere, in a Turborepo + pnpm monorepo.

| Part | Technology | Hosted on |
|---|---|---|
| Web app / PWA | Next.js 16 (App Router), Tailwind CSS 4, TanStack Query | Vercel |
| API | NestJS 12 (REST, Swagger) | Render |
| Database | PostgreSQL + Prisma 7 | Neon (`production` branch; `dev` branch for local work) |
| Tests | Vitest everywhere | — |

```
apps/
  api/            NestJS API            → http://localhost:4000/api/v1  (docs: /api/docs)
  web/            Next.js web app       → http://localhost:3001
packages/
  config/         shared TypeScript, ESLint and Prettier presets
  types/          enums, labels, API shapes, Manila time helpers
  validation/     Zod schemas and refusal messages (API + web)
  permissions/    the one permission map and can() (API + web)
  api-client/     typed fetchers and React Query hooks
  db/             Prisma schema, migrations, seed assets, database client
```

Shared packages are compiled to `dist/` and must be built before the apps; `turbo` does this for you.

---

## Getting started

**You need:** Node.js 24 and Git. Docker is **not** required.

1. **pnpm via Corepack** (comes with Node). If `corepack enable` fails with a permissions error on Windows, install the shim into your user folder instead:
   ```bash
   corepack enable                      # or, on Windows without admin:
   corepack enable --install-directory "%APPDATA%\npm" pnpm
   ```
   The repo pins `pnpm@10.34.9`; Corepack picks it up from `package.json`.

2. **Install**
   ```bash
   pnpm install
   ```

3. **Environment.** Copy `.env.example` to `.env` in the repo root and fill in the database URLs from the Neon **`dev`** branch (Neon console → select the `dev` branch → **Connect**):
   - `DATABASE_URL`: connection string with **pooling on** (host contains `-pooler`)
   - `DIRECT_URL`: connection string with **pooling off** (used by migrations)

   - `JWT_SECRET`, `JWT_REFRESH_SECRET`: two different random strings (`openssl rand -base64 48`). If left empty, the API makes up new ones at every start and everyone is signed out on each restart.
   - `PROXY_SHARED_SECRET`: leave empty locally (the API then accepts direct requests and says so at start-up), or set it to test the production setup; the web app reads it from the same `.env`.
   - Email: leave `EMAIL_PROVIDER=console`. Codes and invite links then appear in the API's terminal instead of being sent.

   `.env` is ignored by git. Never point a laptop at the `production` branch.

4. **Database**
   ```bash
   pnpm db:migrate        # applies migrations to the Neon dev branch
   pnpm db:seed           # locations (PSGC), the sample Tawiran workspace, dev sign-ins
   ```
   The seed reads the PSA PSGC workbook in `packages/db/seed/data/` (about 42,000 barangays; takes a minute the first time). Set `SEED_DEV_PASSWORD` in `.env` to also create one sign-in per staff role (`super@esk.test`, `municipal@esk.test`, `admin@`, `chair@`, `secretary@`, `treasurer@`, `kagawad@tawiran.test`).

5. **Run**
   ```bash
   pnpm dev               # API on :4000, web on :3001, packages in watch mode
   ```
   Open http://localhost:3001: the System status panel should show the API and database as **UP**.
   The web app uses port **3001** because 3000 is often taken (Grafana uses it on some of our machines). `WEB_URL` in `.env` must match it, or the browser blocks calls to the API (CORS).

---

## Everyday commands

| Command | What it does |
|---|---|
| `pnpm dev` | Run everything in watch mode |
| `pnpm build` | Build every package and app |
| `pnpm test` | Run all tests (Vitest) |
| `pnpm lint` / `pnpm typecheck` | ESLint / TypeScript across the repo |
| `pnpm check` | Lint, typecheck, test and build everything (run before committing). Safe while `pnpm dev` runs: the API compiles to `apps/api/.check/`, and `next build` never touches `next dev`'s `.next/dev` |
| `pnpm format` | Format with Prettier |
| `pnpm db:migrate` | Create and apply a migration after editing `packages/db/prisma/schema.prisma` |
| `pnpm db:seed` | Load locations and the sample workspace (safe to run again) |
| `pnpm db:generate` | Regenerate the Prisma client |
| `pnpm db:studio` | Browse the dev database |
| `pnpm --filter @esk/api test` | Run one package's tests |
| `pnpm test:int` | Integration tests against the Neon `test` branch (empties it first) |

The one-off commands run at most two tasks at a time (`--concurrency=2`). On a laptop, running more at once has made Windows refuse to start new processes (error `0xC0000142`). `pnpm dev` is not limited: its watchers are long-lived and mostly idle, and Turbo needs to start them all.

### Integration tests (real database)

`pnpm test` uses an in-memory stand-in for the database. `pnpm test:int` runs the main flows (onboarding → approval → invite → settings → lists → council handover → accounts → Audit Logs) against a real PostgreSQL database: a separate Neon branch called `test`. **Each run empties that database**, so it must never be dev or production.

One-time setup:
1. Neon console → your project → **Branches** → **New branch**. Name it `test`; any parent works (its data is wiped).
2. Select the `test` branch → **Connect** → turn **Connection pooling off** → copy the connection string.
3. Add it to `.env`: `TEST_DATABASE_URL="postgresql://..."`.
4. Run `pnpm db:test-reset --init` once. The reset refuses a database that has tables but was never marked as the test database (it might be dev or production pasted by mistake); `--init` marks it.

Then `pnpm test:int` whenever you want. The reset also refuses `TEST_DATABASE_URL` if it points at the same database as `DATABASE_URL` or `DIRECT_URL`.

---

## Conventions (short version; the plan has the rest)

- **Never hardcode a barangay.** Everything comes from the workspace.
- **Permissions** live in `packages/permissions`. API guards and the UI read the same map; the API is the authority.
- **Every list endpoint** takes `?page=&limit=&search=&sort=&order=` (max 100) and answers `{ data, meta }`. Errors are `{ statusCode, message, errors? }`.
- **Refusal messages** live in `packages/validation/src/messages.ts`, in plain words.
- **Money** is `Decimal(14,2)`. Funds and expenses are never edited; mistakes are voided with a reason.
- **Dates** are stored in UTC and checked in Asia/Manila time (`@esk/types` helpers). Never store a computed age.
- **Design:** only the tokens in `apps/web/app/globals.css` (Tailwind's defaults are switched off). See `/tokens` in the running app.
- **UI words** follow the glossary in PROJECT_PLAN.md §13 (e.g. "Audit Logs", "Financial Report", "Void").

---

## Deployment

| Part | Where | Config |
|---|---|---|
| API | Render, Singapore | `render.yaml` (Blueprint). Set `DATABASE_URL`, `DIRECT_URL` (Neon **production** branch), `WEB_URL`, `PROXY_SHARED_SECRET`, `EMAIL_API_KEY` and `EMAIL_FROM` (Brevo) in the Render dashboard. Health check: `/api/v1/health` |
| Web | Vercel | Root directory `apps/web`; build settings in `apps/web/vercel.json`. Set `API_PROXY_URL` to the Render URL (no `/api/v1`) and `PROXY_SHARED_SECRET` to the same value as on Render: the browser calls `/api/v1` on the web origin, `apps/web/proxy.ts` forwards it with the secret, and the API refuses anything without it (except `/api/v1/health`) |
| Database | Neon | `production` branch for Render, `dev` branch for local work |

Render's free tier sleeps after 15 minutes; open the health URL a minute before a demo.

---

## Previous version

The first version (React + Vite, Express + MongoDB) stays live until this rebuild is ready:
- Web: https://e-sk-manage.vercel.app
- API: https://e-sk-manage-api.onrender.com
- Part 1 proposal document: https://cdn.fbsbx.com/v/t59.2708-21/670355429_2320820221745170_1028523136457569548_n.pdf/e-SK-Manage_Web2.docx.pdf?_nc_cat=111&ccb=1-7&_nc_sid=2b0e22&_nc_eui2=AeFfK4DV2yL_ZcJQc4u0sb7gSd4Sx03ZKmBJ3hLHTdkqYM-fTydrqQgO7jqvvK0y-jiO1wta2IxhMAQX0no7SHOK&_nc_ohc=LfKCavdYwEgQ7kNvwEpRbwR&_nc_oc=Ado8H3dAFv3zrpGrb03pepjk5c7eOqqyfMvX_5sjA7w6FoXlnmCBCB-TIGsPkwqCyZ3wMzYVO4ybRlWps9saEwh5&_nc_zt=7&_nc_ht=cdn.fbsbx.com&_nc_gid=Vf5ERIgz3xBMZcP1b2lFDQ&_nc_ss=7a32e&oh=03_Q7cD5AH5sf_tsOYWXwFwRR8bEBUtT2aTLl855Y6blVQqF4krLQ&oe=69E38C7C&dl=1
