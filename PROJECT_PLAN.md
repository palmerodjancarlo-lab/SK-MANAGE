# e-SK Manage — Rebuild Plan

> Source of truth for rebuilding e-SK Manage. Read this before writing code.
> Build phase by phase (see §11). Do not skip ahead.

**Stack:** TypeScript full-stack (PERN-based): **Next.js** (frontend, delivered as a PWA) + **NestJS** (API) + **PostgreSQL** + **Prisma**, in a Turborepo monorepo.

---

## 0. Project Files & Priority

This repo is a fresh rebuild. The old MERN version lives in a separate repo and is **reference only**. Its handoff package is copied into `legacy-handoff/` (kept out of git).

| File / folder | Purpose | Priority |
|---|---|---|
| `PROJECT_PLAN.md` | Stack, structure, modules, rules, phases | 1 (wins all conflicts) |
| `DESIGN_BRIEF.md` | Visual and UX direction | 2 |
| `DESIGN.md`, `design-system/`, `.impeccable/` | Old design notes, tokens and skills; reuse only what fits the brief | 3 |
| `PRODUCT.md` | Product and feature notes from the old version | 3 |
| `GAP_CHECK.md` | Phase 0 result: old features compared with this plan, with the developer's decisions | Record |
| `docs/` | Capstone documentation (DFDs, use cases, ERD) | Reference |
| `legacy-handoff/` | Handoff from the old MERN project: features, data model, endpoints, screens, assets | Reference only |
| `REVISIONS.md` (when added) | Panel evaluation comments to address | Must be covered by the build |

Rules:
- If `DESIGN.md`, `PRODUCT.md` or `legacy-handoff/` mention MongoDB, Express or the old folder structure, ignore that part and update those files to match this plan.
- Never copy code from the old project. Reuse its **features, business rules, refusal messages, logos and images** only. Never reuse its visual design.
- The Phase 0 gap check was done on 2026-12-07 (`GAP_CHECK.md`) and its decisions are folded into this plan. **Run it again when `REVISIONS.md` arrives.**

---

## 1. Overview

**e-SK Manage** is a web-based system that **automates the day-to-day work of the Sangguniang Kabataan (SK)**: youth records (KK profiling), plans and budgets, programs and projects, assemblies and events, documents and reports. It also makes the SK's spending **open to the public**: anyone can see the approved budget and how it was spent, without signing in.

It starts with Barangay Tawiran but is built from day one so **any SK in any barangay can adopt it** (multi-barangay, see §5.0). Each barangay's data is isolated. Municipal admins (LYDO / SK Federation) monitor the barangays under them.

Three kinds of people use it:
- **SK officials** do the work in the **Console** (one area, menus by role).
- **KK members** (youth aged 15–30) register, get their residency verified, and use the **Member Portal**: events, check-in, budget questions, project suggestions.
- **The public** reads each barangay's **public page** and **transparency pages**.

Visual and UX direction: see **DESIGN_BRIEF.md**. Words used in the UI: see the **Glossary (§13)**.

It is delivered as **one Next.js web app that can be installed as an app (PWA)** on Android, iOS and desktop. It is fast, works offline for viewing, and uses live data from the same backend.

**Goals**
- Scalable to tens of thousands of records across all barangays
- Fast: cached reads, paginated lists, indexed queries
- Secure: permission-based and barangay-scoped access, audit trail
- Easy to maintain: TypeScript end-to-end, shared validation, types and permissions

> ⚠️ Domain rules below follow RA 10742 (as amended by RA 11768) and the old system's rules, which came from the SK's own documents. **Confirm the actual workflows with SK officials (interview results) before finalizing modules.** Real SK processes take priority over this document. Values marked **"to verify"** must be checked against DBM / DILG / COA guidelines.

---

## 2. Tech Stack

| Layer | Choice |
|---|---|
| Monorepo | Turborepo + pnpm workspaces |
| Language | TypeScript (strict) everywhere |
| Backend | NestJS (REST), Swagger/OpenAPI docs |
| Database | PostgreSQL + Prisma ORM (with the `pg` driver adapter) |
| Scheduler | `@nestjs/schedule` on the long-running API (reminders, QR rotation clean-up); BullMQ later if needed |
| Cache / queues (later) | Redis (optional; BullMQ for email/report jobs; shared rate-limit store) |
| Web / App | Next.js (App Router) + Tailwind CSS + shadcn/ui (restyled) |
| PWA | Serwist (service worker) + Web App Manifest |
| Data fetching | TanStack Query (React Query) |
| Forms / validation | React Hook Form + Zod (shared schemas) |
| Permissions | `packages/permissions`: one map used by API guards and UI |
| Auth | JWT access token (15 min) + refresh token (httpOnly cookie, 7 days), bcrypt |
| Realtime | Socket.IO (NestJS gateway) for approvals and notifications |
| File storage | Supabase Storage or Cloudinary (documents, photos); **private** bucket for receipts originals and ID documents |
| Email | Resend or Brevo (verification, password reset, notifications) |
| Reports | PDF (react-pdf or Puppeteer), Excel (exceljs) |
| OCR (later phase) | tesseract.js on the API, to pre-fill the expense form from a receipt |
| QR | Drawn locally (`qrcode` / `qrcode.react`); scanned in the browser. Never sent to an outside QR service |
| Hosting | Web → Vercel · API → Render/Railway · DB → Neon (`production` branch = production, `dev` branch = local development) |
| Testing | Vitest everywhere (API with `@nestjs/testing` + supertest; web with Testing Library; packages), Playwright (e2e, later) |

**Pinned versions** (Phase 1, 2026-12): Node 24 LTS, pnpm 10, TypeScript **6.0** (TypeScript 7 is not yet supported by typescript-eslint and the Nest CLI), NestJS 12, Next.js 16, React 19, Prisma 7.10, Tailwind CSS 4, Zod 4, Vitest. NestJS 12 projects are ES modules and use Vitest by default (decided 2026-12-07). Upgrade deliberately, one at a time.

### Why this stack
- **PostgreSQL:** SK data is relational (barangay → youth, plan → budget → expense → approval). Foreign keys and transactions keep records consistent; `DECIMAL` keeps peso amounts exact; reports are simple SQL. It scales well past tens of thousands of records.
- **NestJS:** modules per feature keep a growing system organized; built-in guards, validation and Swagger make access rules and docs consistent. It runs on Node, so Express experience carries over.
- **Next.js + PWA:** builds on React; one codebase serves both the website and the installed app; caching keeps it fast on slow mobile data and low-end Android phones.
- **TypeScript + shared Zod + shared permissions:** one source of rules, types and access checks for web and API; fewer runtime bugs, no drift between what the UI shows and what the API allows.
- **Prisma:** tracked migrations and generated types.
- **Vercel / Render / Neon:** free tiers, auto-deploy from git.

Known trade-offs: NestJS learning curve; iOS install is manual ("Add to Home Screen"); old MongoDB data needs a migration script.

---

## 3. Repository Structure

```
e-sk-manage/
├── apps/
│   ├── api/                      # NestJS
│   │   └── src/
│   │       ├── modules/
│   │       │   ├── health/
│   │       │   ├── auth/
│   │       │   ├── users/          # officials, invites, accounts
│   │       │   ├── barangays/      # workspaces, PSGC, seals, settings, lists
│   │       │   ├── council/        # terms, officials, committees, handover
│   │       │   ├── youth/          # KK profiling, youth QR IDs
│   │       │   ├── members/        # KK member accounts, residency verification
│   │       │   ├── plans/          # CBYDP, ABYIP
│   │       │   ├── budget/         # Annual Budget, appropriations, limits
│   │       │   ├── finance/        # funds received, expenses, donations, ledger
│   │       │   ├── programs/       # programs → projects → activities, stages
│   │       │   ├── assemblies/     # KK assemblies, meetings, events, attendance, QR
│   │       │   ├── announcements/
│   │       │   ├── engagement/     # budget questions, project suggestions
│   │       │   ├── transparency/   # public pages (no sign-in)
│   │       │   ├── documents/      # resolutions, minutes, uploads, versions
│   │       │   ├── approvals/      # workflow engine
│   │       │   ├── notifications/  # in-app + realtime gateway + email + reminders
│   │       │   ├── reports/        # PDF/Excel exports, report assignments, dashboards
│   │       │   ├── archive/        # archive, restore, year-end, purge
│   │       │   ├── audit-logs/
│   │       │   └── rewards/        # LAST phase, optional: points, rewards, avatar
│   │       ├── common/           # guards, decorators, filters, interceptors, pipes
│   │       ├── config/
│   │       └── main.ts
│   └── web/                      # Next.js + PWA
│       ├── app/
│       │   ├── (auth)/           # login, register (KK), forgot/reset password, verify email
│       │   ├── (console)/        # SK officials, workspace and municipal admins
│       │   │   ├── dashboard/  youth/  plans/  budget/  finance/  programs/
│       │   │   ├── assemblies/  announcements/  documents/  approvals/
│       │   │   ├── reports/  members/  users/  archive/  audit-logs/  settings/
│       │   ├── (member)/         # Member Portal: home, events, check-in, questions, suggestions, profile
│       │   ├── (public)/         # product page, /b/[slug] public page + transparency
│       │   ├── manifest.ts
│       │   ├── sw.ts
│       │   └── layout.tsx
│       ├── components/           # ui/ (shadcn, restyled), layout/, features/<module>/
│       └── lib/
├── packages/
│   ├── db/                       # Prisma schema, migrations, seed
│   ├── validation/               # Zod schemas + refusal messages (shared by api + web)
│   ├── types/                    # enums, shared TS types, time-zone helpers
│   ├── permissions/              # the one permission map + can() (shared by api + web)
│   ├── api-client/               # typed fetchers + React Query hooks
│   └── config/                   # eslint, tsconfig, prettier presets
├── design-system/ · docs/ · legacy-handoff/   # existing reference folders
├── render.yaml                   # API deploy
├── turbo.json
├── pnpm-workspace.yaml
├── PROJECT_PLAN.md
├── DESIGN_BRIEF.md
└── .env.example
```

---

## 4. Users, Roles & Access

| Role | Scope | Can do |
|---|---|---|
| `SUPER_ADMIN` | System | Manage barangays (workspaces), all users, system settings |
| `MUNICIPAL_ADMIN` (LYDO / SK Federation) | Barangays in own municipality | View everything, review/approve submissions, consolidated reports |
| `WORKSPACE_ADMIN` (technical administrator) | Own barangay | Users, settings, lists, seals, council terms, archive, audit logs. **No access to money records or approvals** |
| `SK_CHAIRPERSON` | Own barangay | Full access to own barangay, final SK-level approval, manage SK users, verify residency |
| `SK_SECRETARY` | Own barangay | Youth records, assemblies, attendance, minutes, resolutions, documents, announcements, Accomplishment Report |
| `SK_TREASURER` | Own barangay | Annual Budget, funds, expenses, donations, liquidation, Financial Report, ABYIP/CBYDP preparation |
| `SK_KAGAWAD` | Own barangay | View records, propose programs, encode data for their committee, announcements, attendance when assigned |
| `KK_MEMBER` | Own records in own barangay | Member Portal only: own profile, RSVP, self check-in, own questions and suggestions |

### 4.1 Permission map (`packages/permissions`)
- **One map, used by both sides.** Each permission key (e.g. `expense.approve`, `youth.update`) lists the roles allowed **and** optional conditions on the record:
  - **ownership**, e.g. "own records only" (a Kagawad edits only their own announcements; a member sees only their own questions)
  - **record state**, e.g. "only while DRAFT", "not after LIQUIDATED"
  - **separation of duties**, e.g. "cannot approve own entry"
  - **assignment**, e.g. "only the officer assigned to take attendance at this event"
- The API uses it in a `PermissionsGuard` with a `@Permission('key')` decorator for the role check, and calls `can(user, key, record)` in services for record conditions.
- The web app uses the **same** `can()` to show or hide actions. The UI only hides; the API is the authority.
- A plain-language "Who can do what" page is generated from the map.

### 4.2 Rules
- Every barangay-owned record has a `barangayId`. Every query is filtered by the user's barangay unless the role is `MUNICIPAL_ADMIN` (own municipality) or `SUPER_ADMIN`. `KK_MEMBER` is further limited to their own records.
- Enforce access in the **API** (NestJS guards: `JwtAuthGuard`, `PermissionsGuard`, `BarangayScopeGuard`).
- Every create, update, archive, approval and void writes to `audit_logs`.
- Public (no sign-in) endpoints live only in the `transparency` module and return approved, non-personal data.

---

## 5. Modules & Features

### 5.0 Multi-Barangay Adoption (Tenancy)
- Each barangay is a **workspace**, identified by a slug (e.g. `/b/tawiran`) and its PSGC code
- Location hierarchy: `Region → Province → Municipality → Barangay`, seeded from the **PSGC** (PSA) list, so any barangay in the country can be added. Nothing is hardcoded to one barangay or town.
- **Onboarding flow:** an SK chairperson submits a request (barangay, proof such as an appointment/oath document, contact) → super admin or municipal admin approves → workspace is created → chairperson invites officials by email
- **Workspace setup wizard:** upload the seals (barangay, SK, municipality), list the officials and their positions, set the fiscal year, SK fund amount, sitios/puroks, document number formats and budget limits
- **Term handover:** council terms (past / active / incoming). The incoming council can be set up ahead of time. When a new term starts, the outgoing officials' accounts are deactivated, records stay, and the new officials are invited. A KK member can be appointed as an officer and the appointment ended. Each record keeps who created or approved it.
- **Isolation:** all barangay-owned rows carry `barangayId`; guards enforce it, and Postgres Row-Level Security is a second layer (later phase)
- **Municipal view:** a municipality admin sees only barangays inside their municipality

### 5.0.1 Automation (the core value)
Things the system does so the SK doesn't have to do them by hand:
- Computes age and age group (15–17 / 18–24 / 25–30) and flags members who turn 31
- Generates the **KK profile summary** (by age group, sex, classification, sitio/purok) in one click
- Builds the **ABYIP draft** from the approved CBYDP items for the year
- Tracks the **budget ledger** live: allocated / obligated / spent / remaining per ABYIP item and per program; warns before overspending
- Checks the **budget limits** (§5.5) as amounts are entered
- Auto-numbers resolutions, minutes, programs and documents using the workspace's format
- Generates resolutions and minutes from templates, with the officials and signatories filled in
- **QR attendance** for KK assemblies, events and activities (§5.7)
- **Deadline reminders** (KK assembly schedule, budget and report submissions, items waiting for approval) via in-app and email
- One-click **printable reports** (PDF/Excel) with the four-seal letterhead and signatories
- **Public transparency pages** built from the approved records, with nothing retyped
- **Audit Logs** that show who did what, for transparency reviews

### 5.1 Auth & Accounts
- Login (email + password), logout, refresh token rotation
- **Officials** are created by invite (chairperson, workspace admin or super admin), one by one or in bulk. No public sign-up for officials.
- **KK members** self-register (§5.13). This is the only public sign-up.
- Email verification and password reset by **6-digit code**: stored **hashed**, valid 15 minutes, at most 5 wrong tries, then a new code is needed
- Change password; change email (code sent to the new address, valid 10 minutes, can be cancelled)
- Account lockout after 5 failed attempts (15 min) per account, plus per-IP rate limits on auth endpoints
- Tokens issued before a password change are refused; deactivated or archived accounts are refused on every request
- Admin: activate / deactivate, reset password, correct an official's name/contact/position (audited)
- KK members can delete their own account after confirming their password (Data Privacy Act of 2012)

### 5.2 Barangays (Workspaces)
- Barangay records come from the PSGC seed (name, PSGC code, municipality, province, region)
- Workspace fields: slug, seals (barangay, SK, municipality), status (`PENDING / ACTIVE / SUSPENDED`), settings (fiscal year, SK fund, number formats, budget limits, public contact details)
- **Lists the workspace manages:** sitios/puroks, program categories, beneficiary groups, activity types, event types, announcement categories, youth classifications. Add, rename (the new name shows on every record), hide (stays on old records), reorder, remove only if unused. Built-in items are locked.
- **Committees** and their heads (a Kagawad). A program's person responsible is chosen from them.
- **System check:** lists setup and data problems with where to fix each; recalculate saved totals
- **Export all records** of the workspace (no passwords, codes or ID documents)
- Start with Marinduque active for testing; the rest of the PSGC list is available for onboarding

### 5.3 Youth Profiling (KK)
- Katipunan ng Kabataan members, ages **15–30**
- Fields: name, sex, birthdate (age computed), civil status, sitio/purok, contact, education level/status, employment status, youth classification (in-school, out-of-school, working, PWD, etc.), registered voter (SK/regular), KK assembly attendance, data-privacy consent
- Search, filter and paginate (server-side); import/export CSV/Excel
- Auto-flag members who age out (>30). They become **former KK members**: records stay
- Duplicate check (name + birthdate + barangay)
- **Every youth record gets a QR ID** (random, not guessable, carries no personal data), printable as a card, for attendance by officials (§5.7)
- A youth record can be linked **1:1** to a KK member account (§5.13)

### 5.4 Plans
- **CBYDP** (3-year development plan) → **ABYIP** (annual investment program) derived from it
- Plan items: center of participation (health, education, environment, etc.), PPA (program/project/activity), objectives, target, budget, schedule, responsible person/committee
- Status flow: `DRAFT → SUBMITTED → APPROVED / RETURNED`; an approved plan is reopened only by the chairperson with a recorded reason (≥ 10 characters)

### 5.5 Budget
- **Annual Budget** for each fiscal year = beginning balance + 10% SK share of the barangay general fund + other receipts. Prepared by the Treasurer or Chairperson.
- The Chairperson **approves it with the SK Resolution** (number, date, signed copy). It is then **locked**. It changes only by **reopening** it with a recorded reason (≥ 10 characters), editing, and approving again. This is the only way to add money to a program after approval. There is no realignment or supplemental budget feature.
- Appropriations linked to ABYIP items and programs, by **budget class**: Personal Services (PS), MOOE, Capital Outlay (CO)
- **Budget limits are workspace settings**, checked on every save. Defaults (**to verify with DBM/DILG guidelines**):
  - PS ≤ **25%** of the base amount
  - training ≤ **15%** of the base amount
  - Capital Outlay only for items of **₱50,000** or more
  - the **base amount** the percentages are taken from is itself a setting
- Budgets nest: Annual Budget ≥ sum of programs ≥ projects ≥ activities. Every budget change needs a reason (≥ 5 characters), kept in the history.
- Live ledger: allocated vs. obligated vs. spent vs. remaining
- Liquidation per program/project

### 5.5.1 Finance (funds, expenses, donations)
- **Separation of duties:** nobody verifies or approves their own entry. The Chairperson approves others' expenses; **the Treasurer approves the Chairperson's**.
- **Funds received** with proof; the **other** officer (Chairperson ↔ Treasurer) confirms receipt
- **Expenses** with amount, date, store, items, PPA charged, budget class, and a **receipt (required)**. Counts only after approval.
  - Receipt date: not after today; not before January 1 of the previous year; for cancelled work, not after the cancellation date
  - No expenses on a `PROPOSED` program
  - Duplicate-receipt warning
  - Manual entry first. The **receipt reader (OCR)** that pre-fills the form comes in a later phase (§11).
- **Donations:** cash or in kind; offered → accepted (with a reference) or declined; acknowledged; use recorded. Accepted cash becomes a fund that must be confirmed.
- **Corrections only by voiding** (or rejecting) with a reason, then recording again. Funds and expenses are **append-only**: a saved record is never edited; each status change is its own row. Approved expenses can't be moved to another PPA.
- Cash on hand = confirmed funds − approved expenses. Fund utilization register (approved expenses + accepted donations).
- Receipt **originals are private**; the public sees only a redacted copy (§5.14)

### 5.6 Programs, Projects & Activities
- Three levels: **program → project → activity**, each linked to its ABYIP item and budget, with schedule and venue
- **Program stages:** `PROPOSED → APPROVED → ONGOING → COMPLETED → LIQUIDATED`, plus `CANCELLED` (needs a reason)
  - Only the Chairperson changes a stage; others request it (approvals engine)
  - Moving to `ONGOING` needs a supporting document
  - A program can't be completed while any project or activity in it is still open
  - Correcting a stage needs a reason
- **Project and activity status:** `PLANNED → ONGOING → COMPLETED`, plus `CANCELLED`
- Program fields: title, reference code (auto `YYYY-NNN` from the workspace format when blank), category, description, target beneficiaries, committee responsible, objectives, expected results, performance indicators, schedule
- Projects and activities the Secretary creates wait for the Chairperson's approval. On approved ones the Secretary edits details only and the Treasurer edits the budget only. The committee head may add progress, photos and files.
- Dates: start can't be in the past when created or moved into the past when edited; end ≥ start; children stay within their parent's dates
- Progress: project = completed ÷ non-cancelled activities; program = projects weighted by allocated budget. Milestones (set, report done, verify) and progress updates.
- Documents and photos on each level, with review status `PENDING / VERIFIED / REJECTED / SUPERSEDED`
- Participants (link to youth profiles) and attendance; accomplishment report with photos

### 5.7 Assemblies, Meetings & Events
- KK assemblies (at least twice a year), SK sessions and other events
- Agenda, minutes (link to Documents), calendar view
- Audience can be limited by sitio/purok and/or sex
- Members answer **going / not going**; reminder the day before
- **Attendance by QR, two ways:**
  1. **Primary: self check-in.** The event shows a **rotating, time-limited QR token** on the officer's screen. Signed-in KK members scan it with their own phones. Works only during the event window. Officers see a live list of check-ins.
  2. **Fallback: officers scan.** Officers scan a youth's **QR ID** (§5.3) or search by name, for youth without a phone or account. Mark several present at once; remove a wrong check-in.
- Attendance takers: the Chairperson or Secretary assigns an SK Kagawad to take attendance at one event
- Printable attendance sheet and blank sign-in sheet (paper backup)

### 5.8 Documents
- Types: resolution, ordinance, minutes, report, other
- Upload PDF/images, version history, tags, search
- Resolutions get a number, date and status
- Access rule per file type, decided up front: public (redacted receipt copies, published reports), workspace (documents, photos), private (receipt originals, ID documents; streamed only to permitted roles)

### 5.9 Approvals (workflow engine)
- One generic `approvals` table for plans, Annual Budget, appropriations, funds, expenses, donations, stage changes, Secretary drafts, residency, documents and reports
- Steps: SK-level review → (optional) municipal review
- **The approver can never be the submitter** (separation of duties, §5.5.1)
- Comment on approve/return; realtime notification to the submitter

### 5.10 Announcements
- By the Chairperson, Secretary and Kagawad; categories; pinning (Chairperson, Secretary)
- Kagawad edit or archive only their own
- New events and approved programs are announced automatically
- Members are notified of new and updated announcements; shown in the Member Portal and on the public page when marked public

### 5.11 Notifications
- In-app bell + realtime via Socket.IO; mark one or all as read
- Each official's **To Do** list (items to approve or confirm, attendance to take, minutes to write, reports due) also goes to the bell
- Email for important events (approval result, residency result, password reset)
- Reminders run on a real scheduler (`@nestjs/schedule`), never `setInterval` in request handlers
- Web push (PWA) in a later phase

### 5.12 Reports & Dashboard
- Dashboard per role: **"What needs action" first** (To Do, deadlines, returned items, members aging out), then budget utilization, youth by age group/classification/sex, program status, upcoming events
- Municipal dashboard: compare barangays (submitted / late / not started)
- Reports, each **Draft → Finalized**; only the Chairperson reopens a finalized report, with a reason (≥ 10 characters), and a copy is kept:
  - **Annual Budget**
  - **CBYDP** and **ABYIP**
  - **Financial Report**: funds received, spent and remaining, by PPA (Treasurer)
  - **Accomplishment Report**: what was done, with photos and attendance (Secretary)
  - **Fund utilization register**, **KK profile summary**, **youth masterlist**, attendance sheets
- The Chairperson **assigns who prepares each report and by when**; due dates feed the reminders
- Official formats (columns, order, signatories) follow the government forms exactly. Example: ABYIP is Prepared by the SK Secretary, Certified by the SK Treasurer, Approved by the SK Chairperson.
- **Four-seal letterhead** on every printout: Municipality and Barangay on the left, SK and Bagong Pilipinas on the right. The first three come from the workspace; Bagong Pilipinas ships with the app.
- Export to PDF and Excel

### 5.13 Members (KK member accounts)
- **Self-registration:** name, sex, birthdate (ages 15–30 only), sitio/purok from the workspace list, contact, email, password; email code; unique email; no duplicate name + birthdate in the workspace
- **Residency verification:** the member uploads a valid ID or proof of residency (private storage). The Chairperson **verifies** or **rejects with a reason**; the member is told the result and the reason.
- On verification the account is **linked 1:1 to a youth record**: an existing one is matched, or a new one is created from the registration
- Member Portal: home (announcements, upcoming events, residency status), events with RSVP and self check-in, own profile, own budget questions and project suggestions
- **A member never sees another member's data**

### 5.14 Transparency & Public Pages (no sign-in)
- **Public page per workspace** (`/b/[slug]`): about the SK, officials directory (photo, position, the contact details each official chooses to show), current programs, upcoming public events and announcements, contact. Content edited by the Chairperson. Nothing barangay-specific is hardcoded.
- **Transparency pages:** the approved Annual Budget (always shown once approved; nobody can hide it), spending vs. budget per program, liquidated programs, approved expenses with **redacted** receipts, fund utilization
- **Never show personal data.** Receipts keep a private original and a **public copy with names and ID numbers covered** (redaction tool in the app). Until a redacted copy exists, the public sees "receipt on file" only.
- Officials can preview the pages exactly as the public sees them

### 5.15 Engagement
- **Budget questions:** a member asks about the budget; the Chairperson or Treasurer answers; follow-ups in a thread. Members see only their own questions.
- **Project suggestions:** a member suggests a project; the Chairperson approves or declines; an approved suggestion can become a `PROPOSED` program.

### 5.16 Archive
- Archiving replaces deleting: archived records keep who archived them, when and why, and leave normal lists
- Each role sees the archived records it could have archived; restore; see a record's history
- Year-end archive of a finished fiscal year
- Permanent delete only by the Chairperson, never for money records

### 5.17 Audit Logs
- Who, what, when, before/after values (JSON), IP address
- Read-only, viewable by super admins, workspace admins and the Chairperson (own barangay)

### 5.18 Points, Rewards & Avatar Shop (LAST phase, optional)
- Award points for participation by a matrix (default: KK Assembly 30, SK program 15, volunteerism 10, consultation 10, leadership 10, active participation 5); levels Bronze 30, Silver 50, Gold 75, Platinum 100 (workspace settings)
- Points only for verified residents; points earned before verification are held. No new points past age 30.
- Confirmation before giving the same award twice in a short time; award many at once; leaderboard
- Rewards with stock; redemption requests handed over in person; reject or cancel refunds the points
- Avatar shop (items bought with points)
- **Data-model rule:** this module adds **only its own tables** (points ledger, rewards, redemptions, avatar items) that reference `YouthProfile`/`User`. It adds no required columns to existing tables, so it can be added later without breaking migrations.

---

## 6. Database Schema (Prisma)

The schema lives in `packages/db/prisma/schema.prisma`. Each phase adds the models it builds. The Phase 1 baseline holds the location and workspace tables, `User`, `YouthProfile` and `AuditLog`.

```prisma
enum Role {
  SUPER_ADMIN MUNICIPAL_ADMIN WORKSPACE_ADMIN
  SK_CHAIRPERSON SK_SECRETARY SK_TREASURER SK_KAGAWAD
  KK_MEMBER
}
enum Sex { MALE FEMALE }
enum ApprovalStatus { DRAFT SUBMITTED APPROVED RETURNED }
enum ProgramStage { PROPOSED APPROVED ONGOING COMPLETED LIQUIDATED CANCELLED }
enum ProjectStatus { PLANNED ONGOING COMPLETED CANCELLED }
enum BudgetClass { PS MOOE CO }
enum WorkspaceStatus { PENDING ACTIVE SUSPENDED }
```

Planned models by phase:
- **Phase 2:** `RefreshToken`, `AuthCode`, `Invite`, `CouncilTerm`, `CouncilOfficial`, `Committee`, `ListItem`, `WorkspaceSetting`, `Seal`
- **Phase 3:** youth profile fields, `YouthQrId`
- **Phase 4:** `Plan`, `PlanItem`, `AnnualBudget` (+ status changes), `Appropriation`, `Fund`, `FundStatusChange`, `Expense`, `ExpenseItem`, `ExpenseStatusChange`, `Donation`, `Liquidation`, `Approval`, `ApprovalStep`
- **Phase 5:** `Program`, `Project`, `Activity`, `StageChange`, `Milestone`, `ProgressUpdate`, `Assembly`, `AttendanceRecord`, `EventQrToken`, `Rsvp`, `Announcement`
- **Phase 6:** `MemberAccount` link, `ResidencyRequest`, `BudgetQuestion`, `QuestionMessage`, `Suggestion`, `RedactedReceipt`
- **Phase 7:** `Document`, `DocumentVersion`, `Notification`, `ReminderState`
- **Phase 8:** `Report`, `ReportVersion`, `ReportTask`
- **Phase 11 (optional):** `PointsEntry`, `Reward`, `Redemption`, `AvatarItem`, `AvatarLook`

Rules:
- Every barangay-owned model has `barangayId` + an index starting with it
- Every model has `createdAt`, `updatedAt`, `createdById`, `updatedById` (except log-like tables)
- Archive via `archivedAt`, `archivedById`, `archiveReason`; normal queries exclude archived rows
- Money uses `Decimal(14,2)`, never `Float`
- Funds and expenses are append-only: status changes are rows, balances are computed in SQL
- Dates are stored in UTC; "today" and date-only rules are checked in **Asia/Manila** time
- Embedded lists from the old system (attendance, documents, status history, budget lines, threads) are child tables
- Never store a computed age

---

## 7. API Conventions

- Base URL `/api/v1`; RESTful resources (`GET /youth`, `POST /youth`, `PATCH /youth/:id`, …)
- List endpoints: `?page=&limit=&search=&sort=&order=` (max limit 100)
- Response shape: `{ data, meta: { page, limit, total } }` for lists; `{ data }` for single items
- Errors: `{ statusCode, message, errors? }` via a global exception filter
- **Refusal messages** come from `packages/validation/messages` and keep the old system's wording where one exists (e.g. "To add money to it, the SK Chairperson reopens the Annual Budget with a reason and raises this program's budget."). The officials learned the system through these messages.
- Validate every request with Zod schemas from `packages/validation`
- Rate-limit auth endpoints (`@nestjs/throttler`)
- Swagger at `/api/docs`
- CORS restricted to the web domain; Helmet enabled
- Health check at `/api/v1/health` (checks the database)

---

## 8. Frontend & PWA

- App Router; route groups `(auth)`, `(console)`, `(member)` and `(public)`. Console layout has a sidebar (desktop) and bottom nav (mobile). The Member Portal has its own bottom nav.
- All data goes through `packages/api-client` hooks (React Query); never call `fetch` directly in components
- Show or hide actions with `can()` from `packages/permissions`
- Tables: server-side pagination, filters, search (TanStack Table + shadcn)
- Forms: React Hook Form + shared Zod schemas
- Mobile-first, responsive; works well when installed
- English UI with Filipino terms the SK uses (see §13); plan for i18n (en / fil) from the start
- **PWA:**
  - `app/manifest.ts` (name, icons 192/512 + maskable from `sk-logo.svg`, `display: standalone`, theme color)
  - `app/sw.ts` via Serwist: precache app shell; `NetworkFirst` for `/api/*` (5s timeout, offline fallback); default cache for static assets
  - `InstallAppBanner` component: uses `beforeinstallprompt` on Android/desktop, shows "Add to Home Screen" instructions on iOS, 7-day snooze, hidden when already installed
  - Offline page for uncached routes
- Realtime: Socket.IO client invalidates React Query caches on events (`approval.updated`, `notification.created`)

---

## 9. Non-Functional Requirements

- **Performance:** indexed queries, pagination everywhere, avoid N+1 (Prisma `include`/`select`), cache dashboards (Redis or short React Query stale time); public transparency pages are cached
- **Security:** bcrypt (cost 12), httpOnly secure cookies, hashed one-time codes, input validation, permissions + barangay scope on every endpoint, file type and size checks on uploads, private storage for receipt originals and IDs, no secrets in the repo (`.env` + `.env.example`)
- **Data privacy (Data Privacy Act of 2012):** youth records are personal data. Restrict access, log access to sensitive records, consent field during profiling, members see only their own data, public pages never show personal data, members can delete their account
- **Reliability:** daily DB backups (Neon/Supabase), archive instead of delete
- **Code quality:** ESLint + Prettier, strict TS, conventional commits, tests for services, guards and the permission map; refusal messages tested

---

## 10. Deployment

New GitHub repo ([`SK-MANAGE`](https://github.com/palmerodjancarlo-lab/SK-MANAGE)) → new Vercel and Render projects. The old repo and deployments stay untouched until the new version is ready to demo; then turn off their auto-deploy.

| Part | Host | Settings |
|---|---|---|
| Database | Neon (PostgreSQL), one project with two branches | **`production` branch (Neon's default) → production** (Render). **`dev` branch → local development.** Each branch has its own connection strings |
| API | Render Web Service (`render.yaml`) | Root dir: repo root (needs `packages/`). Build: `corepack enable && pnpm install --frozen-lockfile --prod=false && pnpm --filter @esk/db run migrate:deploy && pnpm turbo run build --filter=@esk/api...` · Start: `node apps/api/dist/main.js` |
| Web / PWA | Vercel (`apps/web/vercel.json`) | Root dir: `apps/web` · Framework: Next.js · Build: `cd ../.. && pnpm turbo run build --filter=@esk/web...` (builds the shared packages first) |

**Local development uses the Neon `dev` branch.** The developer's local `.env` (repo root, never committed) points `DATABASE_URL` and `DIRECT_URL` at the `dev` branch. Render's environment points them at the `production` branch. **Docker is optional and not required**: nothing in the repo depends on it. A local PostgreSQL also works if someone prefers it; only the connection strings change.
- `DATABASE_URL`: the **pooled** connection string (host contains `-pooler`), used by the running API
- `DIRECT_URL`: the **direct** connection string (no `-pooler`), used by Prisma migrations
- To start fresh, reset the `dev` branch from `production` in the Neon console; production data is never touched from a laptop
- **Integration tests** (`pnpm test:int`) use a third branch, **`test`** (`TEST_DATABASE_URL`, direct connection). Each run empties it, applies the migrations and loads the Marinduque locations; the reset refuses the dev URLs and any database it has not marked as the test database. Unit tests (`pnpm test`) never touch a database

**Seed** (`pnpm db:seed`, safe to run again): imports the PSA PSGC workbook in `packages/db/seed/data/` (falls back to a Marinduque extract of it when the file is absent), then, outside production only, the sample Tawiran workspace and, if `SEED_DEV_PASSWORD` is set, one development sign-in per staff role. To load a newer PSGC publication, replace the workbook and run the seed again: rows are matched by PSGC code, so workspaces stay linked.

**One origin for the browser.** The web app calls `/api/v1/*` on its own origin; the Next.js proxy (`apps/web/proxy.ts`) forwards those requests to the API (`API_PROXY_URL`). The refresh cookie is then first-party (`SameSite=Lax`, `Secure` in production), which Safari and other browsers that block third-party cookies require. On Render, `TRUST_PROXY_HOPS=2` (Vercel, then Render's proxy) so rate limits and Audit Logs see the client's IP.

**Only the web app may call the API.** The proxy adds the header `x-esk-proxy-secret` with `PROXY_SHARED_SECRET` (server-side only, never `NEXT_PUBLIC_`); the API compares it in constant time and refuses any request without the right value (403), except `/api/v1/health` for Render's health check. Without this, anyone could call the Render URL directly and send their own `X-Forwarded-For` to get around per-IP limits. Required in production, same value on Render and Vercel; optional locally.

**Environment variables** (names only; keep `.env.example` in sync):
- API: `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `WEB_URL`, `TRUST_PROXY_HOPS`, `PROXY_SHARED_SECRET`, `EMAIL_PROVIDER`, `EMAIL_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME`, `STORAGE_URL`, `STORAGE_KEY`, `PORT`, `NODE_ENV`
- Web: `API_PROXY_URL` (the Render URL, without `/api/v1`), `PROXY_SHARED_SECRET` (same value as the API)
- Seed (development only): `SEED_DEV_PASSWORD`
- Integration tests (development and CI only): `TEST_DATABASE_URL`
- Email: Brevo with one verified sender address (no domain yet), behind the `EmailSender` interface (`apps/api/src/common/email`); switching to Resend later is one new class. Outside production, emails are printed to the API log instead of sent.

Notes:
- Render's free tier sleeps after 15 minutes of inactivity (~50s first load). Warm it up before demos. The scheduler (§5.11) needs the instance awake: use a paid instance or an external cron ping before relying on reminders.
- `/api/v1/health` is the Render health check.
- Never commit `.env`. The `.gitignore` must cover `.env*` (except `.env.example`), `node_modules`, build output and `public/sw.js`.

---

## 11. Build Phases

0. **Gap check** ✅ done 2026-12-07 (`GAP_CHECK.md`). Run it again when `REVISIONS.md` arrives; wait for approval before coding the affected phase.
1. **Foundation:** monorepo setup, shared configs, Prisma + Postgres (baseline schema), NestJS skeleton with health endpoint, Next.js skeleton, env setup, **design tokens from DESIGN_BRIEF.md** in Tailwind, `packages/permissions` skeleton, deploy config for Render/Vercel, rewrite `README.md` for the new stack
2. **Auth, users & workspaces:** login, refresh, codes, lockout, permission + barangay-scope guards, PSGC seed, onboarding + setup wizard, seals, lists, committees, council terms and handover, user invites, `WORKSPACE_ADMIN`, archive mechanism, audit log interceptor
3. **Youth profiling:** CRUD, search/filter/pagination, import/export, QR IDs, dashboard counts
4. **Plans, budget & finance:** CBYDP/ABYIP, Annual Budget + SK Resolution + reopen, appropriations with budget limits, funds, expenses (manual entry), donations, voids, liquidation, approvals engine with separation of duties
5. **Programs & assemblies:** programs → projects → activities, stages, milestones, events, RSVP data, attendance (both QR ways), announcements, accomplishment data
6. **Members & Transparency:** KK self-registration, residency verification (with reasons), 1:1 youth link, Member Portal, self check-in, budget questions, project suggestions, public page per workspace, transparency pages with redacted receipts
7. **Documents & notifications:** uploads with access rules, versions, realtime + email notifications, To Do, scheduled reminders
8. **Reports & dashboards:** report assignments, Draft → Finalized → reopen, four-seal letterhead, PDF/Excel exports (Annual Budget, CBYDP, ABYIP, Financial Report, Accomplishment Report, registers), role and municipal dashboards
9. **PWA & polish:** service worker, install banner, offline page, performance pass, e2e tests, deployment
10. **Receipt reader (OCR):** pre-fill the expense form from a receipt photo; officer confirms before saving
11. **Points, rewards & avatar shop (optional):** §5.18

Each phase ends with: migrations applied, seed updated, tests passing, deployed to staging.

### Backlog (agreed, not yet scheduled)

Kept here so they are not forgotten; give each a phase before building it.

- **Permanent delete of archived records** (§5.16, `GAP_CHECK.md` F5). Archive and restore exist (Phase 2); permanent delete does not. Chairperson only, only for records already archived, never for money records (funds, expenses, donations, liquidation). Ask for the reason and a typed confirmation; keep an Audit Logs entry that says what was deleted, without its personal data.
- **System health page** (`GAP_CHECK.md` F6). A "System check" page: for super admins across workspaces, and for each workspace its own. Lists setup and data problems (e.g. a missing seal, no active council term, totals that no longer match their records), each with a link to where it is fixed, plus a "Recalculate totals" action. Builds on `/api/v1/health` (API and database status).

---

## 12. Instructions for Claude Code

- Follow this plan; ask before changing the stack or the structure
- Follow DESIGN_BRIEF.md for every screen; never ship the default shadcn look
- Never hardcode a specific barangay or municipality; everything comes from the workspace
- Follow the file priority in §0; never copy code from the old project
- Every item in `REVISIONS.md` must map to a module or phase; mark items done as they're built
- Work one phase at a time; summarize what was done and what's next at the end of each phase
- Put shared schemas, types and permissions in `packages/`, never duplicated in apps
- Every new endpoint needs: Zod validation, permission guard, barangay scoping, audit logging, Swagger decorators
- Every list endpoint is paginated
- Use `Decimal` for money and `DateTime` for dates; never store computed age
- Use the Glossary (§13) for every label in the UI
- Write complete files, not partial snippets
- Keep `.env.example` updated whenever a new env variable is added

---

## 13. Glossary

Use these words in the UI. They come from the SRS and `PRODUCT.md`.

| Term | Meaning | Don't use |
|---|---|---|
| **SK** (Sangguniang Kabataan) | The youth council of a barangay | |
| **KK** (Katipunan ng Kabataan) | All residents of a barangay aged 15–30 | |
| **KK member** | A youth in the KK; in the system, a youth record and optionally a member account | "user", "kabataan account" |
| **Former KK member** | A KK member past age 30; the record stays | |
| **SK Chairperson**, **SK Secretary**, **SK Treasurer**, **SK Kagawad** | SK positions | "SK Member" for a Kagawad, "admin" for the Chairperson |
| **Workspace administrator** | Technical administrator of one barangay's workspace | |
| **KK Assembly** | The general assembly of the KK, at least twice a year | |
| **PPA** | Program, Project or Activity | |
| **Program → Project → Activity** | The three levels of a PPA | |
| **CBYDP** | Comprehensive Barangay Youth Development Plan (3 years) | |
| **ABYIP** | Annual Barangay Youth Investment Program | |
| **Annual Budget** | The SK's budget for one fiscal year, approved by SK Resolution | |
| **SK Resolution** | A numbered, dated resolution of the SK council | |
| **PS / MOOE / CO** | Budget classes: Personal Services; Maintenance and Other Operating Expenses; Capital Outlay | |
| **Funds received** | Money that came in, confirmed by the other officer | "income" |
| **Expense** | Money spent, with a receipt, charged to a PPA | "transaction" |
| **Void** | Cancel a saved money record, with a reason; it stays visible | "delete", "edit" |
| **Liquidation** | Accounting for the money spent on a PPA | |
| **Financial Report** | Funds received, spent and remaining, by PPA (Treasurer). Called "Fund Utilization Report" in the old system. **To verify with the SK Treasurer** that these are the same document | |
| **Accomplishment Report** | What was done, with photos and attendance (Secretary). A separate document from the Financial Report | |
| **Fund utilization register** | List of approved expenses and accepted donations for a year | |
| **Audit Logs** | The read-only record of who did what | "Audit Trail" |
| **Feedback** | Members' comments | "Saloobin" |
| **Sitio / Purok** | Part of a barangay; each workspace names its own list | |
| **Residency verification** | The Chairperson's check that a KK member lives in the barangay | |
| **Console** | The officials' area (one area, menus by role). The old system split it into Head Console and SK Console | |
| **Member Portal** | The KK members' area | |
| **Public page** / **Transparency** | A barangay's pages that anyone can read without signing in | |
| **Workspace** | One barangay's space in the system | "tenant" in the UI |
