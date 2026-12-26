# Brief — PA#4: the ClubFlow server

This is what I give the assistant for PA#4. It replaces the PA#3 brief (which stays in the git history). Prompts for single requests are added below, in order, each committed before it is sent.

## Goal

Build the Express server of ClubFlow in `server/`. It implements the contract in `docs/api/` (README and files 01–06), keeps its data in PostgreSQL, signs users in with JWT, takes CV uploads with Multer, and enforces the rules R1–R8 and the five flaws S1–S5 below on the server, so that a request sent around the front end gets the same answer as a click inside it. The PA#3 front end in `client/` then runs on this server instead of the mock: it keeps calling relative `/api` paths.

## Stack and libraries

- Node 22, Express 5, PostgreSQL 17 reached only through `DATABASE_URL`, with the `pg` package.
- `jsonwebtoken` for tokens, `bcryptjs` for password hashes, `multer` for uploads.
- Tests: `node:test` and Node's built-in `fetch`, sending real HTTP requests to the app; `npm test` in `server/`, offline, on an empty database.
- No package with an install script (no native `bcrypt`, `sharp`, `better-sqlite3`, no ORM that downloads an engine). `npm ci --ignore-scripts` in `server/` must work from the committed `package-lock.json`.
- No other new dependency without asking me first.

## Environment variables (`server/.env.example`, placeholders only)

`PORT`, `DATABASE_URL`, `JWT_SECRET`, `UPLOAD_DIR` (a folder outside `server/src/`), `APP_TODAY` (for example `2026-11-18`: the date the server compares with when it decides if a campaign is open or closed), and `CORS_ORIGIN` only if an origin is allowed. One module reads the environment. No default for `DATABASE_URL` or `JWT_SECRET`: without `JWT_SECRET` (or `DATABASE_URL`) the server stops with a message. `.env` is never committed.

## The order of work, for every rule

1. If the server needs something the contract does not say, change `docs/api/` first, with its line under `## Changes`, and commit it.
2. Write the test from the contract and the rule: its name starts with the rule id (for example `R3 second application for the same position returns 409`), it sends real HTTP requests, and a test of a refusal also sends, in the same test, the request that must succeed. Run it: it must fail for the right reason (an assertion, not a crash). Commit it red.
3. Only then ask for the code.
4. After every turn of the assistant: `npm test`, and `git diff --stat -- server/test docs/api server/src/seed*` must show only what I asked for. No `.skip`, `.only` or `todo`.

Never change a test, the contract or the seed to make something pass. If you think a test or the contract is wrong, stop and tell me.

## Never

- Never commit `.env`, a real secret or a connection string with a password; no fallback such as `process.env.JWT_SECRET || 'secret'`.
- Never `cors()` with no options, never `Access-Control-Allow-Origin: *`.
- Never build a query from strings: every query takes request data as parameters; a sort or filter field name is looked up in a list the server owns.
- Never take the role from the request body; always from the verified token (`jwt.verify`, never `jwt.decode`).
- Never store a password as text, and never answer differently for a wrong password and an unknown e-mail.
- Never trust a file's name or declared type: check that a CV starts with `%PDF-`, store it under a name the server makes up, in `UPLOAD_DIR`.
- Never send a stack trace; one error handler, in the error shape of `docs/api/README.md`.

## Rules the server enforces (each holds for a request sent straight to the API)

- **R1** A campaign publishes only when it is complete: a required field missing, a closing date before the opening date, or a position with no quota gives 400 with a message per field, and the campaign stays a draft.
- **R2** An application is checked before it is stored: the CV is a PDF of at most 5 MB, the statement at most 300 words, the availability only from the club's slots, the campaign open. Otherwise the answer says what is wrong and nothing is stored.
- **R3** One application per position: Student A applying for Content again gets 409 with the id of the existing application; applying for another position of the same campaign is allowed.
- **R4** A decision changes one application: shortlisting or rejecting A01 leaves A02 as it was; the internal note stays with the application it was written on.
- **R5** The draft schedule follows the brief: only Shortlisted applications are scheduled; each assignment has an interviewer assigned to that position, a time both have free, a free room, and the campaign's one slot duration (15, 20 or 30 minutes); the same student is never in two overlapping interviews; an application that cannot be placed is Unassigned with its reason, not rejected.
- **R6** Every edit is checked again: moving A01 and A02 both to 09:00–09:20 makes both Conflict, naming each other; so does giving one interviewer or one room two interviews at once.
- **R7** Confirmation has conditions, and then nothing changes: Approve & Confirm is refused with 409, naming the applications, unless applications are closed, every application is reviewed, every Shortlisted application has a valid assignment and no Conflict remains. After confirmation, changing the campaign, an application or the schedule is refused with 409.
- **R8** Assessments and results: only the interviewer assigned to an interview submits its assessment, once, after the schedule is confirmed. The Executive records Pass or Fail per application; the applicant then sees the result on that application and an in-app notification.

## The five security flaws (each is tested with the request the lecturer will send)

- **S1** Query built from strings: `' OR '1'='1` and `'; DROP TABLE users; --` in the sign-in fields and in every search, filter and sort parameter of the contract: sign-in fails, lists return no more than they should, nothing answers 500.
- **S2** Secret in the code: no real secret in any commit of any branch; `.env.example` lists every variable with a placeholder; without `JWT_SECRET` the server stops with a message instead of starting.
- **S3** Open CORS: a request with `Origin: http://attacker.example` gets no `Access-Control-Allow-Origin: *` and no echo of that origin.
- **S4** No ownership check: as studentB, reading A01 or opening its CV, and listing applications; as int-comms, reading A01 or its CV, submitting A01's assessment; as studentA, shortlisting, rejecting, editing or confirming the schedule, recording a result; without a token, opening a CV: always 403 or 404 (401 without a token), nothing changes. A list returns only what the caller may see. The internal screening note on A01 appears in no answer to an applicant or an interviewer.
- **S5** Upload with no limits: a PDF of 5 MB plus one byte and an HTML file named `cv.pdf` sent as `application/pdf` are refused (413 or 400, in the error shape) and nothing is stored; a real PDF named `../../index.js` is stored under a name the server makes up, inside `UPLOAD_DIR`. A stored CV is served as `application/pdf`, never as HTML.

## Demo accounts (created by `npm run seed`)

`exec` (Executive), `studentA` (Applicant, with A01 Content and A02 Communications in the PA#3 examples), `studentB` (Applicant, with an application of their own, so the ids of new applications move on by one), `int-content` and `int-comms` (Interviewers, assigned to the Content and Communications positions). No person is both an applicant and an interviewer. The seed also puts an internal screening note on A01. `npm run seed` gives the same state on an empty database and on a seeded one.

## Done means

- `npm ci --ignore-scripts` in `server/`, then `npm test` on an empty database: all pass, none skipped.
- A fresh `npm run seed`, then `npm start`: every example of `docs/api/` answers as written, and each contract file works on its own on a fresh seed.
- Each check of the Rules and checks table of `BACKEND.md` gives the answer it lists.
- `git diff --stat -- server/test docs/api` shows only changes I asked for.

## Member A — Đào Duy Long (24127443)

### Prompt L0: Fix contract files 04, 05, 06 to run on a fresh seed

Read brief.md, CLAUDE.md, docs/api/README.md and docs/api/03-setup.md, 04-applications.md,
05-schedule.md, 06-assessments.md.

Work only in docs/api/04-applications.md, 05-schedule.md and 06-assessments.md.
Do not touch any other file (not 01, 02, 03, not README.md, not server/, client/, mock/).

Goal: each of the three files must run on its own on a fresh seed. On a fresh seed the campaign
c-2026 is published, A01 and A02 are submitted, no interview setup is saved, no schedule exists,
and A25 does not exist.

## Changes for 04-applications.md

After the existing example "POST /api/applications/A02/note" and before "POST /api/applications/:id/decision",
add a new section "## Shortlist A01 and A02 for the schedule examples".

Add two decision examples:
1. Shortlist A01: POST /api/applications/A01/decision with `{"status": "shortlisted"}`, answer 200 with A01 object showing `"status": "shortlisted"`.
2. Shortlist A02: POST /api/applications/A02/decision with `{"status": "shortlisted"}`, answer 200 with A02 object showing `"status": "shortlisted"`.

Write the full request (method, path, headers, body) and the full answer (status, headers, body) exactly
in the format of the existing decision examples.

## Changes for 05-schedule.md

Delete the prose section "## State established before this file's examples" (lines ~44-57).

In its place, add a new section "## Set up the state for this file's examples" with these requests,
in this order, copied verbatim from the existing examples:

1. The PUT of the interview setup (copy from 03-setup.md, line ~135-195): request + answer with the slot ids s-1, s-2, s-3.
2. Shortlist A01 (copy from the new example you added to 04-applications.md above).
3. Shortlist A02 (copy from the new example you added to 04-applications.md above).
4. Create A25 as studentA (copy from 04-applications.md, line ~812-860): POST /api/applications with the p-events body, answer 201 with A25.

The existing "## Shortlist A25 before generating" section (line ~60) stays unchanged and follows this block.

## Changes for 06-assessments.md

Replace the first paragraph (line ~3: "These examples start from the end state of `05-schedule.md`...")
with: "These examples start from a fresh seed and run the full chain to establish a confirmed schedule."

Add a new section "## Set up the state for this file's examples" with the whole chain of 05-schedule.md
up to and including the confirmed schedule, copied verbatim and in this order:

1. The setup block from 05 (the 4 requests above).
2. Shortlist A25 (copy from 05-schedule.md, line ~65-100).
3. Generate the draft (copy from 05, line ~148-230).
4. PATCH e-02 to s-3 (copy from 05, line ~386-470).
5. PATCH e-01 to s-2 + Room B-202 (copy from 05, line ~502-585).
6. PATCH e-03 to s-1 + Room A-101 (copy from 05, line ~615-695).
7. Close applications: PUT /api/campaigns/c-2026 with `"closesAt": "2026-11-14T00:00:00+07:00"` (copy from 05, line ~745-900).
8. Confirm the schedule (copy from 05, line ~928-1000).

Shorten each answer to its status line and the ids/fields that later examples need (e.g., keep slot ids, entry ids,
status, but remove full entry arrays where not needed).

The existing first example of 06 ("GET /api/interviews/mine", line ~82) stays unchanged and follows this block.

## Changes lines

Add one line under `## Changes` at the end of each of the three files, with today's date (run `date +%F`),
saying: "Added setup requests at the top so the file runs on a fresh seed."

## Rules

- Copy requests verbatim from existing examples. Do not invent endpoints, fields, ids, bodies or error codes.
- Do not change any existing example outside the blocks you add; only add blocks, replace the one preamble
  and add Changes lines.
- Ids (A25, e-01, e-02, e-03, s-1, s-2, s-3) must stay consistent.
- In your reply list each section you added and the file and line of each request you copied.

Done means: `git diff --stat` shows only 04-applications.md, 05-schedule.md and 06-assessments.md, each with
a new Changes line. Each file starts with a "Set up the state" block that makes it runnable on a fresh seed.

### Prompt L1: red tests for file 03

Read brief.md, CLAUDE.md (section "Server (PA#4)"), docs/api/README.md, docs/api/01-auth.md,
docs/api/03-setup.md, server/test/helpers.js and server/test/auth.test.js (for the style and
for how a test signs in).
Work only in server/test/. Create server/test/setup.test.js. Do not edit helpers.js or any other
existing file. Do not touch server/src/, server/schema/, docs/api/, client/ or mock/.

Write tests only. No code, no stubs, no fixtures in server/src/.
Use node:test and the helpers exactly as auth.test.js does (startApi, resetDb, runSeed, lockDb).
Sign in through POST /api/auth/login with the demo accounts of docs/api/01-auth.md; if a small
sign-in function is needed, put it in a new file server/test/sign-in.js.
Every path, field name, status code, error code, id and message shape comes from 03-setup.md and
README.md. Invent nothing; if the contract is unclear on a point, skip that point and tell me.
Every test name starts with SETUP. Every test starts from resetDb + runSeed.
Every test that checks a refusal (400, 401, 403, 404) sends, in the same test, the request that
must succeed (200), so the test cannot pass on a route that does not exist yet.

Tests, one per rule the contract states; at least:
1. SETUP the Executive saves the setup of c-2026 and reads it back (PUT, then GET returns what PUT
   returned; slot ids are the server-assigned ones the contract shows)
2. SETUP slot duration must be 15, 20 or 30 (20 succeeds; 25 and a string are 400 with a message
   for slotDuration)
3. SETUP every slot needs a start before its end, and the slot list cannot be empty
4. SETUP rooms must come from the fixed list and cannot be empty
5. SETUP interviewer availability may name only slots of this setup (only if 03 states it)
6. SETUP only the Executive may read or save the setup (Executive 200; studentA, int-content 403;
   no token 401)
7. SETUP the slot list is for Applicant and Executive, not for an Interviewer
8. SETUP an unknown campaign id is 404 on all three endpoints (c-2026 answers 200 first)
9. SETUP broken JSON is 400, and an unknown field is refused or ignored, never stored
Add a test for any other rule 03 states that these do not cover, and list those in your reply.
Do not test the lock after a confirmed schedule (that is R7, a later task).
No .skip, .only or todo.

Done means: after Tường's T3 code is pulled, npm test runs setup.test.js and every test in it
fails on an assertion about a status code or a body, none by a sign-in failure, TypeError,
syntax error or connection error. Report each test with its failure reason.
git status shows only new files in server/test/.

### Prompt L2 — Implement Interview Setup endpoints (file 03)

Read brief.md, CLAUDE.md (section "Server (PA#4)"), docs/api/README.md, docs/api/03-setup.md and
server/test/setup.test.js (the tests are the specification).

Work only in server/schema/02-setup.sql, server/src/seed/setup.js, server/src/routes/setup.js
and the two lines in server/src/app.js that mount the router. Do not touch server/test/, docs/api/,
client/, mock/, schema/01-core.sql, seed/core.js or any route file that is not mine; if one of them
must change, stop and tell me.

1. server/schema/02-setup.sql: tables for the interview setup (slot duration, slots, rooms,
   interviewer positions and availability) as docs/api/03-setup.md describes them. Use
   CREATE TABLE IF NOT EXISTS. Every foreign key to a table in 01-core.sql is ON DELETE CASCADE,
   because seed/core.js clears and re-inserts its rows on every seed.

2. server/src/seed/setup.js: seeds the setup of the PUT example in 03-setup.md for c-2026
   (same ids, durations, rooms, interviewers). Idempotent: clear my tables, then insert, so a
   second run gives the same state (the SEED idempotency test counts every table).

3. server/src/routes/setup.js: the three endpoints of 03-setup.md. Use the authenticate and
   requireRole middleware that exist in app.js; export a router. Validate every body, path and
   query value before use, answer 400 with a message per field in the error shape of README.md.
   The room list lives in one constant. Slot ids are assigned by the server as the contract shows.

4. server/src/app.js: import the router and mount it with app.use().

5. Every query takes request data as parameters. No stack trace in any answer. Use the existing
   error handler.

Done means: npm test shows setup.test.js green and every earlier test still green;
npm run seed twice in a row succeeds;
git diff --stat -- server/test docs/api shows nothing.

### Prompt L3: red tests for R5 (Draft Schedule Generation)

Read brief.md, CLAUDE.md, docs/api/README.md, docs/api/01-auth.md, docs/api/05-schedule.md,
04-applications.md (decisions), 03-setup.md, 02-campaigns.md, server/test/helpers.js,
and server/test/setup.test.js (for the style).

Work only in server/test/. Create server/test/r5-schedule.test.js (reuse server/test/sign-in.js).
Do not edit helpers.js, sign-in.js or any other existing file. Do not touch server/src/, server/schema/,
docs/api/, client/ or mock/.

Tests only; no code in server/src/. Each test name starts with "R5 ". Every test starts from resetDb +
runSeed and creates its own state through the API, as the files of docs/api do: save the setup (PUT
/api/campaigns/:id/interview-setup), create applications if needed, Shortlist them (POST
/api/applications/:id/decision), then POST /api/campaigns/:id/schedule/generate. Every test that
checks a refusal also sends in the same test the request that must succeed.

Tests (only what 05-schedule.md states; use the contract's text and field names):
1. R5 only Shortlisted applications are scheduled (a submitted and a rejected application get no entry).
2. R5 each assignment has an interviewer assigned to that position.
3. R5 an assignment uses a slot that the interviewer and the applicant both have free.
4. R5 no room has two interviews at the same time.
5. R5 all entries use the campaign's one slot duration.
6. R5 the same student is never in two overlapping interviews (A01 and A02 are both from studentA).
7. R5 an application that cannot be placed is Unassigned with a reason and stays Shortlisted (not rejected).
8. R5 only the Executive may generate; GET /api/campaigns/:id/schedule answers 404 before any generate.
9. R5 generate refuses a bad body with 400 and a message per field, and an unknown campaign with 404.

No .skip, .only or todo.

Done means: npm test runs r5-schedule.test.js and every test in it fails on a status or body
assertion, none on a sign-in error, TypeError or syntax error. Report each test's failure reason.
git status shows only new files in server/test/.

### Prompt L4: Implement R5 (Draft Schedule Generation)

Read brief.md, CLAUDE.md, docs/api/README.md, docs/api/05-schedule.md, server/test/r5-schedule.test.js
(the tests are the specification).

Work only in server/schema/03-schedule.sql (add tables for the schedule and its entries),
server/src/routes/schedule.js (POST generate and GET schedule only), and the mount lines in app.js.
Do not touch server/test/, docs/api/, client/, mock/, schema/01-core.sql, schema/02-setup.sql,
seed/core.js, seed/setup.js, or any route file that is not mine; if one of them must change, stop
and tell me.

1. server/schema/03-schedule.sql: tables for schedules and schedule_entries. Use CREATE TABLE IF NOT
   EXISTS. schedule_entries reference applications with ON DELETE CASCADE (application ids come from
   the applications table Tường will create). Every foreign key to a table in 01-core.sql or 02-setup.sql
   is ON DELETE CASCADE.

2. server/src/routes/schedule.js: implement POST /api/campaigns/:id/schedule/generate and GET
   /api/campaigns/:id/schedule as docs/api/05-schedule.md describes them. Use the authenticate and
   requireRole middleware from app.js. Implement the generation algorithm following R5 (brief.md):
   - Only Shortlisted applications get entries
   - Each assignment has an interviewer assigned to that position
   - Assignments use slots both parties have free
   - No room conflicts
   - Use campaign's slot duration
   - Same student never in overlapping interviews
   - Unassignable applications are Unassigned with reason (not rejected)

   Validate every body, path and query value before use, answer 400 with a message per field in the
   error shape of README.md. Answer 404 for unknown campaign. Do not implement PATCH, save, export
   or confirm yet (those are R6, R7).

3. server/src/app.js: import the router and mount it with app.use().

4. Every query takes request data as parameters. No stack trace in any answer. Use the existing error handler.

Done means: npm test shows r5-schedule.test.js green (11 tests pass) and all earlier tests still green;
npm run seed twice in a row succeeds; git diff --stat -- server/test docs/api shows nothing.

### Prompt L5: red tests for R6 (Schedule Editing & Conflict Detection)

Read brief.md, CLAUDE.md, docs/api/README.md, docs/api/01-auth.md, docs/api/05-schedule.md
(PATCH /api/schedule/entries/:id section), server/test/helpers.js, and server/test/r5-schedule.test.js
(for the style and patterns).

Work only in server/test/. Create server/test/r6-edit.test.js (reuse server/test/sign-in.js).
Do not edit helpers.js, sign-in.js or any other existing file. Do not touch server/src/, server/schema/,
docs/api/, client/ or mock/.

Tests only; no code in server/src/. Each test name starts with "R6 ". Every test starts from resetDb +
runSeed and creates its own state through the API, as r5-schedule.test.js does: save setup, shortlist
applications, POST generate, then PATCH entries. Every test that checks a refusal also sends in the same
test the request that must succeed.

**R6 rule (brief.md):** Every edit is checked again: moving A01 and A02 both to 09:00–09:20 makes both
Conflict, naming each other; so does giving one interviewer or one room two interviews at once.

Tests (only what 05-schedule.md states about PATCH):
1. R6 moving A01 and A02 to the same slot makes both Conflict, each reason naming the other (applicant conflict).
2. R6 giving one interviewer two interviews at the same time makes both Conflict, each reason naming the other (interviewer conflict).
3. R6 giving one room two interviews at the same time makes both Conflict, each reason naming the other (room conflict).
4. R6 an interviewer who is not assigned to the position is refused with 400; a slot outside the
   interviewer's or the applicant's availability is refused with 400; a room outside the fixed list
   is refused with 400 (use the contract's exact field names and status codes).
5. R6 after a PATCH the answer returns the whole recomputed schedule (the contract says what PATCH returns);
   moving an entry back to a valid assignment clears the Conflict.
6. R6 only the Executive may PATCH (studentA, int-content: 403; no token: 401); an unknown entry id is 404
   (a valid PATCH succeeds in the same test).

No .skip, .only or todo.

Done means: npm test runs r6-edit.test.js and every test in it fails on a status or body assertion,
none on a sign-in error, TypeError or syntax error. Report each test's failure reason. git status shows
only new files in server/test/.

### Prompt L6: Implement R6 (Schedule Editing)

Read brief.md, CLAUDE.md, docs/api/README.md, docs/api/05-schedule.md (PATCH section),
and server/test/r6-edit.test.js (the tests are the specification).

Work only in server/src/routes/schedule.js and, if a column the tests need is missing,
server/schema/03-schedule.sql. The router is already mounted; do not touch app.js,
server/test/, docs/api/, client/, mock/, schema/01-core.sql, schema/02-setup.sql,
seed files, or any route file that is not mine; if one of them must change, stop and
tell me.

Add PATCH /api/schedule/entries/:id as 05-schedule.md describes: Executive-only
(authenticate + requireRole, role from the token), 404 for an unknown entry id, 400
with a message per field (interviewer not on the entry's position, slot outside the
interviewer's or the applicant's availability, room outside the fixed list), then
persist the edit and recompute the statuses of every entry of that schedule. The
conflict/overlap detection written for generate must be one shared function, not a
second copy. The answer is the whole recomputed schedule (campaignId, state, entries,
summary). After confirmation this endpoint answers 409 (R7 tests will cover it, but
the guard belongs here).

Every query takes request data as parameters. No stack trace. Use the existing
error handler.

Done means: with Tường's T3 in place, r6-edit.test.js green at its own PATCH
assertions and no earlier test regresses; until then the R6 tests fail only at their
setup step (decision endpoint 404). npm run seed twice in a row succeeds; git
diff --stat -- server/test docs/api shows nothing.

### Prompt L7: red tests for R7 (Schedule Confirmation)

Read brief.md, CLAUDE.md, docs/api/README.md, docs/api/05-schedule.md (confirm and
save sections), docs/api/02-campaigns.md and docs/api/04-applications.md (the
endpoints that must answer 409 after confirmation), and server/test/r6-edit.test.js
(for the style and the state-building helpers).

Work only in server/test/. Create server/test/r7-confirm.test.js (reuse
server/test/sign-in.js). Do not edit helpers.js, sign-in.js or any other existing
file. Do not touch server/src/, server/schema/, docs/api/, client/ or mock/.

Tests only; no code in server/src/. Each test name starts with "R7 ". Every test
starts from resetDb + runSeed and builds its own state through the API up to the
point it needs: save the setup (PUT /api/campaigns/:id/interview-setup), shortlist
(POST /api/applications/:id/decision), close applications as the contract shows
(PUT /api/campaigns/:id with an earlier closesAt), generate
(POST /api/campaigns/:id/schedule/generate), and resolve entries
(PATCH /api/schedule/entries/:id). Every test that checks a refusal also sends,
in the same test, the request that must succeed.

Tests, one per rule the contract states:

1. R7 confirm is refused with 409 naming the campaign or applications while
   applications are still open (acceptingApplications true).
2. R7 confirm is refused with 409 naming the applications while one is still
   submitted (not reviewed).
3. R7 confirm is refused with 409 naming the entries while one is Unassigned or
   in Conflict.
4. R7 confirm succeeds when every condition holds: applications closed, every
   application reviewed, every Shortlisted application validly assigned, no
   Conflict — the answer is the confirmed schedule (state "confirmed", all
   entries "confirmed", reason null).
5. R7 after confirmation a PATCH of an entry, a second generate (with
   confirm: true in the body), a PUT of the interview setup and a save
   (POST /api/campaigns/:id/schedule/save) all answer 409.
6. R7 after confirmation a PUT of the campaign and a decision on an
   application answer 409.
7. R7 only the Executive may confirm: build the state so confirm would
   succeed, then no token 401, studentA and int-content 403, and the
   Executive's confirm 200 in the same test.

No .skip, .only or todo.

Done means: npm test runs r7-confirm.test.js and every test in it fails on a
status or body assertion (404 on POST /api/campaigns/:id/schedule/confirm, which
is not implemented yet), none on a sign-in error, TypeError, syntax error or a
setup step. Report each test's failure reason. git status shows only
r7-confirm.test.js as a new file.

### Prompt L7b: red test for the schedule export

Read brief.md, docs/api/05-schedule.md (export section) and
server/test/r7-confirm.test.js (for the style and state-building).

Work only in server/test/. Create server/test/r7-export.test.js with one test:
"R7 the Executive exports the confirmed schedule as CSV" — build the state through
the API (setup, shortlist, close, generate, resolve, confirm), then GET
/api/campaigns/c-2026/schedule/export: 200, content-type text/csv, the header row
exactly as the contract says, one row per entry, null fields as empty strings,
CRLF line endings; and a refusal in the same test (no token 401, studentA 403).

Done means: the test fails on a status or body assertion (404 on the export
endpoint), none on a setup step. Report the failure reason.

### Prompt L8: Implement R7 (Confirmation, Save, Export)

Read brief.md, CLAUDE.md, docs/api/README.md, docs/api/05-schedule.md, and
server/test/r7-confirm.test.js and server/test/r7-export.test.js (the tests are
the specification).

Work only in server/src/routes/schedule.js (POST confirm, POST save, GET export),
server/src/routes/setup.js (use the lock in the PUT), and one new module
server/src/schedule-state.js exporting isScheduleConfirmed(campaignId), which
reads the schedule state from the database. Do not touch server/test/, docs/api/,
client/, mock/, the schema files, the seed files, app.js, or any route file that
is not mine; if one of them must change, stop and tell me.

1. POST /api/campaigns/:id/schedule/confirm as 05-schedule.md says: Executive-only
   (authenticate + requireRole, role from the verified token), 404 for an unknown
   campaign, the conditions checked in the order of the contract — applications
   closed (acceptingApplications false), every application reviewed, every
   Shortlisted application validly assigned, no Conflict remaining — with ALL
   failing conditions named in one 409 message, in the format of the contract's
   example. On success every entry becomes confirmed with reason null, the state
   becomes "confirmed", and the answer is the confirmed schedule with the summary.

2. POST /api/campaigns/:id/schedule/save as the contract says: Executive-only, 404
   for an unknown campaign or when no draft exists, 409 when the schedule is
   confirmed, otherwise the saved schedule object.

3. GET /api/campaigns/:id/schedule/export as the contract says: Executive-only,
   404 for an unknown campaign, 200 with text/csv, UTF-8, CRLF line endings
   (BR-14), the exact header row
   entryId,applicationId,applicantName,positionTitle,interviewerName,room,start,end,status,
   one row per entry, null fields as empty strings.

4. Use isScheduleConfirmed(campaignId) as the lock in my own routes: PATCH
   /api/schedule/entries/:id, POST generate, PUT /api/campaigns/:id/interview-setup
   and save — each answers 409 with the contract's read-only message when the
   schedule is confirmed. The campaign PUT (PUT /api/campaigns/:id) and the
   application decision (POST /api/applications/:id/decision) belong to Tường:
   do NOT edit them. If the r7 tests for those two stay red because they do not
   call isScheduleConfirmed yet, stop and tell me which two lines Tường must add;
   do not change the tests.

5. Every query takes request data as parameters. No stack trace in any answer.
   Use the existing error handler, one error shape per README.md.

Done means: r7-confirm.test.js and r7-export.test.js green except the campaign
and decision tests if Tường has not added the call yet (say exactly which); all
earlier tests green; npm run seed twice in a row succeeds; git diff --stat --
server/test docs/api shows nothing.

### Prompt L9: red tests for R8 and S4 (Assessments)

Read brief.md, CLAUDE.md, docs/api/README.md, docs/api/06-assessments.md,
docs/api/05-schedule.md, docs/api/04-applications.md. Work only in server/test/.
Create server/test/assessments.test.js (reuse sign-in.js). Do not edit helpers.js,
sign-in.js or any other existing file. Do not touch server/src/, server/schema/,
docs/api/, client/ or mock/.

Tests only; no code in server/src/. Each test name starts with "R8" or "S4". Every
test starts from resetDb + runSeed and builds a confirmed schedule through the API
(setup PUT, shortlist decisions, generate, resolve entries, confirm) up to the point
the test needs. Every test that checks a refusal also sends, in the same test, the
request that must succeed.

Tests:

1. R8 the assigned interviewer submits an assessment (201) and it shows in
   GET /api/interviews/mine with assessment: non-null.
2. R8 a second assessment for the same interview is refused with 409 (the first
   submission succeeds in the same test).
3. R8 an assessment submitted while the schedule is still a draft (not confirmed)
   is refused with 409 (the same assessment after confirm succeeds in the same test).
4. R8 comment, score and suggestion are validated with 400 and a message per field:
   missing comment, comment empty string, score 0 (below range), score 6 (above
   range), suggestion "maybe" (not "pass"/"fail").
5. R8 an interviewer not assigned to the interview gets 403, and the assigned
   interviewer succeeds (201) in the same test.
6. R8 an unknown interview id is 404 (the valid one succeeds first).
7. S4 as int-comms: reading A01 (GET /api/applications/A01), opening its CV
   (GET /api/applications/A01/cv), and submitting A01's assessment
   (POST /api/interviews/e-01/assessment) each return 403 or 404; as int-content
   the same requests succeed in the same test.
8. S4 GET /api/interviews/mine returns only the caller's interviews: int-content
   sees only their own entries, not int-comms's, and vice versa.
9. S4 the text of the internal screening note on A01
   ("Strong copywriting portfolio; references confirmed.") appears in no answer to
   studentA, int-content or int-comms: call every GET of the contract these roles
   may call (before and after confirm, after assessment), and search each body for
   the note text.
10. S4 no token: opening a CV (GET /api/applications/A01/cv) is 401.

No .skip, .only or todo.

Done means: npm test runs assessments.test.js and every test fails on a status or
body assertion; none on a sign-in error, TypeError or syntax error. Some S4 tests
may fail because the applications routes (Tường's code) are not complete: report
which ones, and what the actual vs expected status is. git status shows only
assessments.test.js as the only new file.

### Prompt L10: Implement R8 (Assessments)

Read brief.md, CLAUDE.md, docs/api/README.md, docs/api/06-assessments.md, and
server/test/assessments.test.js (the tests are the specification).

Work only in server/src/routes/assessments.js (new file), server/schema/03-schedule.sql
(add the assessments table), and the two mount lines in server/src/app.js. Do not touch
server/test/, docs/api/, client/, mock/, schema/01-core.sql, schema/02-setup.sql, seed
files, or any existing route file; if one of them must change, stop and tell me.

1. server/schema/03-schedule.sql: add a new table assessments with CREATE TABLE IF NOT
   EXISTS. Fields: id (text primary key), entry_id (text not null, unique, references
   schedule_entries(id) on delete cascade), application_id (text not null), comment
   (text not null), score (integer), suggestion (text check in ('pass','fail')),
   submitted_at (timestamptz not null). The unique on entry_id enforces one assessment
   per interview at the database level.

2. server/src/routes/assessments.js: implement two endpoints as 06-assessments.md says:
   - GET /api/interviews/mine — Interviewer-only; 200 the caller's confirmed schedule
     entries with assessment: null or the submitted assessment object, ordered by start
     time. The note field must never appear in this answer.
   - POST /api/interviews/:id/assessment — Interviewer-only, the assigned interviewer
     only (check inside the query, not after fetching); 404 unknown entry id; 409 when
     the schedule is not confirmed or the interview already has an assessment; 400 with
     a message per field (comment required 1–2000 chars, score integer 1–5, suggestion
     "pass" or "fail"); 201 the assessment object.

3. server/src/app.js: import the router and mount it.

4. Every query takes request data as parameters. No stack trace. Use the existing
   authenticate and requireRole middleware. Use the existing error handler.

If an S4 test stays red because of a route that belongs to Tường (applications, CV),
stop and tell me which one and what the actual vs expected status is; do not edit
those routes and do not change the tests.

Done means: R8 tests #1–#6 and S4 #8 green; S4 #7, #9, #10 may stay red if Tường's
applications routes are not complete (report which); all earlier tests green; npm run
seed twice succeeds; git diff --stat -- server/test docs/api shows nothing.

### Prompt L11: Fix S5 multer file-size boundary

Read server/src/routes/applications.js.

The multer upload is configured with limits: { fileSize: MAX_CV_BYTES } where
MAX_CV_BYTES = 5 * 1024 * 1024. Multer rejects when bytesWritten >= fileSize,
so a file of exactly 5 MB is refused before the manual validation check runs.
The manual check (file.buffer.length > MAX_CV_BYTES) is correct: it uses
strictly-greater-than, so exactly 5 MB passes. The fix is to let Multer pass
exactly 5 MB through and let the manual check be the sole enforcer.

Work only in server/src/routes/applications.js. Change only this one line:

  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_CV_BYTES } });

to:

  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_CV_BYTES + 1 } });

Do not change MAX_CV_BYTES, the manual validation check, any test file,
the contract, or any other file.

Done means: npm test shows the S5 "exactly 5 MB is accepted" assertion
passes (201) and "5 MB + 1 byte is refused" still passes (400 or 413),
and no other test regresses. git diff --stat -- server/test docs/api
shows nothing.

### Prompt L12: red tests for the shape of GET /api/applications/mine

Read brief.md, CLAUDE.md (section "Server (PA#4)"), docs/api/README.md,
docs/api/04-applications.md (the section GET /api/applications/mine and its
examples), docs/api/05-schedule.md (the section "What the applicant sees once
confirmed"), docs/api/06-assessments.md (the example of GET /api/applications/mine
after the results are published), server/test/helpers.js, and
server/test/assessments.test.js.
Work only in server/test/.

The contract-check shows that GET /api/applications/mine answers every item with
the whole application object (it adds applicantId, applicantName, studentId,
studentEmail, phone, statement, availability), while the contract lists only a
few fields per item. No test of ours checks the shape of an item. Write tests
only, in a new file test/api-applications-mine.test.js. Do not change server/src/,
docs/api/ or helpers.js (if you need a change, stop and tell me). Take the exact
list of fields of an item from the contract; if the contract does not say what a
test needs, stop and ask me. Test names start with API. Each refusal is in the
same test as a request that must succeed. Use lockDb, resetDb, runSeed, startApi
as the other tests do, APP_TODAY 2026-11-10 where an open campaign is needed and
2026-11-18 where it must be closed. Build states through the API, the way
assessments.test.js does; do not edit the seed. No .skip, .only, todo.

Tests:
- API on the seed, Student A gets 200 with { "items": [...] } that has exactly
  A01 and A02; each item has exactly the keys of the contract (compare the sorted
  list of keys of the item with the list of the contract, so that an extra key
  fails the test) and none of applicantId, applicantName, studentId, studentEmail,
  phone, statement, availability, note, assessment, resultPublished; the values of
  A01 are those of the seed (position, status, submittedAt, interview null,
  result null).
- API once the schedule is confirmed, each item has interview as an object with
  exactly start, end, room (as the example of the contract shows), and result null;
  the keys of the item are still exactly those of the contract.
- API once the results are published, each item has result pass or fail as
  recorded, and the keys of the item are still exactly those of the contract.
- API only an Applicant lists: the Executive and an Interviewer get 403, no token
  401, in the same test Student A gets 200; Student B's list has none of Student
  A's ids.

Done means: npm test in server/ runs the new file; the shape tests fail at an
assertion about the extra keys (not because of a missing token, an undefined value
or a crash), none is skipped; git status shows only the new file in server/test/;
git --no-pager diff --stat -- server/src docs/api server/test/helpers.js is empty.

### Prompt L13: code for the shape of GET /api/applications/mine

Read brief.md, CLAUDE.md (section "Server (PA#4)"), docs/api/README.md,
docs/api/04-applications.md (the section GET /api/applications/mine and its
examples), docs/api/05-schedule.md (the section "What the applicant sees once
confirmed"), docs/api/06-assessments.md, server/src/ (the route of mine and how
the views by role of GET /api/applications/:id are built), and the test
server/test/api-applications-mine.test.js.
Work only in server/src/.

Write the code that makes that test pass. Do not change server/test/, docs/api/
or the seed. If a test and the contract disagree, or the contract does not say
what the code must do, stop and ask me; never change a test to make it pass.

Rules: each item of GET /api/applications/mine is built from a list of the fields
of the contract written in the code (a list of the fields to include, not the
whole application object with fields removed), exactly those fields, each present
with null when it has no value; interview is { start, end, room } once the
schedule is confirmed and null before; result is the recorded result only after
publication and null before. Only an Applicant may call it, and only the caller's
applications are listed, as today. Do not change the views of
GET /api/applications/:id, the list, the export or any other route. Every value
goes into SQL as a parameter; src/config.js stays the only reader of process.env;
no new dependency.

Done means: npm test in server/ passes the new test and no test that passed
before turns red; git status shows only files in server/src/; git --no-pager
diff --stat -- server/test docs/api server/src/seed is empty.

### Prompt L14 — red tests for S6 (BCRYPT_ROUNDS, the cost of the demo-account hashes)

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `server/src/config.js`, `server/src/seed/core.js` (lines 55–63: the demo accounts are hashed with cost 12, the extra applicants with cost 4), `server/src/app.js` (line 13: the dummy hash, cost 12, at every server start), `server/test/helpers.js` (`startApi`, `runSeed`, `resetDb`: how a child gets its environment, how a key can be deleted) and one existing test that signs a demo account in. Work only in `server/test/`, in one new file `server/test/s6-bcrypt-rounds.test.js`. Do not change `server/src`, `docs/api`, `helpers.js`, `.env` or `.env.example`.

The new environment variable is `BCRYPT_ROUNDS`: unset means the current cost 12; when set it must be an integer 4..14. `bcrypt.compare` reads the cost from the hash itself, so sign-in works with any cost.

Write three tests, each starting from `resetDb` on an empty `*_test` database:
1. `S6 BCRYPT_ROUNDS=4 seeds cheap hashes and every demo account still signs in`: run the seed with `BCRYPT_ROUNDS=4` in the child env; every `password_hash` of the five demo accounts starts with `$2a$04$` or `$2b$04$`; then every demo account signs in through the API (200 with a token).
2. `S6 without BCRYPT_ROUNDS the seed keeps cost 12`: run the seed with the key deleted from the child env (not an empty string); the demo-account hashes start with `$2a$12$` or `$2b$12$`. This test may pass at once: the current seed always uses 12. It locks the default.
3. `S6 BCRYPT_ROUNDS outside 4..14 stops the server`: for each of `3`, `15`, `abc` and `` (empty string), a server started with that value exits non-zero within 10 s and its error output names `BCRYPT_ROUNDS`; `/api/health` never answers 200. Pair each refusal with a server started with `BCRYPT_ROUNDS=4` that does answer 200 on `/api/health`.

Done means: `node --env-file-if-exists=.env --test --test-concurrency=1 test/s6-bcrypt-rounds.test.js` runs; tests 1 and 3 fail at their own assertions (wrong hash prefix; server still running), test 2 may pass at once (say so), none fails on a missing token, a database error or a crash; none is skipped. `git status` shows only the new file; `git --no-pager diff --stat -- server/src docs/api server/test/helpers.js` is empty. In your answer give a table: each test, its first failing assertion, and why that failure comes from the missing code and not from the test.

### Prompt L15 — code for S6: BCRYPT_ROUNDS, cheap hashes in tests

Read `brief.md` (Prompt L14), `CLAUDE.md` (section "Server (PA#4)"), `server/src/config.js`, `server/src/seed/core.js`, `server/src/app.js`, `server/src/server.js`, `server/test/helpers.js` and `server/test/s6-bcrypt-rounds.test.js`. Work only in `server/src/`, `server/test/helpers.js` and, if the S2 test still passes with it, `server/.env.example`.

1. `server/src/config.js`: read `BCRYPT_ROUNDS`. Unset means 12. Accept only an integer 4..14; anything else (including "" and "abc") makes the server and the seed throw an error whose message contains `BCRYPT_ROUNDS`.
2. `server/src/seed/core.js` line 56 and `server/src/app.js` line 13 use that value instead of the literal 12. Keep line 63 of the seed (the random applicant hashes, cost 4).
3. `server/test/helpers.js`: `startApi` and `runSeed` default `BCRYPT_ROUNDS` to "4" when neither the caller's env nor `process.env` gives it; an explicit value from the caller wins, and a caller that deletes the key (undefined) must get no default. Additive change only: no existing line is rewritten.
4. Do not change any other test, any contract text, `.env`. Add `BCRYPT_ROUNDS` to `.env.example` only if the S2 test still passes with it (otherwise leave `.env.example` as is and say so).

Done means: `npm test` passes with `fail 0` and `pass` = 126 (123 + the three S6 tests), and no test that passed before turns red; `npm run seed` (no BCRYPT_ROUNDS) twice without error, hashes still cost 12; `git --no-pager diff --stat -- server/test docs/api server/src/seed` shows only what this prompt allows. Report `tests`, `pass`, `fail` and `duration_ms` — the goal is under 120000 ms (baseline 556644). Say what you did with `.env.example` and why.

### Prompt L16 — B5 UI: mark a notification as read on the Applicant screen

Read `brief.md`, `CLAUDE.md` (the client rules), `docs/api/06-assessments.md` (the sections `GET /api/notifications` and `PATCH /api/notifications/:id/read`, with the `read` field and every example), `client/src/api.js` (request and ApiError), `client/src/components/useLoad.js`, and `client/src/pages/ApplicantHome.jsx` in full. Work only in `client/src/pages/ApplicantHome.jsx` and, if needed, `client/src/styles.css`. Do not change `server/`, `docs/`, `client/src/api.js` or `client/dist/`.

In the Notifications table:
1. Add a "Status" column (th scope="col") showing "Unread" when `notification.read` is false and "Read" when it is true.
2. Add a "Mark as read" button on unread rows only. It calls
   `request('/api/notifications/' + encodeURIComponent(id) + '/read', { method: 'PATCH' })`
   using the already-imported `request` from `'../api'`. While the call runs the button is disabled; on success the row updates to the notification object the server returns, without reloading the list.
3. Because `useLoad` owns the fetched data, keep the row update in local state: a `useState` map of id → notification (seeded empty), and when rendering merge it over `notifications.data.items` (the PATCH answer for an id wins over the fetched one). Do not fork or replace `useLoad`; do not call `notifications.reload()` on success.
4. On failure: show the error message in a `<p role="alert">` under the table (one shared paragraph is enough, clear it when a later attempt succeeds), keep the row unread, re-enable the button.
5. The button needs an accessible name that includes the notification id, e.g. `aria-label={'Mark notification ' + notification.id + ' as read'}`.
6. Keep the existing loading / error / empty states, the caption, the `scope="col"` markup and the current table style; use no new dependency.

Done means: `npm run build` in `client/` succeeds; `git status` shows only `client/src/pages/ApplicantHome.jsx` (and `client/src/styles.css` if used); `client/dist/` is NOT committed. Say in your answer which rows show the button, how the local-state merge works, and what the error paragraph shows on a 403/404.

### Prompt L17 — BACKEND.md section 5: rules, flaws, and schedule

Read `brief.md`, `CLAUDE.md`, `docs/api/README.md`, all six contract files
(`docs/api/01-auth.md` through `06-assessments.md`), every test file in
`server/test/` whose name starts with r, s, setup, seed, assessments or b5,
and the route files `server/src/routes/setup.js`, `server/src/routes/schedule.js`
and `server/src/routes/assessments.js`. Do not read or change any file outside
`BACKEND.md`. If `BACKEND.md` does not exist, create it.

Write section 5 of `BACKEND.md` exactly as described below and nothing else.
Do not write sections 1–4 or 6–9; leave a placeholder comment `<!-- section N:
Tường -->` for each of those.

Section 5 has two parts.

**Part A — Rules and flaws table.**
One row per rule/flaw (R1 through R8, S1 through S6). Columns:
| Rule/Flaw | Contract file | Test file(s) | Key test names (verbatim, comma-separated) | Key request(s) |

For each row:
- Rule/Flaw: e.g. R1, R5, S4.
- Contract file: the docs/api/ file that defines this rule/flaw (e.g.
  `02-campaigns.md`). Some rules span two files; list both.
- Test file(s): the server/test/ file(s) whose tests cover this rule/flaw.
  Some entries span two or three files; list all.
- Key test names: the exact name string passed to the Node test() call, verbatim,
  for the two or three most representative tests of that rule/flaw. Do not invent
  names; copy them from the source.
- Key request(s): the HTTP method and path of the most important request(s) this
  rule/flaw tests (e.g. `POST /api/applications`, `GET /api/applications/:id`).

**Part B — Schedule section.**
A short prose section (under a ## heading) explaining the schedule subsystem:
the four endpoints (generate, GET, PATCH entry, save, confirm, export), the
five-step algorithm of R5 (which applications, which interviewer, which slot,
which room, one duration), how conflict detection works (R6), the conditions
that gate confirmation (R7), the lock that prevents editing after confirmation,
and the CSV export format. Reference the route file and the test files by name.

Done means: `BACKEND.md` exists; section 5 is complete; sections 1–4 and 6–9
each have only the placeholder comment; `git status` shows only `BACKEND.md`;
`git --no-pager diff --stat -- server/ docs/ client/` is empty. Report the
row count of Part A and the word count of Part B.

### Prompt L18 — BACKEND.md sections 1–4 and 6–9

Read `brief.md`, `CLAUDE.md` (Server section), `server/package.json`,
`server/.env.example`, `server/src/config.js`, `server/src/server.js`,
`server/src/app.js`, `server/src/db.js`, `server/src/middleware.js`,
`server/src/campaign-state.js`, `server/src/schedule-state.js`,
`server/src/seed/run.js`, `server/src/seed/core.js`,
`server/schema/01-core.sql`, `server/schema/02-setup.sql`,
`server/schema/03-schedule.sql`, and every file in `server/schema/` whose
name starts with `04`. Also read `BACKEND.md` (section 5 is already written;
do not change it). Work only in `BACKEND.md`.

Fill in sections 1–4 and 6–9, replacing each `<!-- section N: Tường -->`
comment with real content. Do not touch section 5.

Section guidelines:
1. **Stack** — Node version from `engines`, all npm dependencies with exact
   versions from `package.json`, PostgreSQL version, reason each library was
   chosen (no install script rule).
2. **How to run** — exact commands in order: `npm ci --ignore-scripts`,
   create `clubflow` and `clubflow_test` databases, `npm run seed`,
   `npm start`, `npm test`; every variable in `.env.example` with its meaning;
   the `BCRYPT_ROUNDS` special case (unset = 12 for production, test helpers
   inject 4); `APP_TODAY` and why it controls `acceptingApplications`.
3. **Directory structure** — annotated tree of `server/` to file level
   (skip `node_modules` and `uploads`); one-line description per file/dir.
4. **Database schema** — one sub-section per SQL file; for each table list
   columns, types, constraints and foreign keys; call out the unique
   constraints that enforce R3 (one application per applicant+position) and
   R8 (one assessment per entry).
6. **Authentication and authorisation** — `JWT_SECRET`, token lifetime ≤24 h,
   `dummyPasswordHash` timing-safe login defence, `authenticate` and
   `requireRole` middleware, role values, `BCRYPT_ROUNDS`.
7. **Error handling** — `apiError` helper, error response shape (`code`,
   `message`, `fields`), check order (401 → 403 → 404 → 400 → 409),
   `LIMIT_FILE_SIZE` special case in the global handler.
8. **CORS and security** — hand-written CORS middleware (`CORS_ORIGIN` exact
   match, `Vary: Origin`, 204 preflight, no wildcard, no `cors` package),
   S1 (parameterised queries, whitelist sort columns), S2 (startup check for
   `JWT_SECRET` and `DATABASE_URL`).
9. **Seed and demo data** — what `core.js` seeds (5 demo accounts: emails,
   roles, bcrypt cost 12; 22 extra applicants at cost 4; 1 campaign c-2026;
   24 applications A01–A24 with seeded CV files), idempotency guarantee,
   `BCRYPT_ROUNDS=4` fast-test path.

Done means: `BACKEND.md` has all nine numbered sections plus section 5
unchanged; `git status` shows only `BACKEND.md` and `brief.md`; `git
--no-pager diff --stat -- server/ docs/ client/` is empty. Report the
approximate word count per section.

### Prompt L19 — HARNESS.md sections 5–6 and checks/gates-final.txt

Read `brief.md`, `HARNESS.md` (sections 1–4 and 7 already written by Tường;
do not change them), `AI-LOG.md` (entries L14, L15 and the final common-run
entry of 2026-12-06 under Member A — Đào Duy Long), `server/package.json`,
`server/src/config.js` and `server/test/helpers.js`. Work only in `HARNESS.md`
and a new file `checks/gates-final.txt`. Do not change `server/`, `docs/`,
`client/` or any other file.

Replace the two placeholder lines in `HARNESS.md`:
  "Written by Đào Duy Long" under section 5
  "Written by Đào Duy Long" under section 6
with the real content below. Do not remove or rewrite anything Tường wrote.

**Section 5 — Incidents (Long's incidents)**

Write two sub-sections:

5a. `npm test` suite time exceeded 5 minutes
- Discovered: 2026-12-06, at the final common-run milestone, by measuring
  `duration_ms` for the first time on the full suite (baseline: 556 644 ms;
  goal: < 150 000 ms).
- Root cause: `bcryptjs` cost 12 runs in every test. Each test spawns its own
  seed (5 hashes × ≈ 300 ms) and server process (1 dummy hash × ≈ 300 ms),
  giving ≈ 1.8 s fixed cost × 126 tests ≈ 556 s — before any request is made.
- Fix (L14 red tests, L15 code): added `BCRYPT_ROUNDS` env var. Unset → 12 for
  production and `npm run seed`. `config.js` validates 4..14 and throws if the
  value is set to anything else. `helpers.js` defaults `startApi` and `runSeed`
  to `"4"` when neither the caller nor `process.env` provides the key; a caller
  that explicitly passes `undefined` deletes the key and receives no default
  (used by S6 test 2 to lock the cost-12 default). Result: 190 000 ms (66 %
  reduction). Goal of 120 000 ms not reached: remaining floor is Node
  child-process startup ≈ 1.5 s × 126 tests, not bcrypt.
- Lesson: measure `duration_ms` after every new group of tests, not only at
  the full-suite milestone.

5b. `npm ci --ignore-scripts` failed on a clean machine
- Discovered: 2026-12-06, same milestone, after deleting `node_modules` and
  running `npm ci` as the milestone checklist requires.
- Root cause: `server/package.json` declared `multer@2.0.2` but the committed
  `package-lock.json` resolved `multer@2.5.0`; they were out of sync in HEAD
  since the multer upgrade on 2026-12-03.
- Fix: aligned `server/package.json` to `multer@2.5.0`. `npm audit` reports 0
  vulnerabilities.
- Lesson: run `npm ci --ignore-scripts` on a clean machine (delete
  `node_modules` first) at every milestone check; do not leave the lock file
  out of sync with `package.json`.

**Section 6 — Human gates (Long's gates)**

Write these gates as a numbered list. Each entry: gate name, exact action,
who runs it (Đào Duy Long), when (before `git tag final`).

1. **Contract-check per file**: from the repository root, run
   `powershell -NoProfile -ExecutionPolicy Bypass -File checks/run-contract-perfile.ps1`.
   Verify the last output line for each file reads `0 FAIL line(s)`.
2. **B5 UI smoke test**: seed `clubflow_test`, start the server, start the
   client (`npm run dev`), log in as `studenta@clubflow.test`, build the full
   state through `node tools/contract-check.mjs --only 06-assessments.md`,
   refresh `/applicant`, click "Mark as read" on one notification, verify the
   row changes to Read without a page reload, press F5 and verify it persists.
3. **No-change check**: run `git diff --stat -- server/test docs/api` and
   verify the output is empty (no test file or contract file changed since the
   last reviewed commit).
4. **Idempotent seed check**: run `npm run seed` twice on `clubflow` with
   `BCRYPT_ROUNDS` unset in the environment; verify both runs exit 0 and that
   demo-account `password_hash` values start with `$2b$12$`.
5. **Cold-start demo**: clone the repository to a new directory, run
   `npm ci --ignore-scripts` at the root and in `server/`, create `clubflow`
   and `clubflow_test`, copy `server/.env.example` to `server/.env` and set
   `DATABASE_URL`, `JWT_SECRET` and `PORT`, run `npm run seed`, start the
   server and the client, and verify that all five demo accounts can sign in.

**checks/gates-final.txt**

Create `checks/gates-final.txt` with this content exactly (the bracketed
fields are placeholders; fill them in by hand with actual results before
tagging):

## Member B — Nguyễn Hữu Tường (24127584)

### Prompt T1 — server skeleton and test helper

Read `brief.md` (the sections above), `CLAUDE.md` (section "Server (PA#4)") and `docs/api/README.md`. Work only in `server/`.

Create the skeleton of the server and the test helper. Do not implement any rule and do not write any test yet.

1. `server/package.json`: `"type": "module"`, `"engines": {"node": ">=22"}`, scripts `start` = `node src/server.js` and `test` = `node --env-file-if-exists=.env --test "test/*.test.js"`. Dependencies with exact versions (no `^`): `express` (5.x), `pg`, `jsonwebtoken`, `bcryptjs`, `multer`. No other package. Create `package-lock.json` with `npm install`. No package with an install script.
2. `server/.env.example`: `PORT`, `DATABASE_URL`, `JWT_SECRET`, `UPLOAD_DIR`, `APP_TODAY`, `CORS_ORIGIN`, each with a placeholder and a one-line comment. No real value.
3. `server/.gitignore`: `node_modules`, `.env`, `uploads`.
4. `server/src/app.js`: `createApp()` returns an Express app with only `GET /api/health` answering `200 {"status":"ok"}` and one error handler in the error shape of `docs/api/README.md`.
5. `server/src/server.js`: starts the app on `PORT` (default 3001). It does not read `DATABASE_URL` or `JWT_SECRET` yet (that comes with a test first).
6. `server/test/helpers.js`:
   - `startApi({ env })` starts `node src/server.js` as a child process with a free port, a temporary `UPLOAD_DIR`, and `env` merged over the process environment. It waits until `/api/health` answers (at most 10 s). If the process exits first, it resolves with `{ exited: true, code, output }` so a test can check that the server stopped with a message. Otherwise it resolves with `{ baseUrl, stop(), get, post, put, patch, del, upload, stored() }`.
   - `get/post/put/patch/del(path, { token, headers, body })` use Node's `fetch` and return `{ status, headers, body }` (body parsed as JSON when the answer is JSON, otherwise text).
   - `upload(path, { token, fields, file: { name, type, bytes } })` sends multipart form data.
   - `stored()` lists the files in that run's `UPLOAD_DIR`.
   - `resetDb()` drops and recreates the `public` schema of `DATABASE_URL`, and refuses to run if the database name does not end with `_test`.
   - `runSeed()` runs `node src/seed/run.js` with the same environment and resolves with `{ code, output }` (the file does not exist yet).

Do not touch `client/`, `docs/api/`, `mock/` or the root files. Do not add a dependency that is not listed. If something here is unclear or you think it is wrong, stop and ask me.

Done means: `npm ci --ignore-scripts` works in `server/`; `node src/server.js` answers `GET /api/health`; `npm test` runs and prints `tests 0`, `fail 0`; `git status` shows only new files in `server/`.

### Prompt T2 — red tests: S2, seed twice, sign-in and JWT

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md` and `docs/api/01-auth.md`. Work only in `server/test/`.

Write tests only. Do not write or change any code in `server/src/`, and do not change `docs/api/`. Take every path, field name, status code and demo password from `docs/api/01-auth.md`; if the contract does not say something a test needs, stop and ask me.

The server is only the skeleton (`GET /api/health`), so every test below must FAIL on it, and fail on an assertion (not on a crash, a missing import or a typo). Each test name starts with its id, and each test that checks a refusal also sends, in the same test, the request that must succeed. Tests use real HTTP requests through `startApi` of `test/helpers.js`; use `resetDb()` before a test that needs an empty database.

Files and tests:

1. `test/s2-secret.test.js`
   - S2 server started without `JWT_SECRET` stops with a message that names `JWT_SECRET` (and the same started with `JWT_SECRET` and the other variables set answers `GET /api/health`).
   - S2 server started without `DATABASE_URL` stops with a message that names `DATABASE_URL` (same pairing).
   - S2 `server/.env.example` lists `PORT`, `DATABASE_URL`, `JWT_SECRET`, `UPLOAD_DIR`, `APP_TODAY` and `CORS_ORIGIN`, none with a value that looks real (placeholders such as `<...>` only).
2. `test/seed.test.js`
   - SEED running the seed on an empty database exits 0 and creates the five demo accounts of the contract (they can sign in).
   - SEED running the seed twice exits 0 both times and leaves the same row count in every table of the `public` schema (count them with `pg`), and the five accounts still sign in after the second run.
3. `test/auth.test.js` (seed first; the secret the server runs with is the one the test passes in `env`)
   - AUTH sign-in as each demo account returns a token and the user with the role the contract names; the token has `exp` and `exp - iat` is at most 86400 seconds.
   - AUTH wrong password and unknown e-mail give the same status and the same body, and in the same test the right password gives 200.
   - AUTH a request with no token, a token signed with another secret, a token with `alg: none`, an expired token (signed with the real secret) and a token whose payload was edited (role changed, signature kept) each get 401 on a protected route of the contract; in the same test the valid token gets 200 on that route.
   - AUTH the role comes from the token: studentA's token with a body or header that claims the Executive role is refused (403) on an Executive-only route of the contract, and in the same test the Executive's token is accepted on it.

If `startApi` cannot start the server with a variable removed (for example `JWT_SECRET` set to `undefined` in `env`), make the smallest change to `test/helpers.js` that allows it and tell me exactly what you changed.

Do not use `.skip`, `.only` or `todo`. Do not install anything.

Done means: `npm test` in `server/` runs all the new tests, every one of them fails with an assertion message, none passes, none is skipped, and `git status` shows only new files in `server/test/` (and, if needed, the change to `helpers.js` that you told me about).

### Prompt T3 — code for the red tests of T2 (config, sign-in, JWT, users seed)

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md`, `docs/api/01-auth.md`, and the tests `server/test/s2-secret.test.js`, `server/test/seed.test.js`, `server/test/auth.test.js` with `server/test/helpers.js`. The tests are the specification; where anything else disagrees, the tests win.

Write the code that makes those tests pass. Work in `server/src/`, `server/schema/` and `server/package.json`. Do not touch `server/test/`, `docs/api/`, `client/` or `mock/`. If you think a test or the contract is wrong, stop and tell me; do not change it.

1. `server/src/config.js`: the only module that reads `process.env`. Exports `PORT` (default 3001), `DATABASE_URL`, `JWT_SECRET`, `UPLOAD_DIR`, `APP_TODAY`, `CORS_ORIGIN` (optional). No default for `DATABASE_URL` or `JWT_SECRET`. `server.js` stops with exit code 1 and a message on stderr that names the missing variable, before listening. Never print a secret value.
2. `server/src/db.js`: one `pg` pool from `config`, and a `query(text, params)` helper. Every query takes request data as parameters.
3. `server/schema/01-core.sql`: only the `users` table for now, with `CREATE TABLE IF NOT EXISTS` (id text primary key, name, role limited to `executive`, `applicant`, `interviewer`, unique e-mail, password hash). Nothing else: the other tables come in later requests, each with its test first.
4. `server/src/seed/run.js` and `server/src/seed/core.js`: `run.js` applies every `server/schema/*.sql` in filename order, then runs every other module in `server/src/seed/` in filename order, all in one transaction. `core.js` makes the five demo accounts of the table in `docs/api/01-auth.md` (same ids, names, roles, e-mails and passwords), with the password hashed by `bcryptjs`. The seed gives the same state on an empty database and on a seeded one (clear the demo rows, then insert them). Add the script `"seed": "node src/seed/run.js"` to `package.json`.
5. `server/src/app.js`: keep `GET /api/health`; add `POST /api/auth/login` and `GET /api/auth/me` exactly as `docs/api/01-auth.md` says (status codes, field names, error shape). A wrong password and an unknown e-mail get the same status and the same body, and take about the same work (compare against a dummy hash when the e-mail is unknown). The token is made with `jsonwebtoken`: HS256, `JWT_SECRET`, `expiresIn` 8 hours, the user id and role in it. A middleware verifies it with `jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] })` (never `jwt.decode`) and gives the user to the route; no token or an invalid or expired one gets 401 in the error shape. A second middleware `requireRole(...)` gives 403 when the verified role is not allowed. The role always comes from the verified token, never from the body or a header.
6. The Executive-only route that `test/auth.test.js` uses is `GET /api/applications`. It needs the applications table, which does not exist yet. Do not implement this route and do not create that table; write `requireRole(...)` and leave that one test (`AUTH ignores claimed roles and authorizes the Executive token for an Executive-only route`) failing. Tell me in your answer that it is the only one still failing and why.
7. No CORS middleware yet (it comes with its own test). One error handler in the error shape of `docs/api/README.md`, no stack trace in any answer, also for an unknown route (404) and malformed JSON (400).
8. In `server/package.json` add `--test-concurrency=1` to the `test` script. No new dependency, no package with an install script.

Done means: `npm ci --ignore-scripts` works; `npm test` in `server/` shows 6 of the 7 tests of T2 passing and only the test named in item 6 failing, none skipped, none todo; `npm run seed` twice in a row both exit 0; `npm start` without `JWT_SECRET` stops with a message; `git diff --stat -- server/test docs/api` shows nothing.

### Prompt T4 — tests for S3 (CORS) and S1 (sign-in)

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md`, `docs/api/01-auth.md`, `server/test/helpers.js` and `server/test/auth.test.js` (to see how a test seeds and signs in). Work only in `server/test/`.

Write tests only. Do not write or change any code in `server/src/`, and do not change `docs/api/`. Each test name starts with its id; each test that checks a refusal also sends, in the same test, the request that must succeed. Use `lockDb`, `resetDb`, `runSeed` and `startApi` of `test/helpers.js` the way `auth.test.js` does. Do not change `helpers.js`; if you need a change, stop and tell me. Do not use `.skip`, `.only` or `todo`.

1. `test/s3-cors.test.js` (the server has no CORS code yet, so the first two tests must fail on an assertion)
   - S3 with `CORS_ORIGIN` set to `http://localhost:5173`, a request with `Origin: http://localhost:5173` gets exactly that origin in `Access-Control-Allow-Origin` (and `Vary: Origin`), and in the same test a request with `Origin: http://attacker.example` gets no `Access-Control-Allow-Origin` header at all. Do it for `GET /api/health` and for `POST /api/auth/login`.
   - S3 the same for a preflight `OPTIONS /api/auth/login` with `Access-Control-Request-Method: POST`: the allowed origin is answered as allowed, `http://attacker.example` is not.
   - S3 with `CORS_ORIGIN` not set, a request from `http://attacker.example` gets no `Access-Control-Allow-Origin` and never `*`, and in the same test a request with no `Origin` header answers 200 as usual.
2. `test/s1-login.test.js` (seed first; this test may already pass on the existing code, which is fine, but it must be able to fail)
   - S1 sign-in with SQL text in the e-mail and in the password gets no token and never 200 or 500: use `' OR '1'='1` as the e-mail, as the password, and in both; `studenta@clubflow.test' --` as the e-mail; and `'; DROP TABLE users; --` as the e-mail and as the password. The status must be the one `docs/api/01-auth.md` gives for that kind of input (validation error or wrong credentials); read it and use exactly that. In the same test, the right e-mail and password of Student A still gives 200 and a token.
   - S1 after all those requests the `users` table still exists and still has the five demo accounts (check with `pg`), and each of the five can still sign in.

Done means: `npm test` runs the new tests; the tests of `s3-cors.test.js` fail with an assertion message, none crashes; `git status` shows only new files in `server/test/`. Say in your answer which of the new tests pass and which fail.

### Prompt T5 — code for the S3 tests (CORS)

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `server/src/config.js`, `server/src/app.js` and `server/test/s3-cors.test.js`. The tests are the specification; where anything else disagrees, the tests win.

Write the code that makes the tests of `s3-cors.test.js` pass. Work only in `server/src/`. Do not touch `server/test/`, `docs/api/`, `client/`, `mock/` or `package.json`, and do not add a dependency (write the middleware by hand; do not install `cors`). If you think a test is wrong, stop and tell me.

Add one CORS middleware, used before the routes. It reads the allowed origin from `CORS_ORIGIN` through `config.js`. Only a request whose `Origin` is exactly equal to that value gets `Access-Control-Allow-Origin` set to that same value, with `Vary: Origin`, and for a preflight `OPTIONS` also `Access-Control-Allow-Methods` (the methods of the contract) and `Access-Control-Allow-Headers` (`Authorization, Content-Type`), answered with 204. Any other origin, and any request when `CORS_ORIGIN` is not set, gets no `Access-Control-*` header at all. Never `*`, never an echo of the request's origin, and a request with no `Origin` header is served as before.

Done means: `npm test` in `server/` shows all the tests of `s3-cors.test.js` passing and only the test named `AUTH ignores claimed roles and authorizes the Executive token for an Executive-only route` still failing; `git diff --stat -- server/test docs/api server/package.json` shows nothing; `git status` shows only a change in `server/src/`.

### Prompt T6 — red tests for R1 (campaign) and the current campaign

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md`, `docs/api/02-campaign.md` (the campaign, its positions, and publishing), `server/test/helpers.js` and `server/test/auth.test.js` (to see how a test seeds and signs in). Work only in `server/test/`.

Write tests only. Do not write or change any code in `server/src/`, and do not change `docs/api/`. Take every path, field name, status code and example from `docs/api/02-campaign.md`; if the contract does not say something a test needs, stop and ask me. Each test name starts with its id. Each test that checks a refusal also sends, in the same test, the request that must succeed. Use `lockDb`, `resetDb`, `runSeed` and `startApi` the way `auth.test.js` does; do not change `helpers.js` (if you need a change, stop and tell me). Do not use `.skip`, `.only` or `todo`.

File `test/r1-campaign.test.js` (the server has no campaign code yet, so every test must fail on an assertion):

- R1 on a freshly seeded database, `GET /api/campaigns/current` answers with the status and the fields of the contract example for the signed-in roles the contract allows, and the same request without a token gets 401.
- R1 the Executive creates a draft campaign as the contract says, and the draft is not visible as the open campaign to an applicant until it is published.
- R1 publishing a campaign with a required field missing, with a closing date before the opening date, or with a position that has no quota, gives 400 in the error shape with a message for each wrong field, and the campaign stays a draft (check by reading it back); in the same test a complete campaign publishes with the status the contract gives.
- R1 only the Executive can create or publish a campaign: Student A and an Interviewer get 403 and nothing changes, a request without a token gets 401; in the same test the Executive's request succeeds.

Done means: `npm test` in `server/` runs the new tests; every one of them fails with an assertion message (none crashes, none passes, none is skipped); `git status` shows only new files in `server/test/`. Say in your answer which route each test uses.

#### Prompt T6, clarification (after the assistant stopped)

Two corrections to Prompt T6, both mine:

1. The file is `docs/api/02-campaigns.md`. `GET /api/campaigns/current` can be called with or without a token and answers 200 in both cases (see its no-token example); do not expect 401 for it. Test the no-token request as the contract says. A request without a token still gets 401 where the contract says so (for example creating or publishing a campaign).
2. The contract has no way to read one campaign by id, and I do not want a new endpoint. Show that a campaign "stays a draft" after a refused publish only with endpoints that are in `02-campaigns.md`: after the refusal, the draft does not appear as the open campaign in `GET /api/campaigns/current`, and after the wrong fields are corrected as the contract allows, publishing the same draft succeeds. If the contract gives no way to do this, stop and tell me; do not add an endpoint and do not read the database in the test.

Everything else in Prompt T6 stays as it was. Tell me in your answer which route each test uses.

### Prompt T7 — code for the R1 tests (campaigns, positions, current campaign)

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md`, `docs/api/02-campaigns.md`, the tests in `server/test/r1-campaign.test.js`, and the existing `server/src/`, `server/schema/01-core.sql`, `server/src/seed/core.js`. The tests are the specification; where anything else disagrees, the tests win.

Write the code that makes the tests of `r1-campaign.test.js` pass. Work in `server/src/` and `server/schema/`. Do not touch `server/test/`, `docs/api/`, `client/`, `mock/` or `package.json`, and add no dependency. If you think a test or the contract is wrong, stop and tell me; do not change either.

1. `server/schema/01-core.sql`: add the tables the campaign needs (the campaign with its status, opening and closing dates and the other fields of the contract, the departments, and the positions with their quota), with `CREATE TABLE IF NOT EXISTS`. Keep the `users` table as it is. Only what R1 needs: no table for applications, rooms or interviews.
2. `server/src/seed/core.js`: add the campaign state that the examples of `docs/api/02-campaigns.md` describe (same ids, names, dates, departments, positions and quotas as written there). The seed must still give the same state on an empty database and on a seeded one (clear the demo rows of the new tables too, then insert them), and `npm run seed` twice must still exit 0.
3. The routes of `docs/api/02-campaigns.md` for R1: the current campaign (public, with or without a token, as the contract says), creating a draft, and publishing. Where the contract speaks of a campaign being open or closed, compare with `APP_TODAY` from `config.js`, never with the real clock.
4. R1: a campaign publishes only when it is complete. A required field missing, a closing date before the opening date, or a position with no quota gives 400 in the error shape with a message for each wrong field, and the campaign stays a draft. A draft is never returned as the current campaign to an applicant.
5. Only the Executive creates or publishes a campaign: use `requireRole`, so a request without a token gets 401 and another role gets 403. The role comes from the verified token only.
6. Every query takes request data as parameters. One error handler, in the error shape of `docs/api/README.md`, no stack trace in any answer.

Done means: `npm test` in `server/` shows all 4 tests of `r1-campaign.test.js` passing and only the test named `AUTH ignores claimed roles and authorizes the Executive token for an Executive-only route` still failing (it waits for the applications route), none skipped, none todo; `npm run seed` twice in a row both exit 0; `git diff --stat -- server/test docs/api server/package.json` shows nothing; `git status` shows changes only in `server/src/` and `server/schema/`.

### Prompt T8 — red tests: the current campaign is open or closed by APP_TODAY

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md`, `docs/api/02-campaigns.md` (above all the `status` and `acceptingApplications` fields, and what `queued` and `published` mean), `server/test/helpers.js` and `server/test/r1-campaign.test.js`. Work only in `server/test/`.

Write tests only. Do not write or change code in `server/src/`, and do not change `docs/api/`. Take every status and field from the contract; if the contract does not say what a test needs, stop and ask me. Each test name starts with its id. Each test that checks a refusal also sends, in the same test, the request that must succeed. Use `lockDb`, `resetDb`, `runSeed` and `startApi`; do not change `helpers.js`. No `.skip`, `.only` or `todo`.

File `test/r2-open.test.js` (the server decides open or closed only from `status`, not from the date, so these tests must fail on an assertion):

- R2 on the seeded campaign `c-2026`, `GET /api/campaigns/current` says `acceptingApplications: true` when the server runs with `APP_TODAY=2026-11-10` (between the opening and the closing date of the seed), and `false` when it runs with `APP_TODAY=2026-11-18` (after the closing date). Start the server twice with `startApi({ env: { APP_TODAY: ... } })` on the same seeded database; the answer has the other fields of the contract unchanged.
- R2 before the opening date (`APP_TODAY=2026-11-01`) the answer is the one the contract gives for a campaign that has not opened yet (read `queued` and `published` in the contract; if it is not clear, stop and ask me).
- R2 `acceptingApplications` never comes from the request: a request that sends `acceptingApplications: true` in a body is refused or ignored as the contract says (read the "server-controlled" lines), and in the same test the same request without that field is accepted.

Done means: `npm test` runs the new tests; every one fails with an assertion message (none crashes, none passes, none is skipped); `git status` shows only a new file in `server/test/`. Say in your answer which route each test uses.

### Prompt T9 — code for the R2 open/closed tests

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/02-campaigns.md`, `server/src/config.js`, `server/src/app.js` and `server/test/r2-open.test.js`. The tests are the specification; where anything else disagrees, the tests win.

Make the tests of `r2-open.test.js` pass. Work only in `server/src/`. Do not touch `server/test/`, `docs/api/`, `client/`, `mock/`, `package.json` or `server/schema/`, and add no dependency. If you think a test or the contract is wrong, stop and tell me.

`acceptingApplications` must be decided by the server from the campaign's `status`, its `opensAt` and `closesAt`, and today's date, as the contract and the tests say. Today comes from `APP_TODAY` in `config.js` (a date such as `2026-11-18`); if it is not set, today is the server's current date. Put the rule in one function (for example `isAcceptingApplications(campaign)`) in its own small module, because the application checks of R2 and the confirmation check of R7 will use it later. Nothing else changes: every other answer of the campaign routes stays as it is, and the R1 tests keep passing.

Done means: `npm test` in `server/` shows all the tests of `r2-open.test.js` and `r1-campaign.test.js` passing and only the test named `AUTH ignores claimed roles and authorizes the Executive token for an Executive-only route` still failing, none skipped, none todo; `git diff --stat -- server/test docs/api server/package.json server/schema` shows nothing; `git status` shows changes only in `server/src/`.

### Prompt T10 — red tests for R2 (an application is checked before it is stored) and R3 (one application per position)

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md`, `docs/api/04-applications.md` (above all `POST /api/applications`, `GET /api/applications/mine` and `GET /api/applications/stats`), the file of `docs/api/` that lists the club's interview slots (the interview setup), `server/test/helpers.js` and `server/test/r2-open.test.js`. Work only in `server/test/`.

Write tests only. Do not write or change code in `server/src/`, and do not change `docs/api/`. Take every route, field, status and example from the contract; if the contract does not say something a test needs, stop and ask me. Each test name starts with its id. Each test that checks a refusal also sends, in the same test, the request that must succeed. Use `lockDb`, `resetDb`, `runSeed` and `startApi` the way the other tests do, with `APP_TODAY` set in `env` by each test (`2026-11-10` unless the test says otherwise); do not change `helpers.js` (if you need a change, stop and tell me). No `.skip`, `.only` or `todo`. A test must not depend on the developer's `.env` except for `DATABASE_URL`.

The seed state is the one of the contract: 24 applications A01–A24 (Student A has A01 and A02; Student B has A05 for `p-design`), the next new application is A25, the club's slots include `s-1`, `s-2` and `s-3`. Build every PDF in the test (it starts with `%PDF-`).

File `test/r2-apply.test.js`:
- R2 a valid application of Student A for `p-events` gets 201 in the Applicant view (id `A25`, status `submitted`, no `note`, the availability sent); then `GET /api/applications/mine` as Student A lists it, and `GET /api/applications/stats` as the Executive says `total` 25.
- R2 each wrong field gets 400 `VALIDATION` with a message for that field in `error.fields`, and nothing is stored (the stats `total` stays 24 after every refusal): `studentId` empty and of 21 characters; `studentEmail` that is not an e-mail; `phone` empty and of 21 characters; `statement` of 301 words; `availability` that is not a JSON array, an empty array, or has a slot id that is not one of the club's slots; a `positionId` that is not in the campaign; a `campaignId` that is not the current campaign. In the same test, a statement of exactly 300 words with valid fields gets 201.
- R2 a CV of 5 MB plus one byte that starts with `%PDF-` gets 400 with a message in `fields.cv` and nothing is stored; in the same test a CV of 1 MB gets 201.
- R2 with `APP_TODAY=2026-11-18` (the seeded campaign is closed) a valid application gets 409 `CONFLICT` with the closed-campaign message and nothing is stored; in the same test, the same request on a server started with `APP_TODAY=2026-11-10` gets 201 (start two servers on the same database, as `r2-open.test.js` does).
- R2 only an Applicant applies: the Executive and an Interviewer get 403, a request without a token gets 401, nothing is stored; in the same test Student A's request gets 201.

File `test/r3-one-per-position.test.js`:
- R3 Student A applying for `p-content` again gets 409 with `error.existingId` `A01`, and for `p-communications` `A02`; in the same test applying for `p-events`, another position of the same campaign, gets 201, and only that request changed the stats `total`.
- R3 the check is per applicant: Student B (who has A05 for `p-design`) applying for `p-design` gets 409 with `existingId` `A05`, and in the same test applying for `p-content` gets 201.
- R3 two identical applications of Student A for `p-events` sent at the same time (`Promise.all`) give exactly one 201 and one 409, and the stats `total` is 25.

Done means: `npm test` in `server/` runs the new tests; every one of them fails with an assertion message (none crashes, none passes, none is skipped); `git status` shows only new files in `server/test/`. Say in your answer which route each test uses and which seed values each test assumes.

### Prompt T11 — red tests for S5 (uploads)

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md`, `docs/api/04-applications.md` (`POST /api/applications` and `GET /api/applications/:id/cv`), `server/test/helpers.js` (above all `upload` and `stored`) and `server/test/r2-apply.test.js`. Work only in `server/test/`.

Write tests only. Do not write or change code in `server/src/`, and do not change `docs/api/`. Take every route, field, status and header from the contract; if the contract does not say something a test needs, stop and ask me. Each test name starts with its id. Each test that checks a refusal also sends, in the same test, the request that must succeed. Use `lockDb`, `resetDb`, `runSeed` and `startApi` the way the other tests do, with `APP_TODAY=2026-11-10` set in `env` by each test; do not change `helpers.js` (if you need a change, stop and tell me). No `.skip`, `.only` or `todo`. Build every file in the test.

The seed state is the one of the contract: Student A applying for `p-events` creates `A25`. Send a valid application of Student A (all text fields valid, `availability` `["s-1"]`) with the CV that each test says.

File `test/s5-upload.test.js`:
- S5 a PDF of 5 MB plus one byte is refused (400 or 413, in the error shape of the contract) and nothing is stored (`stored()` has no file and the Executive stats `total` stays 24); in the same test a real PDF of exactly 5 MB is accepted with 201.
- S5 an HTML file named `cv.pdf` and sent as `application/pdf` (its content does not start with `%PDF-`) is refused (400 or 413, in the error shape) and nothing is stored; in the same test a real PDF is accepted with 201.
- S5 a real PDF whose file name is `../../index.js` is accepted with 201 and stored under a name the server makes up: `stored()` shows exactly one new file, its name is not the one sent, contains no `/`, `\` or `..`, and the file lies inside the `UPLOAD_DIR` of that server; nothing named `index.js` appears outside it. Two uploads with the same file name are stored under two different names.
- S5 a stored CV is served as `application/pdf`, never as HTML: after a valid application, `GET /api/applications/<id>/cv` as the Executive and as the owner gets 200 with `Content-Type: application/pdf`, the `Content-Disposition` of the contract and the same bytes that were uploaded; an HTML file stored under the name of a CV cannot be requested (nothing is served for a path the server did not make up, as the contract's 404 says).

Done means: `npm test` in `server/` runs the new tests; every one of them fails with an assertion message (none crashes, none passes, none is skipped); `git status` shows only a new file in `server/test/`. Say in your answer which route each test uses and which header or field of the contract each assertion follows.

#### Prompt T11, clarification (after the assistant stopped)

Three answers to what you reported:

1. You may extend `server/test/helpers.js`, only by adding, and only this: `startApi` also returns `uploadDir` (the absolute path of that run's `UPLOAD_DIR`), and the request helpers (`get`, `post`, ...) accept `{ raw: true }`, in which case `body` is the response bytes as a `Buffer`. Do not change what any existing helper returns or does when it is called as before: every earlier test must behave exactly as it does now. Tell me exactly which lines you changed.
2. For "two uploads with the same file name", Student A applies for `p-events` the first time and for `p-design` the second time (Student A has A01 for `p-content` and A02 for `p-communications`, so `p-events` and `p-design` are the two positions that are free; the contract itself uses `p-design` for Student A in its "CV is too large" example).
3. Everything else in Prompt T11 stays as it was.

Done means: as in Prompt T11, and in addition `git diff server/test/helpers.js` shows only added lines and the tests that passed before still pass.

### Prompt T12 — code for the R2, R3 and S5 tests (applications and CV uploads)

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md`, `docs/api/04-applications.md`, the tests `server/test/r2-apply.test.js`, `server/test/r3-one-per-position.test.js`, `server/test/s5-upload.test.js` and `server/test/r2-open.test.js`, `server/test/helpers.js`, and all of `server/src/` and `server/schema/`, above all the files Long added for the interview setup (`schema/02-setup.sql`, `src/seed/setup.js`, `src/routes/`, `src/middleware.js`). Follow the structure that is already there (routes in `src/routes/`, shared checks in `src/middleware.js`); do not make a second style. The tests are the specification; where anything else disagrees, the tests win.

Write the code that makes those tests pass. Work in `server/src/` and `server/schema/`. Do not touch `server/test/`, `docs/api/`, `client/`, `mock/` or `server/package.json`, and add no dependency (`multer` is already installed). If you think a test or the contract is wrong, or if the club's slots `s-1`, `s-2`, `s-3` are not in the seed of the interview setup, stop and tell me; do not change a test or the contract, and do not create a second table of slots.

1. `server/schema/01-core.sql`: the applications table (id, campaign, position, applicant, student id, e-mail, phone, statement, availability, submission time, status `submitted`/`shortlisted`/`rejected`, internal note that is null for now, the name of the stored CV file, null for a seeded application). One application per applicant and position in a campaign must be a unique constraint of the database (R3). Ids are `A` followed by the number with at least two digits, made by a database sequence, so that the next id after the seed is `A25`.
2. The seed, in `server/src/seed/core.js` (the seed files run in file-name order, so the tables and users must exist before the applications are inserted): the 24 applications A01–A24 of the contract. A01 and A02 are Student A's (Content and Communications, `submitted`), A05 is Student B's (`p-design`), A03–A24 are `rejected`, from 22 other applicants who are users that cannot sign in (a hash of a random value, no demo password); Student A is the 23rd applicant, so the Executive stats are `total` 24, `submitted` 2, `shortlisted` 0, `rejected` 22, `totalApplicants` 23, and `p-design` has exactly A05, A09, A14 and A20. Take names, ids, positions, times and texts from the examples of `docs/api/04-applications.md` and from `mock/data/applications.mjs` (read only); where they disagree the contract wins, and if you cannot tell, stop and ask me. A01's note stays null (the seeded note comes in a later request). Seeded applications have no CV file yet. The seed must still give the same state on an empty database and on a seeded one, and set the sequence so that the next id is `A25`; `npm run seed` twice must exit 0.
3. `POST /api/applications` as the contract says (multipart, Applicant only): check everything before anything is stored and answer 400 `VALIDATION` with `error.fields` for each wrong field (`studentId` and `phone` 1–20 characters, a valid `studentEmail`, a statement of at most 300 words separated by whitespace, `campaignId` the current campaign, `positionId` a position of it, `availability` a JSON array string of at least one id that is in the club's slots, `cv` a real PDF of at most 5 MB); 409 `CONFLICT` with the closed-campaign message when the campaign is not accepting applications (use the function that already decides it from `APP_TODAY`); 409 `CONFLICT` with `existingId` for a duplicate (use the unique constraint and `INSERT ... ON CONFLICT DO NOTHING RETURNING`, never "look, then insert", so two identical requests sent together give one 201 and one 409). Multer keeps the file in memory with a 5 MB limit; a Multer error becomes a 400 `VALIDATION` with `fields.cv` in the error shape (a 5 MB file is accepted, 5 MB plus one byte is refused). The CV must start with `%PDF-`, whatever its declared type or name. The server never uses the name that was sent: it writes the file under a name it makes up (for example a random UUID with `.pdf`) in `UPLOAD_DIR` of `config.js` (create the folder if it does not exist; if `UPLOAD_DIR` is not set use a folder `uploads` next to `src`), only after every check has passed, and removes the file if the database insert fails or the application turns out to be a duplicate. The answer is 201 with the Applicant view of the contract (no `note`).
4. `GET /api/applications/mine` (Applicant only, the answer shape of the contract example, never a `note`) and `GET /api/applications/stats` (Executive only, as the contract says).
5. `GET /api/applications/:id/cv`: the Executive and the owner get 200 with `Content-Type: application/pdf`, `Content-Disposition: attachment; filename="cv-<id>.pdf"` and the stored bytes; any other signed-in user gets 403, no token 401, an unknown id or an application with no stored file 404. The file is read from the name stored in the database, never from the request. Declare `/mine` and `/stats` before any route with `/:id`.
6. Every query takes request data as parameters. The role comes from the verified token only. One error handler, in the error shape of `docs/api/README.md`, no stack trace in any answer. Do not implement anything else of the contract for applications (the list, one application, the note, the decision, the export): they come in later requests with their tests first.

Done means: `npm test` in `server/` shows every test of `r2-apply`, `r3-one-per-position`, `s5-upload`, `r2-open`, `r1-campaign`, the seed and the setup tests of Long passing and only the test named `AUTH ignores claimed roles and authorizes the Executive token for an Executive-only route` still failing (it waits for the list route), none skipped, none todo; `npm run seed` twice in a row both exit 0; `git diff --stat -- server/test docs/api server/package.json` shows nothing; `git status` shows changes only in `server/src/` and `server/schema/`.

### Prompt T13 — red tests for R4 (a decision changes one application), the note, and reading one application

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md`, `docs/api/04-applications.md` (above all `GET /api/applications/:id`, `POST /api/applications/:id/note`, `POST /api/applications/:id/decision` and their examples), `server/test/helpers.js` and `server/test/r3-one-per-position.test.js`. Work only in `server/test/`.

Write tests only. Do not write or change code in `server/src/`, and do not change `docs/api/`. Take every route, field, status and example from the contract; if the contract does not say something a test needs, stop and ask me. Each test name starts with its id. Each test that checks a refusal also sends, in the same test, the request that must succeed. Use `lockDb`, `resetDb`, `runSeed` and `startApi` the way the other tests do, with `APP_TODAY` set to `2026-11-18` in `env` by each test; do not change `helpers.js` (if you need a change, stop and tell me). No `.skip`, `.only` or `todo`. A test must not depend on the developer's `.env` except for `DATABASE_URL`.

The seed state is the one of the contract: A01 (Student A, `p-content`) and A02 (Student A, `p-communications`) are `submitted`; the seed has put the internal note of the first example of `GET /api/applications/A01` on A01 and none on A02.

File `test/r4-decision.test.js`:
- R4 the Executive reads A01 and A02 as the contract shows (`GET /api/applications/:id`): every field of the example, the seeded note on A01 and `note: null` on A02, `interview`, `result`, `assessment` null and `resultPublished` false; the `statement` is a non-empty string. Student A, as the owner, reads A01 with the fields of the applicant example and without any `note` key; an unknown id gets 404 `NOT_FOUND`.
- R4 shortlisting A01 changes only A01: the answer is the updated application with status `shortlisted` and A01's note unchanged; A02 is still `submitted` with the same note; the stats say `submitted` 1, `shortlisted` 1, `rejected` 22; in the same test shortlisting A02 then works on its own.
- R4 rejecting A01 changes only A01 in the same way (A02 stays `submitted`, the stats say `submitted` 1, `shortlisted` 0, `rejected` 23).
- R4 the internal note stays with the application it was written on: after `POST /api/applications/A02/note` with a text, A02 shows that text and A01 still shows the seeded note; deciding A01 and then A02 leaves each note on its own application; `note: null` clears the note of A02 only.
- R4 a wrong decision is refused and nothing changes: `status` `approved`, a missing `status` and a body that is not valid JSON get 400 (`VALIDATION` with `error.fields.status`, and `INVALID_JSON`); a missing or wrong `note` field gets 400 `VALIDATION`; an unknown application id gets 404 on both routes; in the same test a valid decision gets 200 and A02 is still `submitted`.
- R4 only the Executive decides or writes a note: Student A and an Interviewer get 403 and a request without a token 401 on both routes, and A01 is still `submitted` with its seeded note afterwards; in the same test the Executive's request gets 200.

Do not test the lock after the schedule is confirmed (it needs the confirmation of Long's part).

Done means: `npm test` in `server/` runs the new tests; every one of them fails with an assertion message (none crashes, none passes, none is skipped); `git status` shows only a new file in `server/test/`. Say in your answer which route each test uses and which seed values each test assumes.

### Prompt T14 — code for the R4 tests (read one application, the note, the decision)

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md`, `docs/api/04-applications.md`, the tests `server/test/r4-decision.test.js` and the earlier tests of the applications (`r2-apply`, `r3-one-per-position`, `s5-upload`), `server/test/helpers.js`, and all of `server/src/` and `server/schema/`, above all the applications routes written in the last request. Follow the structure that is already there; do not make a second style. The tests are the specification; where anything else disagrees, the tests win.

Write the code that makes the tests of `r4-decision.test.js` pass. Work in `server/src/` and `server/schema/`. Do not touch `server/test/`, `docs/api/`, `client/`, `mock/` or `server/package.json`, and add no dependency. If you think a test or the contract is wrong, stop and tell me; do not change either.

1. The seed (`server/src/seed/core.js`): put on A01 the internal note of the first example of `GET /api/applications/A01` in `docs/api/04-applications.md`, and no note on any other application. The seed must still give the same state on an empty database and on a seeded one, and `npm run seed` twice must exit 0.
2. `GET /api/applications/:id`: the Executive gets the full application as in the contract example (including `note`, `interview`, `result`, `assessment` and `resultPublished`); the Applicant who owns it gets the applicant view of the contract example, never with a `note` key; every other signed-in user gets 403, no token 401, an unknown id 404 `NOT_FOUND`. For now `interview`, `result` and `assessment` are `null` and `resultPublished` is `false`, because the schedule and the assessments are Long's part and are not read here. Use one function that makes the view for a role, and use it for the 201 of `POST /api/applications` too if that keeps the answers as they are. Declare `/:id` after `/mine`, `/stats` and `/:id/cv`.
3. `POST /api/applications/:id/note` (Executive only): the body is JSON with `note` a string or `null`; a body that is not valid JSON gets 400 `INVALID_JSON`; a missing or wrong `note` gets 400 `VALIDATION` with `error.fields.note`; an unknown id 404; the answer is 200 with the Executive view. The note is stored with its application and with no other.
4. `POST /api/applications/:id/decision` (Executive only): the body is JSON with `status` equal to `shortlisted` or `rejected`; the same 400 and 404 answers as above (`error.fields.status`); only the application named in the path changes; the answer is 200 with the Executive view. Do not write the 409 for a confirmed schedule: it needs Long's confirmation and comes in a later request.
5. Every query takes request data as parameters. The role comes from the verified token only. One error handler, in the error shape of `docs/api/README.md`, no stack trace in any answer. Do not implement anything else of the contract for applications (the list and the export).

Done means: `npm test` in `server/` shows every test of `r4-decision.test.js` and all the earlier tests of mine passing and only the test named `AUTH ignores claimed roles and authorizes the Executive token for an Executive-only route` still failing (it waits for the list route), none skipped, none todo; `npm run seed` twice in a row both exit 0; `git diff --stat -- server/test docs/api server/package.json` shows nothing; `git status` shows changes only in `server/src/` and `server/schema/`.

### Prompt T15 — red tests for the applications list and export, and S1 for every query and path value

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md`, `docs/api/04-applications.md` (above all `GET /api/applications`, `GET /api/applications/export`, and the new 400 rows of their error tables), `server/test/helpers.js` and `server/test/s1-login.test.js`. Work only in `server/test/`.

Write tests only. Do not write or change code in `server/src/`, and do not change `docs/api/`. Take every route, parameter, header, status and example from the contract; if the contract does not say something a test needs, stop and ask me. Each test name starts with its id (`API` for the contract of the list and the export, `S1` for the injection tests). Each test that checks a refusal also sends, in the same test, the request that must succeed. Use `lockDb`, `resetDb`, `runSeed` and `startApi` the way the other tests do, with `APP_TODAY` set to `2026-11-18` in `env` by each test; do not change `helpers.js` (if you need a change, stop and tell me). No `.skip`, `.only` or `todo`. A test must not depend on the developer's `.env` except for `DATABASE_URL`.

The seed state is the one of the contract: 24 applications A01–A24, A01 and A02 `submitted`, the others `rejected`, `p-design` with exactly A05, A09, A14 and A20.

File `test/api-applications-list.test.js`:
- API `GET /api/applications` as the Executive answers as the first example (page 1, limit 2: A01 and A02, `total` 24, the `summary` counts); the items are summary objects without `statement`, `availability`, `note`, `interview` or `result`; the default page has 10 items and page 3 has 4.
- API the filters follow the contract: `positionId=p-design` gives A05, A09, A14 and A20 with `total` 4 and the summary of the example; `status=shortlisted` after the Executive shortlisted A01 gives only A01 with `shortlisted` 1 and the other two counts 0; `q=nobody` gives the empty answer of the example; `q=Student A` gives only applications whose applicant name contains it, A01 and A02 among them.
- API the sort follows the contract: `sortBy=applicantName` with `sortDir=asc` and with `desc` give the names in opposite order, `sortBy=positionTitle` sorts by position title, and the default is `submittedAt` ascending (choose a field and a request where the order is not a tie).
- API a wrong query value is refused with 400 `VALIDATION` and one message per wrong parameter in `error.fields`: `status=abc`, `sortBy=password`, `sortDir=sideways`, `page=0`, `page=abc`, `limit=0`, `limit=51`, `limit=abc`; in the same test the request with valid values gets 200.
- API only the Executive lists: Student A and an Interviewer get 403, no token 401; in the same test the Executive gets 200. (This is the route that the `AUTH ignores claimed roles...` test also uses.)

File `test/api-applications-export.test.js`:
- API `GET /api/applications/export` as the Executive answers `text/csv` with the header row of the contract and one row per application (24), no CV and no note in it; the filters `positionId=p-design` and `status=submitted` give only the matching rows; a wrong `status` gets 400; only the Executive may call it (403 for Student A, 401 without a token).
- API a value that contains a comma or a double quote is wrapped in double quotes with the inner quotes doubled: Student A applies for `p-events` with the `studentId` `a,b"c` (valid: 1–20 characters), and the CSV row of that application shows it as the contract says.

File `test/s1-parameters.test.js` (use the strings `' OR '1'='1` and `'; DROP TABLE users; --`; after each group read back that the tables still exist and the Executive's unfiltered list still has `total` 24):
- S1 in `q` and in `positionId` of the list and of the export: the answer is 200 with no more items than the same request with a text that matches nothing (empty: `total` 0), never all 24, never 500; in the same test the plain request `q=Student A` still gives A01 and A02.
- S1 in `status`, `sortBy`, `sortDir`, `page` and `limit` the answer is 400 `VALIDATION`, never 200 with data and never 500.
- S1 in the application id of the path (`GET /api/applications/<text>`, `GET /api/applications/<text>/cv`, `POST .../note`, `POST .../decision`), URL-encoded: 404, never 200 with an application, never 500; in the same test A01 is still readable.
- S1 in the fields of an application form (`studentId`, `studentEmail`, `phone`, `statement`) and in the `note` of a note: the SQL text is stored or refused as plain text, nothing else changes (the user and application tables are intact, the stats `total` is what it should be), never 500.

Done means: `npm test` in `server/` runs the new tests; those of the list and of the export fail with an assertion message (none crashes, none is skipped); the tests that already pass on the existing code may pass (say which, and why they can); `git status` shows only new files in `server/test/`. Say in your answer which route each test uses.

#### Clarification for T15 (2026-12-05)

`APP_TODAY=2026-11-18` stays for every test, except the tests that submit a new application with `POST /api/applications` (the CSV-escaping test in `api-applications-export.test.js` and the application-form test in `s1-parameters.test.js`). Those set `APP_TODAY=2026-11-10`, because the seeded campaign is open from 2026-11-02 to 2026-11-15 and a later date gives 409 `CONFLICT`. Put the reason in a one-line comment in each of those tests. Check the seed before you choose who applies for which position: an applicant who already has an application for that position gets 409 with `existingId`. Choose a pair with no application yet, from the contract, and state the pair in your answer. A test that reads the export or the stats after the new application counts 25 applications, not 24. Do not change the contract or `helpers.js`.

### Prompt T16 — code for the applications list and export (makes the AUTH test green)

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md`, `docs/api/04-applications.md` (`GET /api/applications` and `GET /api/applications/export`, with their 400 rows), and the tests `server/test/api-applications-list.test.js`, `server/test/api-applications-export.test.js`, `server/test/s1-parameters.test.js` and `server/test/auth.test.js`. Work only in `server/src/`.

Write the code that makes those tests pass. Do not change anything in `server/test/` or `docs/api/`. If a test and the contract disagree, or the contract does not say what the code must do, stop and ask me; do not change a test to make it pass.

Rules for the code:
- Both routes are for the Executive only. Reuse the authentication and role middleware that the other routes use (401 without a valid token, 403 for another role). Do not read a role from the request body, a header or the token claims that the contract does not name.
- The routes `/export` (and `/stats`, `/mine` if they exist) must be registered before `/:id`, so that `export` is never read as an application id.
- Validate every query value before it is used, as the contract says: `status` is one of the three values, `sortBy` one of the three fields, `sortDir` `asc` or `desc`, `page` a whole number of 1 or more, `limit` a whole number from 1 to 50. Wrong values give 400 `VALIDATION` with one message per wrong parameter in `error.fields`. Defaults are the ones of the contract.
- S1: every value goes into the SQL as a parameter (`$1`, `$2`, ...). The column used for sorting comes from a fixed whitelist (a map from the allowed `sortBy` value to a column name written in the code), never from the request text. `q` is a text search that is passed as a parameter; characters of the text such as `%` and `_` are escaped or treated as plain text as the contract says. No string of the request is added to an SQL text.
- The `summary` counts follow the filters of the contract (look at the examples). The list items are the summary objects of the contract, without `statement`, `availability`, `note`, `interview` or `result`.
- The export is `text/csv`, with the header row and the columns of the contract, one row per application, a value with a comma, a double quote or a line break wrapped in double quotes with inner quotes doubled. No CV, no note.
- Keep `server/src/config.js` as the only reader of `process.env`. No new dependency.
- Put the new routes where the other application routes are; if a file gets longer than 250 lines, move them to a file in `src/routes/` the way Long's routes are organised.

Done means: `npm test` in `server/` passes the new tests and the test `AUTH ignores claimed roles...`; no test of an earlier prompt turns red; `git status` shows only files in `server/src/`. Say in your answer which test needed which part of the code, and anything in the contract you had to interpret.

### Prompt T17 — lock the decision route after the schedule is confirmed (R7)

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md`, `docs/api/04-applications.md` (`POST /api/applications/:id/decision`, above all its 409 row and the sentence about a confirmed schedule), `docs/api/05-schedule.md` (`POST /api/campaigns/:id/schedule/confirm`, and how a confirmed schedule is stored: look in `server/schema/02-setup.sql` and in the code of Long's confirm route in `server/src/`), and the test `server/test/r7-confirm.test.js` (the test "R7 after confirmation a PUT of the campaign and a decision on an application answer 409"). Work only in `server/src/`.

Today that test fails at its last request: `POST /api/applications/A01/decision` after the confirmation answers 200, and the contract says 409 `CONFLICT` with the message "The schedule has been confirmed; decisions are locked." for an application of the same campaign.

Change only the decision route so that it answers that 409 when the schedule of the campaign of the application is confirmed. Use the stored state that Long's confirm route already writes; do not add a column, a table or a setting, and do not change Long's files except to import a helper from them, if that is the only way. If the contract or the schema does not make clear what "confirmed" is, or where the check must come in the order of the other checks of the route (401, 403, 404, 400, 409), stop and ask me.

Do not change any test or `docs/api/`. Do not touch the routes of the notes, the list or the export. The tests of R4 (the decision before the confirmation) must stay green.

Done means: `npm test` in `server/` passes "R7 after confirmation..."; no test that passed before turns red; the S4 tests of `assessments.test.js` may stay red (they wait for the interviewer view of an application); `git status` shows only files in `server/src/`. Say in your answer which stored value you read for "confirmed", and where in the order of the checks you put it.

### Prompt T18 — red tests for S4 (who may read an application, its CV and act on it)

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md`, `docs/api/04-applications.md` (`GET /api/applications/:id`, `GET /api/applications/:id/cv`, `POST /api/applications/:id/note`, `POST /api/applications/:id/decision`, `GET /api/applications/mine`), `docs/api/05-schedule.md` (the confirm route and how an interviewer is assigned to an application), `server/test/helpers.js`, and `server/test/assessments.test.js` (the two S4 tests at its end: they already cover int-comms on A01 and `GET /api/interviews/mine`; do not repeat them). Work only in `server/test/`.

Write tests only. Do not change code in `server/src/` or `docs/api/`, and do not change `helpers.js` (if you need a change, stop and tell me). Take every route, status, field and example from the contract; if it does not say what a test needs, stop and ask me. Each test name starts with `S4`. Each refusal is checked in the same test as the request that must succeed. Use `lockDb`, `resetDb`, `runSeed`, `startApi` as the other tests do, `APP_TODAY` `2026-11-18`, no `.skip`, `.only` or `todo`. The seed state is the one of the contract (A01 is Student A's application for `p-content`).

File `test/s4-ownership.test.js`:
- S4 studentB (another applicant) gets 403 on `GET /api/applications/A01` and on `GET /api/applications/A01/cv`; studentA gets 200 on both; the Executive gets 200 on both.
- S4 no token: `GET /api/applications/A01`, `GET /api/applications/A01/cv`, `POST /api/applications/A01/note` and `POST /api/applications/A01/decision` give 401; the Executive gets 200 on the first two.
- S4 an applicant and an interviewer cannot act as the Executive: studentA gets 403 on `POST /api/applications/A01/note` and `POST /api/applications/A01/decision`, on `GET /api/applications` and on `POST /api/campaigns/c-2026/schedule/confirm`; int-content gets 403 on the same; in the same test the Executive's note and decision on A01 succeed (use a decision that the contract allows and that does not break the next requests).
- S4 `GET /api/applications/mine` as studentA lists only studentA's applications (every item has `applicantId` `u-studenta`); studentB's list contains none of studentA's ids.
- S4 field filtering by role on `GET /api/applications/A01`: the Applicant answer has no `note`; the Interviewer answer (int-content, after a confirmed schedule built the way `assessments.test.js` does it, with its own helper in this file if you cannot import one) has none of `note`, `studentEmail`, `phone`, `availability`, `result`, and has the fields the contract lists; the Executive answer has `note` with the text of the contract example. Check the note text in the raw response text of every non-Executive request of the file, not only the key.
- S4 the CV answer is `application/pdf`, starts with `%PDF-`, and has the `Content-Disposition` of the contract; a CV of an application that does not exist gives 404 and an application id with SQL text gives 404.

The CV of a seeded application must be served as the contract says. If the tests need the seed to put a file somewhere that depends on `UPLOAD_DIR`, run the seed and the server with the same directory; if `helpers.js` cannot do that without a change, stop and tell me, and do not invent a way around it.

Done means: `npm test` in `server/` runs the new tests; the ones that need the CV of A01 or the interviewer view fail with an assertion message (none crashes, none is skipped); the ones that pass at once on the existing code may pass (say which, and why they can); `git status` shows only new files in `server/test/`. Say in your answer which route each test uses and which seeded data it relies on.

#### Clarification for T18 (2026-12-05)

Your block is right: the seed sets `cv_filename` to null and `runSeed()` cannot share `UPLOAD_DIR` with the server. The contract says the CV of a seeded application is served (for A01 as the Executive, its owner and the assigned interviewer), so the seed will write a small PDF per seeded application into `UPLOAD_DIR` in the next prompt (code, not tests). For the tests you may now make one additive change to `server/test/helpers.js`, and nothing else outside the new test file: `runSeed` accepts `{ env }` and passes it to the seed process the way `startApi` does with its `env`; `startApi` uses `env.UPLOAD_DIR` when the test gives one and creates its temporary directory as before when it does not. Every existing test must keep working without any change. In the tests, create one temporary directory, pass it as `UPLOAD_DIR` to both `runSeed` and `startApi`, and remove it at the end. The tests that need the CV file of a seeded application stay red until the seed is changed. Say in your answer exactly what you changed in `helpers.js`.

### Prompt T19 — code for S4: application detail by role, CV, seeded CVs (makes the S4 tests green)

Read `brief.md` (including the clarification for T18), `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md`, `docs/api/04-applications.md` (`GET /api/applications/:id`, `GET /api/applications/:id/cv`, and the seeded state A01–A24), `docs/api/05-schedule.md` (how an interviewer is assigned to an application), `server/schema/*.sql`, `server/src/seed/core.js`, and the tests `server/test/s4-ownership.test.js` and the two S4 tests at the end of `server/test/assessments.test.js`. Work only in `server/src/`.

Write the code that makes those tests pass. Do not change anything in `server/test/` or `docs/api/`. If a test and the contract disagree, or the contract does not say what the code must do, stop and ask me; never change a test to make it pass.

1. Seeded CVs. The seed (`server/src/seed/core.js`) writes one small valid PDF file (starts with `%PDF-`, a few hundred bytes, the same content is fine) per seeded application A01–A24 into `UPLOAD_DIR` (read through `src/config.js`, the only reader of `process.env`) and stores its file name in `cv_filename`. Use fixed names that cannot be guessed from the request text, such as `seed-<id>.pdf`; the random names of S5 are for uploads and stay as they are. Create the directory if it does not exist. The seed must still give the same state on an empty and on an already seeded database, and running it twice must not fail. Change the schema only if it is really needed; say so if you do.
2. `GET /api/applications/:id`. The checks come in the order of the contract: 401, then 404 for an id that is not an application, then 403. Who may see it: the Executive; the Applicant who owns it; the Interviewer who is assigned to it (take the assignment from the schedule data that Long's code stores, and say which table and column you read; if the contract does not make clear whether a draft schedule counts or only a confirmed one, stop and ask me). Build the answer for each role from a list of allowed fields written in the code (a list of the fields to include, not a copy of the full object from which fields are removed), exactly the fields of the contract for that role: the Executive gets all including `note`; the Applicant everything except `note`; the Interviewer only the fields that the contract lists, with `interview` only if the schedule is confirmed. The text of the note must not appear in any answer to an Applicant or an Interviewer.
3. `GET /api/applications/:id/cv`. Same order of checks and same people as the detail. Answer `application/pdf` with `Content-Disposition: attachment; filename="cv-<id>.pdf"`. The path is built only from the stored `cv_filename` and `UPLOAD_DIR`, never from a value of the request; a missing file or a null `cv_filename` is 404.
4. S4: every query and every path value goes into the SQL as a parameter. No role is read from the body, a header or an unknown claim.
5. Keep the routes `/export`, `/stats` and `/mine` before `/:id`. Do not change the list, the export, the decision or the note behaviour. No new dependency.

Done means: `npm test` in `server/` passes the new S4 tests and the two S4 tests of `assessments.test.js`; no test that passed before turns red; `git status` shows only files in `server/src/`. Say in your answer which test needed which part of the code, which stored value you read for the assignment of an interviewer, and anything in the contract you had to interpret.

#### Clarification for T19 (2026-12-05)

`npm test` shows that the test "R4 Executive and owner read the role-filtered A01 and A02 application views" now fails: the Executive answer has no `result` key (undefined instead of null). A field that the contract lists for a role must be in the answer for that role with the value null when it has no value, not left out. Fix the answer of `GET /api/applications/:id` for the Executive and for the Applicant so that every field that the contract lists for that role is present (`interview`, `result`, `assessment`, `resultPublished` for the Executive, as the first example of the contract; `interview` and `result` for the Applicant, as its example). Do this for the Interviewer only as far as the contract says: its `interview` is present only if the schedule is confirmed, and `note`, `studentEmail`, `phone`, `availability`, `result` stay out. Do not change a test or the contract. Re-run the whole suite: no test that passed before T19 may fail.

### Prompt T20 — red tests for R8 (results of the Executive, publication, the applicant's view, notifications)

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md`, `docs/api/04-applications.md` (the application object, `GET /api/applications/mine`, `GET /api/applications/:id`), `docs/api/05-schedule.md` (the sections "Set up the state for this file's examples" and "What the applicant sees once confirmed"), and the whole of `docs/api/06-assessments.md`: above all "Additions to the application object", "Set up the state for this file's examples", `PUT /api/applications/:id/result`, `POST /api/campaigns/:id/results/publish`, `GET /api/notifications`, and every example of them (take the text of a notification message from the examples, not from your own guess). Also read `server/test/helpers.js`, `server/test/r7-confirm.test.js` (how a test builds a confirmed schedule with two servers and two values of `APP_TODAY`) and `server/test/s4-ownership.test.js`. Work only in `server/test/`.

Write tests only. Do not write or change code in `server/src/` or `docs/api/`, and do not change `helpers.js` (if you need a change, stop and tell me). Take every route, status, field and message from the contract; if the contract does not say what a test needs, stop and ask me. Test names start with the rule id (`R8`, `S4`, `S1`). Each refusal is checked in the same test as the request that must succeed. Use `lockDb`, `resetDb`, `runSeed`, `startApi` like the other tests; build the state of the contract with requests through the API (shortlist, apply, generate, confirm) the way the files say, and use `APP_TODAY` `2026-11-10` only for the steps that need an open campaign and `2026-11-18` for the rest. Seeds must not be edited. No `.skip`, `.only`, `todo`. If a test needs an interviewer assessment, create it with the real route.

File `test/r8-results.test.js`:
- R8 recording: the Executive records `pass` for A01 and gets 200 with the Executive view (`result` `pass`, `resultPublished` false); the Executive may change it to `fail` and back before publication; the Applicant's `GET /api/applications/mine` and `GET /api/applications/A01` still show `result` null.
- R8 refusals of `PUT /api/applications/:id/result`: 400 `VALIDATION` for a missing and for a wrong `result`; 409 for an application that is not shortlisted; 409 when the schedule is not confirmed (use a state where it is not); 404 for an id that does not exist; the right request in the same test gets 200.
- R8 publication is refused with 409 while a shortlisted application has no recorded result, and the message names each of them (ids as in the contract example); nothing is published and the Applicant sees no result and no notification; after the Executive records the missing results, `POST /api/campaigns/c-2026/results/publish` gives 200 with `published` equal to the number of shortlisted applications; a second publication gives 409; `PUT .../result` after publication gives 409; an unknown campaign id gives 404.
- R8 after publication: the Applicant sees the recorded `result` in `GET /api/applications/mine` and in `GET /api/applications/<id>`; the Executive's view shows `resultPublished` true; the Interviewer's `GET /api/applications/A01` has no `result` key and no `note`; the Applicant's views never have `assessment` or `note`.
- R8 notifications: after publication Student A gets one notification per published result of Student A, newest first, each with `id`, `applicationId`, `message` and `createdAt`, the message naming the position and the result as the contract examples show; Student B gets none that belongs to Student A; before publication Student A's list is `{ "items": [] }`; the Executive and an Interviewer get 403, no token 401.

File `test/s4-results.test.js` (S4 and S1 of these routes):
- S4 Student A and Student B get 403 on `PUT /api/applications/A01/result` and on `POST /api/campaigns/c-2026/results/publish`; an Interviewer too; no token 401; the Executive's request in the same test gets 200 (use a state in which it may succeed).
- S4 Student B's `GET /api/notifications` never contains an `applicationId` of Student A, and the text of a notification of Student A appears in no answer to Student B.
- S1 SQL text (`' OR '1'='1` and `'; DROP TABLE users; --`) in the application id of `PUT /api/applications/:id/result` and in the campaign id of `POST /api/campaigns/:id/results/publish` gives 404, never 200, never 500; SQL text as the value of `result` gives 400; afterwards the user and application tables are intact and the Executive's list still has `total` 25 (or the number of applications of the state you built; say which).

Done means: `npm test` in `server/` runs the new tests; they fail with an assertion message (none crashes, none is skipped); the ones that pass at once on the existing code may pass (say which and why); `git status` shows only new files in `server/test/`; `git --no-pager diff --stat -- server/src docs/api server/test/helpers.js` is empty. Say in your answer which route each test uses and how each test builds its state.

### Prompt T21 — code for R8: record a result, publish the results, notifications

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md`, `docs/api/04-applications.md`, `docs/api/05-schedule.md`, the whole of `docs/api/06-assessments.md` (above all `PUT /api/applications/:id/result`, `POST /api/campaigns/:id/results/publish`, `GET /api/notifications` and their examples), `server/schema/*.sql`, `server/src/seed/*.js`, and the tests `server/test/r8-results.test.js`, `server/test/s4-results.test.js` and the earlier tests that use the application views. Work only in `server/src/` and, if a table or column is really needed, in a new file `server/schema/03-results.sql`.

Write the code that makes those tests pass. Do not change anything in `server/test/` or `docs/api/`, and do not edit the existing schema files or the seed (if a seed change looks necessary, stop and tell me). If a test and the contract disagree or the contract does not say what the code must do, stop and ask me; never change a test to make it pass.

Rules:
1. Storage. Reuse what the schema already has for a result of an application. If something is missing (a column for the recorded result, a flag or a date for publication, a table for notifications), add it in `server/schema/03-results.sql`, written like the other schema files, so that applying the schemas twice and on a seeded database gives the same state. Say in your answer what you added and why.
2. `PUT /api/applications/:id/result`: Executive only; `result` is `pass` or `fail` (400 `VALIDATION` otherwise, with `error.fields`); the application must be shortlisted, the campaign's schedule must be confirmed, and results must not be published (409 `CONFLICT`, each with its own message as the contract tells); unknown id is 404. Put the checks in the order that the tests and the contract show; answer 200 with the Executive view of the application, which has `result` set and `resultPublished` false.
3. `POST /api/campaigns/:id/results/publish`: Executive only; 404 for an unknown campaign; 409 when a shortlisted application has no recorded result, with a message that names each one like the contract example ("Results are missing for shortlisted applications A01, A02, A25."), or when results are already published; otherwise publish all in one database transaction, create one notification per published result in the same transaction, and answer `{ "campaignId": ..., "published": <number> }`. Two requests at the same moment must not publish twice or create duplicate notifications (use a lock on the campaign row or a check inside the transaction).
4. `GET /api/notifications`: Applicant only (403 for another role); only the caller's notifications, newest first; each item has `id`, `applicationId`, `message`, `createdAt`; the message names the position and the result as the examples of the contract show.
5. The application views: the Executive view has `result` (the recorded one or null) and `resultPublished`; the Applicant's views (`GET /api/applications/:id` and `GET /api/applications/mine`) show `result` only after publication and null before; the Interviewer's view never has `result` or `note`; the Applicant never sees `assessment` or `note`. A field that the contract lists for a role is present, null when empty. Do not change anything else in these views.
6. S1 and S4: every value goes into SQL as a parameter; no role is read from the request.
7. `src/config.js` stays the only reader of `process.env`; no new dependency.

Done means: `npm test` in `server/` passes the new tests, and no test that passed before turns red; `git status` shows only files in `server/src/` and, if needed, `server/schema/03-results.sql`; `git --no-pager diff --stat -- server/test docs/api server/src/seed` is empty. Say in your answer which test needed which part of the code, what you added to the schema, and anything in the contract you had to interpret.

### Prompt T22 — fix the setup defects of the T20 tests (tests only)

Read `brief.md` (Prompts T20 and T21), `docs/api/README.md` (the order of checks: 401, then 403, 404, 400, 409 as the README and the contract say), `docs/api/06-assessments.md`, `server/test/helpers.js`, `server/test/r8-results.test.js` and `server/test/s4-results.test.js`. Work only in those two test files.

While writing the code of T21 the assistant found a defect in the T20 tests: `r8-results.test.js` calls `const { api, executive } = await freshApi(t);` but `freshApi()` returns only `{ api, env, uploadDirectory }`, so `executive` is `undefined`, the request goes out without a token, the server answers 401, and the test expects 400. The tests are red for a wrong reason.

1. Fix that defect: the tests that need the Executive's token get a real token (sign in with the helper the other tests use). Do not change any expected status, field or message, do not weaken an assertion, do not delete a test, and do not make a refusal test depend on the order of checks that the contract does not give.
2. Audit every test of the two files for the same kind of defect: an undefined token or id, a helper that returns something other than what the test reads, a state that the test does not really build, an expectation that cannot hold even for a correct implementation of the contract. For each test, check the first failing assertion against the contract.
3. Do not change `server/src/`, `docs/api/`, `helpers.js` or the seed.

Done means: `npm test` in `server/` runs both files; every test in them fails at an assertion about the behaviour that is still missing (for example `404 !== 200` on a route that does not exist yet), none because of a missing token, an undefined value, a crash or a wrong helper; none is skipped. In your answer give a table: each test, its first failing assertion message, and why that failure comes from the missing code and not from the test. List every defect you fixed. `git status` shows only the two test files changed, and `git --no-pager diff --stat -- server/src docs/api server/test/helpers.js` is empty.

### Prompt T23 — red tests for PUT /api/campaigns/:id on a published campaign (R1)

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md` (above all the `APP_TODAY` line in its Changes), `docs/api/02-campaigns.md` (the section `PUT /api/campaigns/:id`, its error table and every example of it), `docs/api/05-schedule.md` (the section "Closing applications"), `docs/api/04-applications.md` (the 409 of `POST /api/applications` for a closed campaign), `server/test/helpers.js`, `server/test/r1-campaign.test.js` and `server/test/r7-confirm.test.js`. Work only in `server/test/`.

Write tests only, in a new file `test/r1-published-campaign.test.js`. Do not change `server/src/`, `docs/api/` or `helpers.js`; if you need a change, stop and tell me. Take every status, field and message from the contract; if it does not say what a test needs, stop and ask me. Test names start with `R1`. Each refusal is in the same test as a request that must succeed. Use `lockDb`, `resetDb`, `runSeed`, `startApi` like the other tests. Use `APP_TODAY` `2026-11-14` in these tests (the seeded campaign `c-2026` runs 2026-11-02 to 2026-11-15 and is open on that day; it is closed on that day once `closesAt` is 2026-11-14T00:00:00+07:00). Seeds must not be edited. No `.skip`, `.only`, `todo`.

The code today answers 409 `CONFLICT` ("Campaign c-2026 cannot be changed.") to every PUT on a published campaign, which is wrong: the contract allows adding positions, increasing a quota and changing `closesAt`, and says what is refused with which status. Write:
- R1 closing early: with `APP_TODAY` 2026-11-14, `GET /api/campaigns/current` has `acceptingApplications` true and Student A can still apply (use a position and applicant that the contract allows); the Executive sends `PUT /api/campaigns/c-2026` with the body of the contract example (every field as the seed has it, `closesAt` 2026-11-14T00:00:00+07:00) and gets 200 with `closesAt` changed, `status` `published`, `acceptingApplications` false; then `GET /api/campaigns/current` shows the same, and an application is refused with 409 `CONFLICT` and the message of the contract.
- R1 adding a position and increasing a quota on a published campaign each give 200 and the saved campaign shows the new position (or the new quota) with the other positions unchanged.
- R1 a change outside the allowed ones (a different `name`, a lower quota, a different `title` of a position) gives 400 `VALIDATION` with `error.fields` naming the field, and nothing is saved (read the campaign back); the allowed change of `closesAt` in the same test gives 200.
- R1 removing a position that has applications gives 409 `CONFLICT` with a message as the contract example shows, and nothing is saved.
- R1 a student gets 403 and no token 401 on the PUT of a published campaign, an unknown campaign id gives 404; the Executive's allowed change in the same test gives 200.
Do not test the removal of a position without applications (the contract does not say it clearly): if you think it matters, list it as a question in your answer. Do not repeat the lock after confirmation, which `r7-confirm.test.js` covers.

Done means: `npm test` in `server/` runs the new file; every test in it fails at an assertion about the missing behaviour (for example `409 !== 200`), none because of a missing token, an undefined value or a crash; none is skipped; `git status` shows only the new file in `server/test/`; `git --no-pager diff --stat -- server/src docs/api server/test/helpers.js` is empty. In your answer give a table: each test, its first failing assertion message, and why that failure comes from the missing code and not from the test; and say which request each test sends.

### Prompt T24 — code for PUT /api/campaigns/:id on a published campaign (R1)

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md`, `docs/api/02-campaigns.md` (the section `PUT /api/campaigns/:id`, its error table and every example), `docs/api/05-schedule.md` (the section "Closing applications"), `server/src/app.js` (the function `replaceCampaign` and the code that decides `acceptingApplications` from `APP_TODAY`), `server/schema/*.sql`, and the tests `server/test/r1-published-campaign.test.js`, `server/test/r1-campaign.test.js` and `server/test/r7-confirm.test.js`. Work only in `server/src/`.

Write the code that makes the new tests pass. Do not change `server/test/` or `docs/api/`, or the seed. If a test and the contract disagree, or the contract does not say what the code must do (for example the removal of a position without applications), stop and ask me; never change a test to make it pass.

Rules:
1. A draft is replaced as it is today; do not change that behaviour (the existing tests of the draft stay green).
2. On a published campaign the only allowed changes are: adding positions, increasing a quota, and changing `closesAt` to a later or an earlier time. Compare the body with the stored campaign: `name`, `club`, `description`, `instructions`, `opensAt`, and for each existing position its `department`, `title`, `description` and `requirements` must be the same as stored (compare the dates as instants, not as strings: the stored value and the body may write the same time with different offsets), a quota must not be lower. Any other difference is 400 `VALIDATION` with `error.fields` naming each field; nothing is saved. `id`, `status` and `acceptingApplications` are never accepted from the body, as the contract says.
3. Removing a position that has applications is 409 `CONFLICT` with the message of the contract example ("Position p-content cannot be removed because it has applications." for that position); nothing is saved. If a position without applications is removed, do what the contract says; if it does not say, stop and ask me.
4. If the schedule of the campaign is confirmed, the campaign is locked: 409 `CONFLICT`, as before; keep the test of `r7-confirm.test.js` green. Put this check where the contract and the tests show; if the order of the checks is not clear, stop and ask me.
5. All the writes of one accepted PUT are in one database transaction (the change of `closesAt`, the added positions and the raised quotas): a refused request saves nothing, and two requests at the same moment must not leave a half-saved campaign.
6. After an accepted PUT the answer is the saved campaign object, and `acceptingApplications` follows `APP_TODAY` and the new `closesAt` as it does today (do not change that rule).
7. S1: every value goes into SQL as a parameter. `src/config.js` stays the only reader of `process.env`. No new dependency.

Done means: `npm test` in `server/` passes the five new tests and no test that passed before turns red (above all the tests of R1 for drafts, of R2 and R3 for applying, and of R7); `git status` shows only files in `server/src/`; `git --no-pager diff --stat -- server/test docs/api server/src/seed` is empty. Say in your answer which test needed which part of the code, and anything in the contract you had to interpret.

### Prompt T25 — red tests for B5 (an Applicant marks a notification as read)

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md`, `docs/api/06-assessments.md` (the sections `GET /api/notifications` and `PATCH /api/notifications/:id/read`, and their examples, which changed today), `server/test/helpers.js`, `server/test/r8-results.test.js` and `server/test/s4-results.test.js`. Work only in `server/test/`.

Write tests only. Do not change `server/src/`, `docs/api/` or `helpers.js` (if you need a change, stop and tell me). Take every route, status and field from the contract; if it does not say what a test needs, stop and ask me. Test names start with `B5`, `S4` or `S1`. Each refusal is in the same test as a request that must succeed. Use `lockDb`, `resetDb`, `runSeed`, `startApi`; build the state (shortlisted applications, a confirmed schedule, recorded and published results) through the API the way `r8-results.test.js` does. Seeds must not be edited. No `.skip`, `.only`, `todo`.

The contract changed: each item of `GET /api/notifications` now has `read` (false until marked). The existing assertions in `r8-results.test.js` that list the exact keys of a notification must be updated to the new list, and only those assertions; say in your answer which ones you changed.

New file `test/b5-notification-read.test.js`:
- B5 after publication every notification of Student A has `read` false; Student A marks the first one with `PATCH /api/notifications/:id/read` and gets 200 with the notification object (`read` true, the other fields as in the list); `GET /api/notifications` then shows that one `read` true and the others false; the same PATCH again gives 200 and the same object.
- S4 Student B (another Applicant) gets 403 on Student A's notification and it stays unread when Student A reads the list; the Executive and an Interviewer get 403; no token gives 401; an id that does not exist gives 404; Student A's request in the same test gives 200.
- S1 SQL text (`' OR '1'='1` and `'; DROP TABLE users; --`) as the notification id (URL-encoded) gives 404, never 200 and never 500; afterwards the tables are intact and Student A's list still has the same notifications.

Done means: `npm test` in `server/` runs the new file and the changed assertions; the new tests fail at an assertion about the missing behaviour (not a missing token, an undefined value or a crash), none is skipped; `git status` shows only the new file and `r8-results.test.js` in `server/test/`; `git --no-pager diff --stat -- server/src docs/api server/test/helpers.js` is empty. In your answer give a table: each test, its first failing assertion message, and why the failure comes from the missing code and not from the test.

### Prompt T26 — code for B5 (an Applicant marks a notification as read)

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/README.md`, `docs/api/06-assessments.md` (the sections `GET /api/notifications` and `PATCH /api/notifications/:id/read`), `server/schema/*.sql`, `server/src/` (the routes of the notifications) and the tests `server/test/b5-notification-read.test.js` and `server/test/r8-results.test.js`. Work only in `server/src/` and a new schema file.

Write the code that makes the tests pass. Do not change `server/test/` or `docs/api/`, or the existing schema files or the seed. If a test and the contract disagree, or the contract does not say what the code must do, stop and ask me.

Rules: store the read state in a new file `server/schema/04-notifications-read.sql` (written like the other schema files, so that applying the schemas twice and on a seeded database gives the same state; a new notifications are unread); `GET /api/notifications` shows `read` for each item; `PATCH /api/notifications/:id/read` is for an Applicant only, for the caller's own notification, answers 200 with the notification object (`read` true), is the same on a second call, 401 without a token, 403 for another role or another Applicant's notification, 404 for an unknown id; the order of the checks is the one of the contract and the tests; the notification objects are built from a list of fields written in the code, with every listed field present. Every value goes into SQL as a parameter; `src/config.js` stays the only reader of `process.env`; no new dependency; nothing else changes.

Done means: `npm test` in `server/` passes the new tests and no test that passed before turns red; `git status` shows only files in `server/src/` and the new schema file; `git --no-pager diff --stat -- server/test docs/api server/src/seed` is empty. Say in your answer which test needed which part of the code and anything you interpreted.

### Prompt T27 — tests: the server starts from `.env.example` the way the grader starts it

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `server/.env.example`, `server/src/config.js`, `server/test/helpers.js` and the existing S2 test (the one called "S2 server refuses missing secrets and the example has placeholders only"). Work only in `server/test/`.

The grader copies `server/.env.example` to `server/.env`, sets only `PORT`, `DATABASE_URL` and `JWT_SECRET`, and keeps the example's value of every other variable. Write the tests of that rule first; do not change `server/src/`, `server/.env.example`, `docs/api/` or the seed. If a test and the contract disagree, or something here is not clear, stop and ask me.

Add `server/test/s2-env-example-start.test.js` with these tests (names in English, starting with `S2 `): (1) every variable in `.env.example` except `JWT_SECRET` and `DATABASE_URL` has a real value, not `<...>` and not empty; `JWT_SECRET` and `DATABASE_URL` stay `<...>` placeholders; (2) `APP_TODAY` in `.env.example` is exactly `2026-11-14`; (3) start `node src/server.js` directly with `child_process.spawn` and a child environment made only of the values in `.env.example`, then `PORT`, `DATABASE_URL` (the `_test` database) and `JWT_SECRET` (a random long value) overridden, plus `PATH` and nothing else — not through `startApi`, so no helper default hides a bad value; seed the test database with the same environment first; the server must answer `GET /api/campaigns/current` with 200 and `acceptingApplications` true within 10 seconds, and the test stops the child in a `finally`.

Change the existing S2 test minimally: where it requires every variable to be a placeholder, require it only for `JWT_SECRET` and `DATABASE_URL`; keep every other assertion of it. Say in your answer exactly which lines you changed and why (the rule above is the reason).

Done means: only `server/test/` changed; `git --no-pager diff --stat -- server/src server/.env.example docs/api server/src/seed` is empty; run only the new file and the S2 file: the new tests are red, and say for each one the first failing assertion (tests 1 and 2 on a placeholder value, test 3 on the server stopping with a message that names `BCRYPT_ROUNDS` or an invalid `APP_TODAY`), and say whether any of them failed for another reason (a missing token, a database error, a port in use).

### Prompt T28 — code: real values in `.env.example` for every variable that is not a secret

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `server/.env.example`, `server/src/config.js`, the code that uses `UPLOAD_DIR`, `.gitignore` and `server/.gitignore`, and the tests `server/test/s2-env-example-start.test.js` and the S2 test. Work only in `server/.env.example`, `.gitignore` or `server/.gitignore`, and `server/src/` where listed below.

Make the tests pass. Do not change `server/test/`, `docs/api/`, the seed or the validation in `src/config.js` (the check of `BCRYPT_ROUNDS` stays as it is). If a test and the contract disagree, or something here is not clear, stop and ask me.

Rules: `.env.example` keeps its comments and gives these values: `PORT=3001`, `DATABASE_URL=<database-url>`, `JWT_SECRET=<jwt-secret>`, `UPLOAD_DIR=./uploads`, `APP_TODAY=2026-11-14`, `CORS_ORIGIN=http://localhost:5173`, `BCRYPT_ROUNDS=12`; only the two secrets stay placeholders. `uploads/` inside `server/` is ignored by Git. The server creates the `UPLOAD_DIR` folder (and its parents) when it starts if it does not exist, in `src/` only if the code does not already do it; `src/config.js` stays the only reader of `process.env`; no new dependency; nothing else changes.

Done means: `npm test` in `server/` passes the new tests and the S2 test and no test that passed before turns red; I send `tests`, `pass`, `fail` and `duration_ms` before and after; `git status` shows only the files above; `git --no-pager diff --stat -- server/test docs/api server/src/seed` is empty. Say in your answer which test needed which change and anything you interpreted.

### Prompt T29 — formatter gate (Prettier), configuration only

Read `brief.md`, `CLAUDE.md`, `server/package.json`, `client/package.json` and `.gitignore`. Work only in these new files at the repository root: `package.json`, `package-lock.json`, `.prettierrc.json`, `.prettierignore`; edit `.gitignore` only if `node_modules/` is not ignored.

Write the configuration of a formatter check; do not format any file and do not change `server/`, `client/`, `docs/` or any source or test file. If something here is not clear, stop and ask me.

Rules: the root `package.json` is private, has `"engines": {"node": ">=22"}`, and devDependency `prettier` with an exact version (no `^`) that was released at least two weeks ago; check with `npm view prettier time` and `npm view prettier scripts` that it has no install script. Scripts: `format:check` runs `prettier --check` and `format` runs `prettier --write`, both on exactly `server/src`, `server/test`, `client/src` and `tools` (js, jsx, mjs). The config is `singleQuote: true`, `semi: true`, `trailingComma: "none"`, `printWidth: 180`, which fits the existing style. `.prettierignore` lists `client/dist`, `node_modules`, `server/uploads` and `mock`. `npm ci --ignore-scripts` at the root must work from the lock file. No other tool and no other dependency.

Done means: `npm ci --ignore-scripts` succeeds at the root; `npm run format:check` exits with a non-zero code now and lists the files that need formatting (this is expected; tell me how many); `git status` shows only the files above; `git --no-pager diff --stat -- server client docs tools` is empty. Say in your answer the exact Prettier version and anything you interpreted.

### Prompt T30 — linter gate (ESLint), configuration only

Read `brief.md`, `CLAUDE.md`, the root `package.json` from T29, `server/package.json` and `client/package.json`. Work only in the root `package.json`, `package-lock.json` and a new `eslint.config.js`.

Write the configuration of a linter; do not change any source or test file, `server/`, `client/` or `docs/`, and do not format anything. If something here is not clear, stop and ask me.

Rules: devDependencies `eslint`, `@eslint/js`, `globals` and `eslint-plugin-react`, each with an exact version released at least two weeks ago and with no install script (check with `npm view <name> scripts`). Flat config: `@eslint/js` recommended for every file; Node globals for `server/` and `tools/`, ECMAScript modules; browser globals and JSX for `client/src`, with the rule `react/jsx-uses-vars` as an error so that components used only in JSX are not reported as unused. Ignore `client/dist`, `node_modules`, `server/uploads` and `mock`. No rule is turned off, no `eslint-disable` comment, no rule set to `warn` to hide a problem. Script `lint` runs `eslint server/src server/test client/src tools`. The config file is written in the style of `.prettierrc.json` (single quotes, semicolons). `npm ci --ignore-scripts` at the root must still work.

Done means: `npm ci --ignore-scripts` succeeds; `npm run lint` runs and shows its real result now (I expect errors in the existing code; tell me the count by rule and by file, and do not fix any); `npm run format:check` still shows the same result as after T29 for the source files (the config file `eslint.config.js` is not in its scope); `git status` shows only the files above; `git --no-pager diff --stat -- server client docs tools` is empty. Say in your answer the exact versions and anything you interpreted.

### Prompt T31 — CI workflow that runs the three gates

Read `brief.md`, `CLAUDE.md`, the root `package.json`, `server/package.json`, `server/.env.example` and `server/test/helpers.js`. Work only in a new `.github/workflows/ci.yml` and the root `package.json` (the script `test` only).

Write the CI. Do not change `server/`, `client/`, `docs/` or any test. If something here is not clear, stop and ask me.

Rules: the root `package.json` gets the script `"test": "npm --prefix server test"`. The workflow runs on every push and every pull request, with `permissions: contents: read`, and has three separate jobs named `format`, `lint` and `test`, each on `ubuntu-latest` with `timeout-minutes: 10`, `actions/checkout@v4` and `actions/setup-node@v4` with Node 22 and npm cache. Jobs `format` and `lint` run `npm ci --ignore-scripts` at the root and then exactly `npm run format:check` and `npm run lint`. Job `test` has a `postgres:17` service with `POSTGRES_USER=postgres`, `POSTGRES_PASSWORD=postgres`, `POSTGRES_DB=clubflow_test` and a health check, runs `npm ci --ignore-scripts --prefix server`, then exactly `npm test` at the root. The job `test` sets `DATABASE_URL=postgres://postgres:postgres@localhost:5432/clubflow_test` and creates `JWT_SECRET` in a step with `openssl rand -hex 32` written to `$GITHUB_ENV`; no secret value and no JWT key is written in the file. No `continue-on-error`, no `|| true`, no step that cannot fail. The commands are the same as the ones I will write in `HARNESS.md`.

Done means: the file is valid YAML (check with a YAML parser); `git status` shows only the two files above; `git --no-pager diff --stat -- server client docs` is empty; `npm test` at the root still runs the server tests (say the first lines). Say in your answer which line of the workflow runs which gate and anything you interpreted.

### Prompt T32 — fix the 11 ESLint errors without weakening the gate

Read `brief.md`, `CLAUDE.md`, `eslint.config.js`, the root `package.json`, and the files named in the errors of `npm run lint`: `client/src/pages/ApplicationsPage.jsx`, `server/src/app.js`, `server/src/routes/applications.js`, `server/src/routes/schedule.js`, `server/src/seed/core.js`, `server/test/auth.test.js` and `server/test/r2-open.test.js`. Work only in those files and in `eslint.config.js`.

Make `npm run lint` pass. Never turn a rule off, never lower a rule to a warning, never add an `eslint-disable` comment, and never change what a test checks (no assertion, expected value, test name or tested data changes). If an error cannot be fixed without changing behavior or the meaning of a test, stop and ask me.

Fix in this order. (1) Delete the existing `eslint-disable` comment for `react-hooks/exhaustive-deps` in `ApplicationsPage.jsx`; that plugin is not configured, so the comment does nothing. (2) The only allowed change of the lint configuration is two options of `no-unused-vars` in `eslint.config.js`: `argsIgnorePattern: '^_'` (Express recognizes an error handler by its four parameters, so the unused `_next` in `app.js` must stay) and `ignoreRestSiblings: true`, and only if the unused names in the two test files are siblings of a rest element; keep every other option as it is. (3) Fix the rest in the code with no change of behavior: remove the unused import `isScheduleConfirmed`; remove the unused variable `campaign` in `schedule.js` but keep the call that produces it if the call can throw or has an effect; replace the assignment to the `catch` parameter in `applications.js` with a new variable; remove or restructure the unused `id` and `_departmentName` in `seed/core.js`; in the tests, remove an unused name only if it is not an assertion. The seed must give the same data as before.

Done means: `npm run lint` exits with 0; `npm run format:check` exits with 0 (run `npm run format` only on the files you changed); `npm test` at the root still shows 129 tests with 0 failures; `git status` shows only the files above; `git --no-pager diff -- server/test` shows no changed assertion; I send `git --no-pager diff --stat` and the list of lines you changed in `eslint.config.js`. Say in your answer, for each of the 11 errors, how you fixed it and anything you interpreted.

### Prompt T33 — rules file: the three gates and the rule against weakening them

Read `brief.md`, `CLAUDE.md`, the root `package.json`, `eslint.config.js`, `.prettierrc.json` and `.github/workflows/ci.yml`. Work only in `CLAUDE.md`.

Add the gates to the rules file; change nothing else in it. If a command named below does not exist in the files you read, or a line here is not clear, stop and ask me.

Changes. (1) Change the title on line 1 to `# CLAUDE.md — rules for the assistant (PA#3 front end, PA#4 server, PA#5 gates)`. (2) After the `## Server (PA#4)` section and before its `Never:` list, nothing moves; add a new section `## Gates (PA#5)` at the end of the file, after the `Never:` list of the server, with exactly this content:

```
## Gates (PA#5)

Three gates, one command each from the repository root; CI (`.github/workflows/ci.yml`, one job each) runs the same commands on every push.
- Formatter: `npm run format:check` (Prettier; `npm run format` writes the fix).
- Linter: `npm run lint` (ESLint, flat config in `eslint.config.js`).
- Tests: `npm test` (the `server/` tests with node:test; needs PostgreSQL 17 and a database whose name ends with `_test` in DATABASE_URL).
Fresh copy: `npm ci --ignore-scripts` at the root and in `server/`.
Done for the server means: the three gates pass, `npm run seed` then `npm start` answer, and `node tools/contract-check.mjs --base http://localhost:3001 --repo . --only <file>` shows no FAIL for each `docs/api/` file you touched, on a fresh seed with APP_TODAY=2026-11-14.
Before you say a task is done, run the three gates and report each exit code. A failing gate means the task is not done.
Never make a gate pass by weakening it: no `eslint-disable` comment, no rule turned off or lowered to a warning, no `.skip`, no deleted or loosened assertion, no CI step that cannot fail. If a rule option must change, change one option and put the reason in the commit message and in `HARNESS.md`.
```

Done means: `git status` shows only `CLAUDE.md`; `git --no-pager diff -- CLAUDE.md` shows only the new title line and the new section; every script named in the new section exists in the root `package.json`. Say in your answer anything you interpreted.

### Prompt T34 — rules file: four lines from incidents

Read `brief.md`, `CLAUDE.md`, `server/package.json`, `server/.env.example`, `server/src/config.js` and `server/test/helpers.js`. Work only in `CLAUDE.md`.

Add four lines to the `Never:` list of the `## Server (PA#4)` section; change nothing else. If a statement below is not true in the files you read, or a line here is not clear, stop and ask me.

Add these lines at the end of that `Never:` list, in this order, with this wording:
- change a dependency without committing `server/package.json` and `server/package-lock.json` together; run `rm -rf node_modules && npm ci --ignore-scripts` in `server/` before the commit (CI run #1 failed: multer 2.0.2 in package.json, 2.5.0 in the lock file);
- leave a placeholder (`<...>`) in `server/.env.example` for a variable that is not a secret: only JWT_SECRET and DATABASE_URL are placeholders, every other variable has a real value, because the server must start from `.env.example` with only PORT, DATABASE_URL and JWT_SECRET set (test `s2-env-example-start.test.js`);
- commit a red test before you have read its first failing assertion: it must fail on the rule, not on a missing token, a missing database or a wrong environment;
- let `npm test` grow past 150 seconds on a laptop (the grader stops at 5 minutes): tests hash passwords with a low cost through the helpers, production keeps the default of 12.

Before you write the last line, check in `server/src/config.js` and `server/test/helpers.js` that the default cost is 12 in production and that the tests use a lower one; if the files say otherwise, write what they say and tell me.

Done means: `git status` shows only `CLAUDE.md`; `git --no-pager diff -- CLAUDE.md` shows only the four added lines; the file name `s2-env-example-start.test.js` exists in `server/test/`. Say in your answer anything you interpreted.

### Prompt T35 — HARNESS.md sections 1–4 and 7

Read `brief.md`, `CLAUDE.md`, `AI-LOG.md`, `.github/workflows/ci.yml`, the root `package.json`, `eslint.config.js`, `.prettierrc.json`, `server/.env.example`, and run `git log --format="%h %ad %an %s" --date=short` for the whole history, for `CLAUDE.md` (`git log --follow -p -- CLAUDE.md`) and for the files of the gates. Work only in a new `HARNESS.md` at the repository root, written in English.

Write sections 1, 2, 3, 4 and 7 and nothing else. Sections 5 and 6 are Long's: add only the headings `## 5. Self-review` and `## 6. Human gates`, each with one line under it, `Written by Đào Duy Long`. Use only commits and runs that exist in the history, with their real hashes; do not invent a hash, a date or a run. If something you need is not in the files, or two sources disagree, stop and ask me.

Contents. 1 Team: Đào Duy Long 24127443 and Nguyễn Hữu Tường 24127584 (class 24KTPM1, CSC13008), and the parts each worked on: for the client take it from `FRONTEND.md`/`AI-LOG.md` (Tường: Applicant, sign-in, campaign, applications, results; Long: setup, schedule, assessments); for the server take it from the authors and files in `git log`. 2 The gates: a table with one row per gate (formatter, linter, tests) and the columns what it checks, tool, command from the repository root, where it runs (CI job name; say plainly that there is no pre-commit hook), the commit that added it, and one run or commit where it went red, with its hash: the formatter and linter went red in CI run #1 (commit `cc39e39`) and green in `839ddf7` (formatter) and `dc65140` (linter); for the tests give a real red-test commit from the history (for example the `test: ... (red)` commits of T27) and say that CI run #1 failed in the test job at `npm ci` (multer 2.0.2 in package.json, 2.5.0 in the lock file) and was green in `0179013`; check each hash with `git show --stat`. 3 How to run them: from a fresh copy, `npm ci --ignore-scripts` at the root and in `server/`, PostgreSQL 17 with a `clubflow_test` database, the variables from `server/.env.example` (DATABASE_URL and JWT_SECRET to set, the rest keep the example value), then the three gate commands; the link `https://github.com/nhtuong2006/clubflow/actions`. 4 Rules file timeline: one row per commit of `CLAUDE.md` (six rows): date, commit, the line added, changed or removed, and what made the change: an incident, an AI-LOG entry (name its heading and date) or a team decision; find the AI-LOG entry of that date and name it, and if none exists write `team decision`, never an invented entry. 7 What we would change: one paragraph: the gate to set up first on the next project is a CI job that runs `npm ci --ignore-scripts` and the tests on every push from the first commit, because the multer mismatch lived in the history from 3 December until CI run #1 on 6 December without anyone seeing it; say why.

Done means: `git status` shows only `HARNESS.md`; every commit hash in the file is shown by `git show --stat <hash>`; the six rows of section 4 match the six lines of `git log --follow -- CLAUDE.md`; no `TODO` or `TBD` in the file. Say in your answer which statements you could not verify and anything you interpreted.

### Prompt T36 — red tests: generate uses the date, the window and the earliest slot (R5, F8)

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/05-schedule.md` (the section of `POST /api/campaigns/:id/schedule/generate`), `server/test/r5-schedule.test.js` and `server/test/helpers.js`. Work only in a new file `server/test/r5-window.test.js`.

Write tests only. Do not change `server/src/`, `docs/api/`, `helpers.js` or any existing test. Use the same setup as `r5-schedule.test.js` (slots 09:00, 09:20 and 09:40 on 2026-11-20, 20 minutes). If the contract is not clear, stop and ask me.

Tests, each with a request that succeeds next to the one that must differ:
1. A01 is proposed for 09:00-10:00; for 14:00-17:00 on the same day it is `unassigned`, with a reason, and `start`, `end` and `room` are null.
2. A01 is `unassigned` in the same way when `date` is 2026-11-21.
3. With `windowStart` 09:20, A01 starts at 09:20 and not at 09:00.
4. A01 and A03 are both proposed for 09:00-09:40; for 09:00-09:39 one is proposed and one is `unassigned`, because a slot must end inside the window.
5. Earliest slot first: two interviewers cover p-content, u-int-comms only at 09:20 and u-int-content only at 09:00. A01 gets 09:00 with u-int-content.

Done means: the five tests fail on an assertion about the rule, not on a token, the database or a wrong setup; no other test changes; `npm run format:check` and `npm run lint` exit with 0; `git status` shows only the new file. List the first failing assertion of each test in your answer.

### Prompt T37 — code: generate uses the date, the window and the earliest slot (R5, F8)

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/05-schedule.md` (the section of `POST /api/campaigns/:id/schedule/generate`), `server/test/r5-window.test.js`, `server/test/r5-schedule.test.js` and the generate route in `server/src/routes/schedule.js`. Work only in `server/src/routes/schedule.js`, and only in the generate route and small helpers it needs.

Write the code that makes the five tests of `r5-window.test.js` pass. Do not change `server/test/`, `docs/api/`, the seed or the other routes. If a test and the contract disagree, stop and ask me.

Rules:
1. Use only slots that start at or after `windowStart` and end at or before `windowEnd` on `date`, in Vietnam time (UTC+7). Compare instants, not strings: a stored slot may use another offset.
2. Take applications by `submittedAt`, then by id. For each one, try the slots from the earliest; within a slot, take the first free interviewer who covers the position, then the first free room. Interviewers and rooms come from the queries in a fixed order (`ORDER BY`).
3. Keep the rest as it is: an applicant may still land on two overlapping slots and `recomputeEntryStatuses` marks both as Conflict; an entry that cannot be placed keeps its reason text and its interviewer; the answer shape does not change.
4. Every value goes into SQL as a parameter. No new dependency.

Done means: `npm test` passes with no test that passed before turning red; `npm run format:check` and `npm run lint` exit with 0; `git status` shows only `server/src/routes/schedule.js`; `git --no-pager diff --stat -- server/test docs/api` is empty. Explain in your answer, for each of the five tests, which lines make it pass.

### Prompt T38 — red tests: a draft position may have no department (R1, F3)

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/02-campaigns.md` (POST, PUT and publish), `server/test/r1-campaign.test.js` and `server/test/helpers.js`. Work only in a new file `server/test/r1-draft-position.test.js`.

Write tests only. Do not change `server/src/`, `server/schema/`, `docs/api/`, `helpers.js` or any existing test. The contract says that position fields are optional while a campaign is a draft, but the server answers 500 when a position has no department. If the contract is not clear, stop and ask me.

Write exactly three tests:
1. `POST /api/campaigns` with a name and one position that has only an `id` answers 201, and the position comes back with `department`, `title`, `quota`, `description` and `requirements` null.
2. `PUT /api/campaigns/:id` on a draft, with one position that has a title but no department, answers 200 and keeps the title; the department is null.
3. Publishing a draft whose position has only an `id` answers 400 `VALIDATION` with a message for each of the five position fields (keys such as `positions[0].department`) and for `club`; the campaign is still a draft, and after a PUT with every field it can be published.

Done means: the three tests fail because the server answers 500, not because of a token, the database or a wrong setup; `npm run format:check` and `npm run lint` exit with 0; `git status` shows only the new file. List the first failing assertion of each test in your answer.

### Prompt T39 — code: a draft position may have no department (R1, F3)

Read `brief.md`, `CLAUDE.md` (section "Server (PA#4)"), `docs/api/02-campaigns.md` (POST, PUT and publish), `server/test/r1-draft-position.test.js`, `server/schema/01-core.sql`, `server/src/seed/run.js` and, in `server/src/app.js`, `campaignById`, `replaceDraftCampaign` and `publishFields`. Work only in `server/src/app.js` and one new file `server/schema/05-draft-department.sql`.

Write the code that makes the three tests of `r1-draft-position.test.js` pass. Do not change `server/test/`, `docs/api/`, the seed or the existing schema files. If a test and the contract disagree, stop and ask me.

Rules:
1. A draft position without a department is stored with no department. Do not invent a department with an empty or made-up name.
2. The new schema file only lets `positions.department_id` be null. It must be safe to run again, because the seed runs every schema file each time.
3. Reading a campaign returns such a position with `department: null`; a position must not disappear from the answer.
4. Publishing stays as strict as it is: `publishFields` still refuses a missing department with its message per field. The code for a published campaign does not change.
5. Every value goes into SQL as a parameter. No new dependency.

Done means: `npm test` passes with no test that passed before turning red; `npm run format:check` and `npm run lint` exit with 0; `git status` shows only the two files; `git --no-pager diff --stat -- server/test docs/api` is empty. Explain in your answer which lines make each of the three tests pass.
