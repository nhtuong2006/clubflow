# CLAUDE.md — rules for the assistant (PA#3 front end, PA#4 server, PA#5 gates)

Team: Đào Duy Long (24127443), Nguyễn Hữu Tường (24127584) · CSC13008 · 24KTPM1
Product: ClubFlow, a club recruitment tool. Sources: `docs/clubflow-brief.pdf` (the brief), `docs/clubflow-business-spec.md` (rules BR-01 to BR-14), `FRONTEND.md` (routes, demo accounts, decisions).

## What you build (client/)
A React app made with Vite, in `client/`. It covers the whole main flow, steps C1–C11, for three roles (Executive, Applicant, Interviewer) and the Visitor. Every step must be reachable from the app's own links and buttons.

| Step | Who | What |
|---|---|---|
| C1 | Visitor | Published campaign: description, dates, instructions, departments, positions with quotas and requirements. Apply asks to sign in |
| C2 | Everyone | Sign in with a demo account, land on the home of that role, sign out |
| C3 | Executive | Create the campaign: details, dates, instructions, departments and positions (rows added and removed). Save as Draft, Preview Campaign, Publish Campaign. Invalid or missing fields stay on the screen with a message |
| C4 | Executive | Interview setup: interviewers per position, their slots, rooms from the list, one slot duration (15, 20 or 30 minutes) |
| C5 | Applicant | Apply for a position: student information, CV (PDF, at most 5 MB), motivation statement (at most 300 words), availability from the club's slots. Second position works; the same position again opens the existing application; a closed campaign shows the error and keeps what was entered |
| C6 | Applicant | My applications: one row per application with its status, the interview time and room once confirmed, the result once published. Only their own |
| C7 | Executive | Application review: statistics, search, filter, sort, pagination, CSV export; a drawer with the CV and the statement beside the list; internal note; Shortlist Candidate or Reject changes only that application; closing the drawer keeps the filters; Continue to Interview Scheduling |
| C8 | Executive | Scheduling: date, time window, duration, generate a draft; rows Proposed, Unassigned with a reason, or Conflict naming what overlaps; Edit, Resolve, + Assign Slot; Save Changes keeps the draft; export |
| C9 | Executive | Approve & Confirm Schedule: a summary; refused while any application is Unassigned or in Conflict, naming them; after confirmation everything is read-only and the screen shows Confirmed |
| C10 | Interviewer | Their assigned interviews and the CVs of those applications only; one assessment per interview |
| C11 | Executive, then Applicant | Pass or Fail per application, then publish; the applicant sees the result on that application and an in-app notification |

Use one campaign and one timeline on every screen. Student A applies for Content and Communications: applications A01 and A02 stay separate all the way; a decision on one never changes the other.

## Stack of client/ (do not change without asking)
- Vite + React, in `client/`. React Router with `BrowserRouter`. No other JavaScript framework (no Next.js, no Remix).
- Plain CSS: one stylesheet `client/src/styles.css` carried over from PA#2. No CSS framework, no CDN.
- No form library, no state library, no new dependency without asking me first.
- Page text may be in Vietnamese or English; code, comments, file names and docs are in English.

## The API is the only source of data
- The contract is `docs/api/`. **It is the thing you follow.** Call only endpoints that are in it. If an endpoint you need is not in the contract, **stop and say so**; do not invent one and do not read data from anywhere else.
- Edit `docs/api/` only when I ask for the change, and add its line under `## Changes` in the same commit, before the test and the code (see Server, order of work). Never edit `mock/`. If the mock, the server and the front end disagree, tell me; I decide whether the contract or the code is wrong.
- Relative paths only: `fetch('/api/applications')`, never `http://localhost:3001/...`. `client/vite.config.js` forwards `/api` to `http://localhost:3001` in both `server.proxy` and `preview.proxy`.
- No data written into a component: no campaign, position, application, interviewer, slot, room, schedule or count is typed in the source. Counts are computed from what the API returns.
- Every screen that loads data shows: a **loading** state, an **error** state with a **Retry** button that reloads without a page reload, and an **empty** state (a message, never a blank area, and every count reads 0).
- One request per thing a screen loads. No repeated requests while waiting. A search box sends no request per key: debounce or cancel.

## Routing, sign-in and shared state
- Every route in `FRONTEND.md` opens directly and after a reload. An unknown path shows a not-found screen.
- Moving between screens is a router `<Link>` or a form's submit button. The browser's Back button goes back.
- Signed out, a protected route goes to sign-in and, after sign-in, back to that route. A role that opens another role's route is turned away.
- The signed-in user and the token live in one React context, read through a hook. Signing out clears both. Every request after sign-in carries `Authorization: Bearer <token>`. The role comes from the token's answer, never from the URL or a checkbox.
- After an action (shortlisting, saving the draft) the screen updates from the API's answer, without a page reload. The review list keeps its filters when the drawer closes.

## Sign-in and protected routes
- Inside the app use `<Link>` / `<Navigate>`, never `<a href>` to a page of the app.
- One guard for the three roles, written with `<Navigate replace>`; never "render, then redirect in `useEffect`", and never protect a page only by hiding its link. While the session is being restored (`GET /api/auth/me` after a reload) show a loading state.
- Signed out: go to `/login?next=<path>`; after sign-in go to `next` only if it is a path inside this app (starts with one `/`, not `//`, no scheme); otherwise to the home of the role. A role opening another role's route goes to the home of its own role.
- The session is the token only, in `sessionStorage`; the role and the name come from `GET /api/auth/me`, never from storage or the URL. Sign-out removes the token.
- One message for a wrong e-mail or a wrong password. No password, demo or not, in `client/src`.
- The search and the filters of a list live in the query string, and typing replaces the history entry (the review list keeps its filters when the drawer closes).

## Forms
- Every input has a visible `<label>`. Radio and checkbox groups use `<fieldset>` and `<legend>`.
- Before sending, check what the contract requires. After the first try show **one message per field**, next to the field and tied to it (`aria-describedby`) so `Tab` reaches the message with the field, including a field inside a row of positions.
- A `400` from the API shows its field messages on the matching fields. What the user typed stays after an error.
- The submit button cannot send twice while a request is out.
- Application form: refuse a CV that is not a PDF or is larger than 5 MB, and a statement of more than 300 words, before sending.

## Decisions of the product owners (cited in `FRONTEND.md`)
- Times are Vietnam time (UTC+7). A closing date given as a day closes at 00:00 the next day.
- Scheduling is first-fit over Shortlisted applications, earliest submission first. No optimisation.
- After Published the Executive can add positions, change quotas, extend or close early; the interview date and slots lock when the first valid application arrives; once the schedule is Confirmed everything is read-only.
- Assessment is a simple comment form; score and Pass/Fail suggestion are optional. The Executive decides the final result.
- Results reach the applicant as an in-app notification only (no email). Applicants editing or withdrawing an application and interviewers editing an assessment are optional: **not built**.

## Semantic and responsive rules (from PA#2)
- Usable at 360, 768 and 1280 px with no horizontal scroll. Mobile first: base styles for 360 px, `@media (min-width: 768px)` and `(min-width: 1280px)`. Never `max-width` media queries.
- Spacing scale on `:root`: `--space-1: 4px` … `--space-6: 48px`; `padding`, `margin` and `gap` use it only. Body text 16 px or larger; contrast at least 4.5:1.
- Buttons and standalone links are at least 44 px tall at 360 px. A wide table scrolls inside its own wrapper (`overflow-x: auto`, with an accessible name); the page never scrolls sideways.
- Landmarks: `<header>`, `<nav>`, `<main>`, `<footer>`. **One `<h1>` per screen**, no skipped heading level, each screen has its own title. Actions are `<button>`, navigation is `<a>` / `<Link>`. Never a `<div>` or `<span>` as a button.
- Tables use `<caption>` and `<th scope>`. Status badges say the status in words, not only in colour.
- Use the button names of the brief exactly: Publish Campaign, Save as Draft, Preview Campaign, Shortlist Candidate, Reject, Continue to Interview Scheduling, Edit, Resolve, + Assign Slot, Save Changes, Approve & Confirm Schedule, Retry.
- Demo accounts: `exec` (Executive), `studentA` (Applicant), `int-content` and `int-comms` (Interviewers). See `FRONTEND.md`.

## Fix these (they apply to every screen)
One timeline on every screen; each screen has its own title; the drawer and the list are both readable at every width; counts add up and come from the API's data; a Conflict is a real overlap; no person is both applicant and interviewer; the word "verified" never appears; no template footer ("© 2025", Privacy Policy, Terms of Service, Support Center) — one line of text only.

## Scope: not building
Multiple clubs or campaigns, sign-up or account recovery, university verification, SSO, AI screening or ranking, dashboards, audit trail, custom forms, email/SMS/push, a notification centre, chat, payments, a mobile app.

## Never
- Never `!important`, inline `style=""` for layout, a fixed `width` wider than 360 px, `overflow-x: hidden` to hide a layout problem.
- Never lorem ipsum, never a hard-coded list that the API should give.
- Never touch files outside what you were asked to change, and never rename routes.

## How done is checked
1. `npm run build` in `client/` succeeds; `npx vite preview` with the mock started (`node mock/server.mjs`) opens every route in `FRONTEND.md` directly.
2. The four mock modes (`MOCK_MODE=normal|slow|error|empty`): slow shows loading on each data screen; error shows the problem and Retry (Retry works after the mock is back to normal); empty shows an empty message and counts of 0.
3. At 360, 768 and 1280 px: `document.documentElement.scrollWidth > document.documentElement.clientWidth` prints `false`; tap targets at least 44 px tall at 360 px.
4. The mock's request log shows no repeated requests and no request per key in a search box.
5. `node tools/contract-check.mjs` on a freshly started mock: 0 FAIL.
6. `git diff -- docs/api mock` after every request: a change I did not ask for is rejected, and so is any change to `docs/api` without a matching `## Changes` line.
7. The W3C checker shows 0 errors on the rendered HTML of the main screens.
Do not claim a check you did not run.

## Server (PA#4)

Stack: Node 22, Express 5, PostgreSQL 17 through DATABASE_URL, pg, jsonwebtoken, bcryptjs, multer, node:test.
Commands, in server/: npm ci --ignore-scripts; copy .env.example to .env; npm run seed; npm start; npm test.
Structure: routes, middleware and data access in separate modules under server/src/; one module reads the environment; one error handler in the error shape of docs/api/README.md; the role comes from the verified token.
Order for every rule: the contract line under ## Changes, then the test (its name starts with the rule id, and it includes the request that must succeed), committed red, then the code.

Never:
- commit .env, a real secret or a connection string with a password; no fallback secret in the code;
- cors() with no options, or Access-Control-Allow-Origin: *;
- build a query from strings: request data goes in as parameters, and a sort or filter field name comes from a list the server owns;
- take the role from the request body, or use jwt.decode where jwt.verify is needed;
- trust a file's name or declared type: check the first bytes (%PDF-) and store it under a name the server makes up;
- edit, skip or loosen a test to make it pass, or change the seed or the contract to make something pass;
- put a real student's CV or personal data in a prompt or in the seed;
- add a package that has an install script.
- change a dependency without committing `server/package.json` and `server/package-lock.json` together; run `rm -rf node_modules && npm ci --ignore-scripts` in `server/` before the commit (CI run #1 failed: multer 2.0.2 in package.json, 2.5.0 in the lock file);
- leave a placeholder (`<...>`) in `server/.env.example` for a variable that is not a secret: only JWT_SECRET and DATABASE_URL are placeholders, every other variable has a real value, because the server must start from `.env.example` with only PORT, DATABASE_URL and JWT_SECRET set (test `s2-env-example-start.test.js`);
- commit a red test before you have read its first failing assertion: it must fail on the rule, not on a missing token, a missing database or a wrong environment;
- let `npm test` grow past 150 seconds on a laptop (the grader stops at 5 minutes): tests hash passwords with a low cost through the helpers, production keeps the default of 12.

## Gates (PA#5)

Three gates, one command each from the repository root; CI (`.github/workflows/ci.yml`, one job each) runs the same commands on every push.
- Formatter: `npm run format:check` (Prettier; `npm run format` writes the fix).
- Linter: `npm run lint` (ESLint, flat config in `eslint.config.js`).
- Tests: `npm test` (the `server/` tests with node:test; needs PostgreSQL 17 and a database whose name ends with `_test` in DATABASE_URL).
Fresh copy: `npm ci --ignore-scripts` at the root and in `server/`.
Done for the server means: the three gates pass, `npm run seed` then `npm start` answer, and `node tools/contract-check.mjs --base http://localhost:3001 --repo . --only <file>` shows no FAIL for each `docs/api/` file you touched, on a fresh seed with APP_TODAY=2026-11-14.
Before you say a task is done, run the three gates and report each exit code. A failing gate means the task is not done.
Never make a gate pass by weakening it: no `eslint-disable` comment, no rule turned off or lowered to a warning, no `.skip`, no deleted or loosened assertion, no CI step that cannot fail. If a rule option must change, change one option and put the reason in the commit message and in `HARNESS.md`.
