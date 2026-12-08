# e-SK Manage — Design Brief

> Visual and UX direction for the rebuild. Second in priority after PROJECT_PLAN.md.
> Overrides the visual direction in the old `DESIGN.md`. Keep tokens and components from `design-system/` (and guidance from `.impeccable/`) that fit this brief; replace the rest.

## 0. Existing assets

- **Logos and images:** use the originals from `legacy-handoff/assets/` (see `ASSETS.md`). Don't redraw or AI-generate replacements.
- **System logo:** `sk-logo.svg` (the SK emblem in flag colours, no barangay name). Used only for the app itself: login, PWA icons, favicon, the product page.
- **Seals:** each workspace uploads its own **barangay, SK and municipality seals**. They appear in the sidebar, on the login screen after a workspace is chosen, on the workspace's public page and on printouts.
- **Bagong Pilipinas** logo ships with the app; it is used only in the printed letterhead.
- **Four-seal letterhead** (printouts): Municipality and Barangay on the left, SK and Bagong Pilipinas on the right.
- **Sample data:** the Tawiran SK seal, Barangay Tawiran seal and Municipality of Santa Cruz seal are seed data for the Tawiran workspace only. Never use them as app branding.
- **PWA icons:** generate 192px, 512px and maskable icons plus the favicon from the system logo.
- **Old screens:** `legacy-handoff/screenshots/` and `SCREENS.md` show what existed. Use them to keep features, not the old look.

---

## 1. The idea in one line

**A civic ledger, not a startup dashboard.** It should feel like the SK's own logbook, resolutions and budget sheets made digital: trustworthy, precise, local. It should not look like a template SaaS product.

Users are SK officials (ages 18–24), barangay staff and LYDO/municipal reviewers. They use it on cheap Android phones and office laptops, often on slow data. They need to get work done and print official papers.

KK members (ages 15–30) use the **Member Portal** almost only on phones: to see events, answer going / not going, check in by QR and ask about the budget. The **public** reads a barangay's public and transparency pages, often from a shared link. Both need the same plain, trustworthy look, with fewer controls.

---

## 2. What "AI slop" looks like (never do these)

- Purple/blue/pink gradients, gradient text, glowing blobs, glassmorphism
- Inter as the only font; everything `rounded-2xl` with soft shadows
- Hero sections with vague slogans ("Empowering the youth of tomorrow")
- A row of 4 identical stat cards as the first thing on the dashboard
- Emojis as icons, sparkle ✨ icons, random 3D illustrations
- Three-column "feature cards" with an icon on top of each
- Fake data ("John Doe", "Lorem ipsum", "+12.5% this month" that means nothing)
- Centered everything; equal spacing everywhere; no visual hierarchy
- Decorative animation on every element

---

## 3. Visual identity

### Color
Built on paper and ink, with one strong accent. Use the accent sparingly.

| Token | Use | Value (starting point) |
|---|---|---|
| `paper` | App background | `#F7F5F0` (warm off-white) |
| `surface` | Panels, tables | `#FFFFFF` |
| `ink` | Primary text | `#1B2330` (deep navy-ink) |
| `ink-muted` | Secondary text | `#5B6472` |
| `rule` | Borders, table lines | `#E2DED5` |
| `accent` | Primary buttons (the main action of each screen or section), active nav, links, focus ring | `#0038A8` (flag blue, the system logo's blue; 9.9:1 on white). **Decided 2026-12-07**; primary buttons in flag blue **decided 2026-12-08** |
| `sun` | Rare highlight (e.g. "due today"). A **fill only**, always with `ink` text on it; never text on light grounds | `#FCD116` (the logo's yellow) |
| `ok` | Status only: approved, verified, confirmed | `#2E6B3A` (muted green, 6.4:1) |
| `warn` | Status only: for review, due soon, near a budget limit | `#8A5A00` (muted amber, 5.9:1) |
| `danger` | **Only** danger, returned, rejected, voided, over budget and destructive actions | `#CE1126` (flag red, 5.6:1). Never decoration, never a role or brand colour |

- Status colours always come with text or an icon, never colour alone.
- Dark mode: optional, later. Do the light theme well first.
- Each barangay uploads its **seals**. They appear in the sidebar, on printouts and on the login screen. That is the "branding", not custom colors.

### Typography
- **UI:** IBM Plex Sans (clear, civic, handles Filipino text well)
- **Money, reference codes, PSGC codes, ID numbers, mobile numbers:** IBM Plex Mono with tabular figures (`₱ 152,400.00`, `SK-RES-2026-014`, `0917 123 4567`). **Dates, times and counts** stay in IBM Plex Sans with tabular figures (`Dec 8, 2026, 4:40 PM`, `2 to do`). Decided 2026-12-08.
- **Headings on printouts and the public page:** a serif such as Source Serif 4, to give an official-document feel
- Type scale: 12 / 14 / 16 / 20 / 24 / 32. Body text is 14–16px. Line height 1.5.

### Shape and depth
- Border radius: 6px (inputs, buttons), 8px (panels). No pills except status tags.
- Separate content with **borders and whitespace**, not shadows. Use a shadow only on popovers and modals.
- 8px spacing grid.

### Icons
- One set only: **Lucide**, 1.5px stroke, 16–20px. Icons always come with a label in navigation.

### Signature details (what makes it feel real)
- **Reference numbers** on everything: `SK-RES-2026-014`, `ABYIP-2027`, `PRJ-2026-031`
- **Stamp-style status tags** for approvals: `APPROVED`, `RETURNED`, `FOR REVIEW`. Uppercase, letter-spaced, thin border, slight tint.
- **Signatory blocks** on printable documents (Prepared by / Noted by / Approved by), with real names from the officials list
- **Ledger tables** for budget: right-aligned mono numbers, running balance column, subtotals with a top rule
- **Purok / sitio** and real barangay names in all seed data and examples

---

## 4. Layout & UX principles

1. **"What needs action" first.** The dashboard opens with a task list: items for review, deadlines this week, returned submissions, members aging out. Stats come second and are small.
2. **Tables are the main surface,** not cards. They're dense but readable, with sticky headers, filters at the top, and bulk actions.
3. **One primary action per screen,** placed in the same spot every time (top right of the page header).
4. **Mobile = bottom nav** with 4 items. Console: Home, Youth, Programs, More. Member Portal: Home, Events, Budget, Profile. Tables collapse into list rows with the key fields; tapping a row opens the detail view.
5. **Forms follow the real paper forms** (e.g. the KK profiling form) in the same order and grouping, so officials recognize them.
6. **Every empty state teaches:** say what this section is for and give one button to start. No sad-face illustrations.
7. **Language:** English UI with Filipino where officials actually use it (Purok, Kagawad, Katipunan ng Kabataan, KK Assembly). Every label follows the **Glossary in PROJECT_PLAN.md §13** (e.g. "Audit Logs", "Financial Report", "Void"). Plan for i18n (en / fil) from the start.
8. **Fast on slow data:** skeleton rows instead of spinners; optimistic updates; no heavy images; total JS kept small.
9. **Print matters:** every report and document has a clean print/PDF layout on A4/Legal with the barangay seal, header and signatories.
10. **Accessibility:** WCAG AA contrast, visible focus rings, 44px touch targets, labels on every input.

---

## 5. Key screens to design first

1. **Login:** barangay seal, system name, a plain form. No stock photos.
2. **Dashboard (barangay):** action list → budget ledger summary → youth breakdown by age group (15–17, 18–24, 25–30) and classification → upcoming activities
3. **Youth list + profile form:** the most-used screen, so make it excellent
4. **ABYIP / budget ledger:** a spreadsheet-like but guided view
5. **Approval detail:** document preview on the left; history and comments on the right; Approve / Return buttons
6. **Municipal dashboard:** compare barangays in a table, with a status for each (submitted / late / not started)
7. **Public landing page** (for other SKs that want to adopt it): real screenshots, what it automates, how to onboard, contact. Plain, honest copy.
8. **Workspace public page + transparency** (`/b/[slug]`): the barangay's seals and SK name, officials, current programs, upcoming events; then the approved Annual Budget as a ledger, spending vs. budget per program, liquidated programs, expenses with redacted receipts. Reads like a posted public notice: plain, factual, printable. No personal data anywhere.
9. **Member Portal home + QR check-in:** next event with going / not going, a big "Scan to check in" action, residency status, announcements. The check-in screen is the camera and one sentence; the result is a clear stamp (`CHECKED IN` / `QR EXPIRED`).
10. **Event QR display (officer):** full-screen QR that rotates, the event name, a live count and list of check-ins, and the fallback "Scan a youth's QR ID / search by name".

---

## 6. Installed app (PWA)

- The app opens straight to the dashboard (or login), never a marketing page
- Splash/background color = `paper`; theme color = `ink`
- The install banner follows this brief: plain panel with a border, the system logo, one-line benefit, "Install" and "Not now". No gradients or illustrations.
- An offline page in the same style: "You're offline. Recently viewed records are still available."

## 7. Motion

- 150–200ms ease-out for hovers, dropdowns and modals. Nothing bounces.
- Use motion only for feedback: saving → saved, row added, toast. No decorative animation.

---

## 8. Instructions for Claude Code

- Set up the tokens above in Tailwind config and CSS variables before building screens (accent confirmed: flag blue `#0038A8`)
- Review `DESIGN.md` and `design-system/`; list what you're keeping and what you're replacing, and update `DESIGN.md` to point to this brief
- Use shadcn/ui as a base, but restyle it to this brief (radius, borders, fonts, colors). Never ship default shadcn look.
- Use realistic seed data (Filipino names, real puroks, real peso amounts), never "John Doe"
- Before finishing any screen, check it against §2 and remove anything on that list
- Build mobile and desktop layouts together for every screen
