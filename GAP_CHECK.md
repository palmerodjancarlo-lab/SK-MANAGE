# Phase 0 — Gap Check

Old features (from `legacy-handoff/`) and `PRODUCT.md` items that `PROJECT_PLAN.md` does not cover, or covers only in part. `REVISIONS.md` is not in the repo yet, so panel comments are not checked here.

## Decisions (developer, 2026-12-07): folded into PROJECT_PLAN.md and DESIGN_BRIEF.md

All suggestions were **approved as written**, with these decisions and changes:

| Items | Decision | Plan section |
|---|---|---|
| A1–A10 | **Keep KK member accounts**, linked 1:1 to a youth record. Self-registration → residency verification (verify or reject with a reason) → linked account. Members never see others' data. Transparency is **public, no sign-in**, with redacted receipts. Public page per workspace. Moved to a new **Members & Transparency** phase (6) | §5.13–5.15, Phase 6 |
| A6, A7, B3 | Budget questions, project suggestions, RSVP **going / not going** (no "maybe") | §5.7, §5.15 |
| B4, B5 | **QR: both.** Primary: rotating, time-limited event QR scanned by members. Fallback: officers scan a youth's QR ID or search by name. Every youth record gets a QR ID | §5.3, §5.7 |
| B8–B10 | Points, rewards and avatar shop moved to the **last phase (11), optional**; separate tables only, so no breaking migrations | §5.18 |
| C3 | Budget limits are **workspace settings** with defaults PS 25%, training 15%, CO ≥ ₱50,000, marked "to verify with DBM/DILG" | §5.5 |
| C7 | Receipt reader (OCR) kept, **manual entry first**, OCR in Phase 10 | §5.5.1, Phase 10 |
| D2 | Program stages `PROPOSED → APPROVED → ONGOING → COMPLETED → LIQUIDATED`, plus `CANCELLED` | §5.6 |
| F1 | One permission map in `packages/permissions` (role + ownership + record state + separation of duties), used by API guards and UI | §4.1 |
| F3 | **Keep** the technical administrator as `WORKSPACE_ADMIN` (no money, no approvals) | §4 |
| Terms | SRS / `PRODUCT.md` terms in the UI; Financial Report and Accomplishment Report are separate documents; glossary added | §13 |
| Accent | Flag blue `#0038A8`; red `#CE1126` only for danger/returned/rejected; yellow `#FCD116` = sun | DESIGN_BRIEF §3 |
| Logos | `sk-logo.svg` = app logo; Tawiran, Barangay and Municipality seals = Tawiran sample data; Bagong Pilipinas ships with the app; workspaces upload their own seals | DESIGN_BRIEF §0 |

**Dropped:** F12 (separate sign-in per browser tab). It conflicts with the plan's refresh-token cookie, which all tabs share.
**Deferred:** F13 dark mode (later, per the brief).

`REVISIONS.md` is not here yet. Run this check again when it arrives.

---

The **Suggestion** column below is Claude's original recommendation.

| Plan today | Meaning |
|---|---|
| Missing | The plan does not mention it |
| Partial | The plan mentions it but leaves out the rules |
| Conflict | The plan does it differently |

---

## A. The member side: the biggest decision

The plan has no KK member accounts. Users are officials only, and there is no public sign-up (§5.1); KK members are `YouthProfile` records. As a result, everything below disappears. In the old version, Modules 4–6 of the SRS (Dec 1, 2026) cover this.

| # | Old feature | Plan today | Suggestion |
|---|---|---|---|
| A1 | KK member self-registration: ages 15–30, sitio from the list, email code, no duplicate email or full name | Conflict: no public sign-up | Decide first. If kept, link a member account to a `YouthProfile` |
| A2 | Residency verification: member uploads an ID (stored privately), Chairperson verifies, and **rejects with a reason** (a gap in the old version) | Missing | Add, if A1 is kept |
| A3 | Member portal: Home, Programs, Budget, Events, Profile | Missing | Add, if A1 is kept |
| A4 | **Budget transparency:** members see the approved Annual Budget, spending per program, and approved expenses with receipts. The approved Annual Budget figure is always shown and nobody can hide it (Chairperson, 2026-11-28) | Missing | Add. This is the core accountability feature, and it can also be a page that needs no sign-in |
| A5 | "What members see": officials preview the member pages | Missing | Add with A4 |
| A6 | Budget questions from members, with answers from the Chairperson or Treasurer, and follow-ups | Missing | Add, if A1 is kept |
| A7 | Project suggestions from members: the Chairperson approves or declines, and an approved one can become a program | Missing | Add, if A1 is kept |
| A8 | Public page **for the barangay's residents**: history, programs, upcoming events, officials, contact; edited by the Chairperson. The plan's landing page is for other SKs that want to adopt the system | Conflict | Add as a public page per workspace (`/b/<slug>`) |
| A9 | Directory of SK officials, with the contact details each official chooses to show | Missing | Add (small) |
| A10 | Member deletes their own account after confirming the password (Data Privacy Act of 2012) | Missing | Add, if A1 is kept |

## B. Events, attendance and engagement

| # | Old feature | Plan today | Suggestion |
|---|---|---|---|
| B1 | **Announcements:** categories, pinning, events and approved programs announced automatically, sign-ups on an announcement. SK Members edit only their own | Missing | Add |
| B2 | General events, not just KK assemblies and SK sessions: calendar view, limited to some sitios and/or one sex | Partial (§5.7) | Add to the assemblies module |
| B3 | Going / not going / maybe, volunteers, feedback and comments, a reminder the day before | Missing | Add, if A1 is kept |
| B4 | **QR check-in by the member:** the event shows a QR code that works only on the event day and until it expires; the member scans it with their own phone; officials see a live list of check-ins. The plan has officials scan each youth's QR instead | Conflict | Decide the direction. The plan's way needs a QR ID for each youth |
| B5 | Mark present (one or several at once) for members without a phone; remove a check-in; print a blank sign-in sheet as a paper backup | Partial ("search by name") | Add |
| B6 | Attendance takers: the Chairperson or Secretary assigns an SK Member to take attendance at one event | Missing | Add |
| B7 | Minutes written by the Secretary | Covered (§5.7, §5.8) | — |
| B8 | **Points:** award matrix (KK Assembly 30, SK program 15, volunteerism 10, consultation 10, leadership 10, active participation 5); levels Bronze 30, Silver 50, Gold 75, Platinum 100; points held until residency is verified; no new points after age 30; confirmation before giving the same award twice; giving points to many members at once; leaderboard and standings | Missing | Decide (needs A1) |
| B9 | **Rewards:** stock, redemption requests, handed over in person, refund on reject or cancel | Missing | Decide (needs B8) |
| B10 | Avatar shop: avatar items bought with points | Missing | Suggest Drop, or move to a later phase |

## C. Money: the plan's §5.5 is much thinner than the old rules

| # | Old feature | Plan today | Suggestion |
|---|---|---|---|
| C1 | Annual Budget = beginning balance + 10% SK share + other receipts. The Chairperson approves it with the SK Resolution number, date and signed copy, and then it is **locked** | Partial ("10% entered per year") | Add |
| C2 | Reopen an approved Annual Budget with a reason of at least 10 characters; this is the only way to add money to a program | Missing | Add |
| C3 | Budget classes PS, MOOE and CO. **PS ≤ 25%, training ≤ 15%, CO only for items of ₱50,000 or more**, and a setting for which amount the 25% and 15% limits are taken from | Missing | Add. These are DILG/COA rules |
| C4 | Budget limits nest (Annual Budget ≥ programs ≥ projects ≥ activities); every budget change needs a reason of at least 5 characters, kept in the history | Partial ("warns before overspending") | Add |
| C5 | **Funds received** with proof, verified by the *other* officer | Missing | Add |
| C6 | **Two-person rule:** nobody verifies their own fund or approves their own expense. The Treasurer approves the Chairperson's own expenses. The plan has "Treasurer encodes, chairperson approves" | Conflict | Add as a rule in the approvals engine |
| C7 | **Receipt reader (OCR)** fills in the expense form; warning when a receipt looks like a duplicate | Missing | Add (Phase 4 or later) |
| C8 | Receipt date rules: not after today; not before January 1 of last year; for cancelled work, not after the cancellation date. No expenses on a Proposed program | Missing | Add |
| C9 | Corrections only by reject or void with a reason, then record again; history is append-only; approved expenses can't be moved to another program. Saved expenses can't be edited (`PRODUCT.md`) | Partial (audit log only) | Add: funds and expenses as unchangeable rows with status-change rows |
| C10 | **Donations:** cash and in kind; offered, then accepted (with a reference) or declined; acknowledge; record how it was used. Accepted cash becomes a fund that must be verified | Missing | Add |
| C11 | Cash on hand = verified funds − approved expenses; ledger; check and recalculate saved totals | Partial ("live balance") | Add |
| C12 | Fund utilization register (approved expenses + accepted donations); a published version for members | Partial ("budget utilization" export) | Add |
| C13 | Money flow: allocated → obligated → disbursed | Covered (§5.0.1 ledger) | — |
| C14 | **Private storage for receipts** (a gap in the old version; receipts there are public links) | Missing | Add: decide access per file type in Phase 6 |

## D. Programs, projects and activities

| # | Old feature | Plan today | Suggestion |
|---|---|---|---|
| D1 | Three levels: **program → project → activity**, each with its own budget and dates. The plan has plan items and projects/activities | Partial | Confirm: keep three levels under each ABYIP item? |
| D2 | Program stages: Proposed → Ongoing (**needs a document**) → Completed → **Liquidated**, or Cancelled (with a reason). The plan has `PLANNED / ONGOING / COMPLETED / CANCELLED` | Conflict | Add Proposed and Liquidated, and the rules for each step |
| D3 | Only the Chairperson changes a stage; others request it. A program can't be completed while any part is still open. Correcting a stage needs a reason | Missing | Add (approvals engine) |
| D4 | The Secretary's new projects and activities wait for the Chairperson's approval. On approved ones, the Secretary edits only the details and the Treasurer only the budget. The committee head can add progress and files | Partial | Add |
| D5 | Program fields: category, beneficiary groups, **committee responsible**, objectives, expected results, performance indicators; reference code `YYYY-NNN` made automatically | Partial (plan item fields) | Add the missing fields |
| D6 | Progress: project = completed ÷ non-cancelled activities; program = projects weighted by budget. Milestones (set, report, verify); progress updates | Missing | Add |
| D7 | Documents on programs, projects and activities with a review status: pending / verified / rejected / superseded; progress photos | Partial (§5.8 versions) | Add the review status |
| D8 | Date rules: start can't be in the past; end ≥ start; children stay within their parent's dates | Missing | Add |
| D9 | **Committees** and their heads (the plan mentions "assigned committee" for Kagawad, but has no Committee model) | Missing | Add |

## E. Reports

| # | Old feature | Plan today | Suggestion |
|---|---|---|---|
| E1 | Reports: Annual Budget, Fund Utilization, ABYIP, **CBYDP**, Accomplishment Report. The plan's export list leaves out the CBYDP and the Annual Budget | Partial | Add |
| E2 | The Chairperson assigns who prepares each report and by when | Missing | Add (fits the deadline reminders) |
| E3 | Draft → finalized; only the Chairperson reopens, with a reason of at least 10 characters; a copy is kept | Partial (approval flow has no reopen) | Add reopen-after-approval |
| E4 | **Four-seal letterhead:** Municipality and Barangay on the left, SK and Bagong Pilipinas on the right. The plan has one barangay seal per workspace | Conflict | Let each workspace upload municipality, barangay and SK seals; ship Bagong Pilipinas with the app |
| E5 | Fixed signatories per report (e.g. ABYIP: Prepared by Secretary, Certified by Treasurer, Approved by Chairperson) | Covered (brief §3) | — |
| E6 | Excel export | Covered | — |

## F. Accounts, administration and upkeep

| # | Old feature | Plan today | Suggestion |
|---|---|---|---|
| F1 | **Permission map:** 58 permission keys, plus rules per record (own records only, two-person rule, attendance takers). The plan has `@Roles()` only, which can't express these | Conflict | Add a `@Permissions()` guard backed by one map in `packages/types`, shared with the web app |
| F2 | Council terms (past / active / incoming), turnover, appointing a KK member as an officer, ending an appointment | Partial (§5.0 handover) | Add incoming terms and appointments |
| F3 | Technical administrator: accounts, terms and audit log only, **no money** | Conflict (`SUPER_ADMIN` is system-wide) | Confirm it is dropped, or add a barangay IT role |
| F4 | Lists the SK maintains: sitios, program categories, beneficiary groups, activity types, event types, announcement categories. Renaming updates every record; hidden items stay on old records; reorder; built-in items are locked; items in use can't be removed | Partial (puroks only) | Add to the workspace settings |
| F5 | **Archive:** restore, year-end archive, permanent delete (Chairperson only), see what happened to a record | Partial (soft delete) | Add |
| F6 | System check (setup and data problems, with where to fix each), recalculate totals | Missing | Add (small) |
| F7 | Export all records, without passwords, codes or ID documents (data portability) | Missing | Add |
| F8 | Create officer accounts in bulk; admin resets a password; activate / deactivate | Partial (invites) | Add |
| F9 | Change email with a code sent to the new address; change password | Missing | Add (Phase 2) |
| F10 | A page that explains "who can do what" in plain language | Missing | Add (generated from F1) |
| F11 | To Do card per role, with one-click actions (Approve, Mark Completed, Verify fund …) | Covered (brief §4.1 action list) | — |
| F12 | Separate sign-in per browser tab, so officers can test several roles at once and closing the tab signs out | Conflict (refresh cookie is shared by all tabs) | Plan wins; drop |
| F13 | Dark mode | Brief: later | Later |

## G. Rules that carry across every module

| # | Item | Suggestion |
|---|---|---|
| G1 | Keep the old **refusal messages** word for word (e.g. "reopen the Annual Budget with a reason…"); the SK learned the system through them. Keep them in one shared file | Add to `packages/validation` |
| G2 | "Today" is checked in Asia/Manila time; dates are stored in UTC | Add to Phase 1 config |
| G3 | Email, reset and email-change codes stored **hashed**, at most 5 wrong tries, valid 15 minutes (10 for email change) | Add (Phase 2) |
| G4 | Reminders run from a real scheduler (`@nestjs/schedule` or BullMQ), not `setInterval` | Add (Phase 6) |
| G5 | Every record keeps `createdBy` / `updatedBy` | Add to the Prisma conventions |

## Terms to confirm

- `PRODUCT.md` uses "Financial report (not Accomplishment report)" and "Audit Logs (not Audit Trail)". The plan uses "accomplishment report" and "audit trail". Which terms stay?
- The old UI calls `sk_kagawad` **SK Member**. The plan uses **Kagawad**.
