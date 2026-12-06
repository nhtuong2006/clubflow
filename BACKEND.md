# BACKEND.md — the ClubFlow server

## 1. Stack

**Node.js 22** (`engines.node >= 22`). The server itself depends on nothing
outside Node's standard library: configuration and `.env` loading come from
`node --env-file-if-exists` in the npm scripts and `node:crypto`, `node:fs`,
`node:net` and `node:child_process` do the rest.

**PostgreSQL 17**, reached only through `DATABASE_URL` (the `pg` pool in
`server/src/db.js`); the server never reads local connection parameters and
never uses an ORM.

**npm dependencies** (exact versions from `server/package.json`, no others,
and none of them runs an install script, so `npm ci --ignore-scripts`
works offline from the committed lock file):

| Package | Version | Why this one |
|---|---|---|
| `express` | 5.1.0 | The HTTP framework the contract's routes are written against; Express 5's built-in async error propagation keeps the single error handler in `app.js` honest. |
| `pg` | 8.16.3 | Pure-JavaScript PostgreSQL client, no native build step; supports parameterised queries (`$1`, `$2`) which S1 requires. Chosen over an ORM (Prisma, TypeORM) because those download engines or run install scripts, and raw SQL with parameters gives full control over every query. |
| `jsonwebtoken` | 9.0.2 | Signs and verifies the HS256 session tokens; `jwt.verify` (never `jwt.decode`) is the only way the role is read. |
| `bcryptjs` | 3.0.2 | Password hashing in pure JavaScript. The native `bcrypt` package compiles on install (an install script) and is therefore banned by the brief; `bcryptjs` has the same API. |
| `multer` | 2.0.2 | `multipart/form-data` parsing for the CV upload, with memory storage and a `fileSize` limit, so the 5 MB check (S5) happens before anything is written to disk. |

**Test dependencies: none.** Tests use Node's built-in `node:test` runner and
`fetch`, sending real HTTP requests to a spawned instance of the app
(`server/test/helpers.js`), plus a direct `pg` `Client` for database resets.
**Dev dependencies: none.** The install-script rule is the reason there is no
native `bcrypt`, `sharp`, `better-sqlite3` or ORM anywhere in the tree.

## 2. How to run

Prerequisites: Node 22+, PostgreSQL 17 running locally.

```powershell
# from the repository root
cd server
npm ci --ignore-scripts

# create the two databases (psql or pgAdmin)
#   clubflow        — the database the running server uses
#   clubflow_test   — the database the test suite resets between tests
createdb clubflow
createdb clubflow_test

# configure the environment (never committed)
Copy-Item .env.example .env
# edit .env: point DATABASE_URL at clubflow and set JWT_SECRET

npm run seed      # loads schema + demo data (idempotent)
npm start         # listens on PORT (3001 by default)
npm test          # runs the whole suite against clubflow_test, offline
```

Every variable of `server/.env.example`:

| Variable | Meaning |
|---|---|
| `PORT` | Port for the HTTP server. Defaults to 3001 when unset. |
| `DATABASE_URL` | PostgreSQL connection URL. **No default**: the server exits with a message if it is missing (`server/src/server.js`). |
| `JWT_SECRET` | Secret used to sign and verify the HS256 JSON Web Tokens. **No default**, never a fallback in code; the server exits without it. |
| `UPLOAD_DIR` | Directory outside `server/src/` where uploaded CVs are stored under server-generated names (`<uuid>.pdf`). Falls back to `server/src/uploads` only when unset. |
| `APP_TODAY` | The date (e.g. `2026-11-18`) the server compares against `opensAt`/`closesAt` when deciding whether the campaign is open. |
| `CORS_ORIGIN` | The single browser origin allowed to call the API. When unset, no CORS headers are sent at all. |
| `BCRYPT_ROUNDS` | bcrypt cost factor for password hashes, an integer 4–14. |

The `BCRYPT_ROUNDS` special case: when the variable is **unset**, `config.js`
uses cost 12 (production strength). When it is set it must parse as an
integer from 4 to 14 or the module throws at startup. The test helper
`startApi()` injects `BCRYPT_ROUNDS=4` into the spawned server whenever the
environment does not already define it, so seeding and signing in during the
suite stay fast while production keeps the default 12.

`APP_TODAY` and `acceptingApplications`: `server/src/campaign-state.js`
computes the "today" the server lives in — `APP_TODAY` when set, otherwise
the real local date. `isAcceptingApplications()` then answers true only for a
`published` campaign whose `opensAt` day is today or earlier and whose
`closesAt` day is still in the future. Because the seeded campaign
`c-2026` opens `2026-11-02` and closes `2026-11-15`, `APP_TODAY` is what
freezes the world the contract examples assume: with `APP_TODAY=2026-11-18`
the campaign is closed, with `APP_TODAY=2026-11-10` it accepts applications,
regardless of the machine's clock. Every answer that gates on "campaign
open" (the apply endpoint, the `acceptingApplications` field) flows through
this one function.

## 3. Directory structure

```
server/
  package.json            # npm scripts (start/test/seed) and the 5 dependencies
  package-lock.json       # committed; makes npm ci --ignore-scripts reproducible
  .env.example            # every environment variable, placeholders only
  schema/                 # SQL, applied in file order by the seed runner
    01-core.sql           # users, campaigns, departments, positions, applications
    02-setup.sql          # interview setup: config, slots, rooms, interviewer links
    03-results.sql        # result columns on applications + notifications table
    03-schedule.sql       # schedules, schedule_entries, assessments
    04-notifications-read.sql  # read flag on notifications
  src/
    server.js             # entry point: checks DATABASE_URL/JWT_SECRET, listens on PORT
    config.js             # the one module that reads the environment
    app.js                # Express app: CORS, login, /me, campaign endpoints,
                          #   router mounts, 404 catch-all, the single error handler
    db.js                 # pg Pool and the parameterised query() helper
    middleware.js          # authenticate (jwt.verify) and requireRole
    campaign-state.js     # isAcceptingApplications, driven by APP_TODAY
    schedule-state.js     # isScheduleConfirmed(campaignId) — the R7 lock
    routes/
      setup.js            # GET/PUT /api/campaigns/:id/interview-setup, GET .../slots
      schedule.js         # generate, get, patch, save, confirm, export of the schedule
      applications.js     # apply, mine, one application, cv, note, decision,
                          #   result, publish results, notifications
      application-list.js# Executive's paginated/filtered/sorted list + CSV export
      assessments.js      # interviewer's interviews and one assessment each
    seed/
      run.js              # applies schema/*.sql then seed modules, in one transaction
      core.js             # users, campaign c-2026, applications A01–A24, CV files
      setup.js            # interview setup of c-2026 (slots s-1..s-3, rooms, links)
  test/                   # node:test suite (see section 5) + helpers.js, sign-in.js
  uploads/                # created at runtime; server-made file names only (not in git)
```

`node_modules` and `uploads` are runtime directories and are excluded.

## 4. Database schema

All tables are created with `CREATE TABLE IF NOT EXISTS` (or `ADD COLUMN IF
NOT EXISTS`) so the seed runner can apply the schema repeatedly.

### 01-core.sql

**users** — `id` TEXT PRIMARY KEY; `name` TEXT NOT NULL; `role` TEXT NOT
NULL, CHECK in (`executive`, `applicant`, `interviewer`); `email` TEXT NOT
NULL **UNIQUE**; `password_hash` TEXT NOT NULL.

**campaigns** — `id` TEXT PRIMARY KEY; `name` TEXT NOT NULL; `club`,
`description`, `instructions`, `opens_at`, `closes_at` TEXT (nullable — a
draft may be incomplete, R1); `status` TEXT NOT NULL, CHECK in (`draft`,
`queued`, `published`).

**departments** — `id` TEXT PRIMARY KEY; `campaign_id` TEXT NOT NULL →
campaigns ON DELETE CASCADE; `name` TEXT NOT NULL; **UNIQUE
(campaign_id, name)** so a campaign cannot hold the same department twice.

**positions** — composite PRIMARY KEY `(campaign_id, id)`; `campaign_id` →
campaigns ON DELETE CASCADE; `department_id` → departments ON DELETE
RESTRICT; `title` TEXT; `quota` INTEGER (no CHECK here — the 400 "a position
with no quota" of R1 is a route-level validation, so the campaign stays
correctable as a draft); `description`, `requirements` TEXT.

**applications** — `id` TEXT PRIMARY KEY, DEFAULT `'A' || lpad(nextval
('application_id_sequence'), 2, '0')` so ids continue A25, A26…; sequence
`application_id_sequence` starts at 1; `campaign_id` → campaigns ON DELETE
CASCADE; `position_id` TEXT NOT NULL, with FOREIGN KEY `(campaign_id,
position_id)` → positions `(campaign_id, id)` ON DELETE RESTRICT (a
position with applications cannot be removed, R1); `applicant_id` → users
ON DELETE RESTRICT; `student_id`, `student_email`, `phone`, `statement`,
`availability` (JSON array of slot ids), `submitted_at` TEXT NOT NULL;
`status` CHECK in (`submitted`, `shortlisted`, `rejected`); `note` (the
internal screening note, never shown to applicants or interviewers);
`cv_filename`. **UNIQUE (campaign_id, position_id, applicant_id)** — this
is the constraint that enforces **R3** (one application per applicant per
position) at the database level, as the backstop behind the route's 409
with the existing application's id; the same applicant applying for a
*different* position is not covered by the constraint and is allowed.
03-results.sql later adds `result` CHECK in (`pass`, `fail`) and
`result_published` BOOLEAN DEFAULT FALSE.

### 02-setup.sql

**setup_config** — `campaign_id` TEXT PRIMARY KEY → campaigns ON DELETE
CASCADE; `slot_duration` INTEGER CHECK in (15, 20, 30): the campaign's one
slot duration (R5).

**slots** — composite PRIMARY KEY `(campaign_id, id)`; `campaign_id` →
campaigns ON DELETE CASCADE; `start_time`, `end_time` TEXT NOT NULL (route
validation enforces start < end).

**setup_rooms** — PRIMARY KEY `(campaign_id, room)`; `campaign_id` →
campaigns ON DELETE CASCADE; the rooms of the fixed list chosen for the
campaign.

**interviewer_positions** — PRIMARY KEY `(campaign_id, user_id,
position_id)`; `campaign_id` → campaigns and `user_id` → users, both ON
DELETE CASCADE: which interviewer covers which position.

**interviewer_availability** — PRIMARY KEY `(campaign_id, user_id, slot_id)`;
`campaign_id`/`user_id` → CASCADE, and FOREIGN KEY `(campaign_id, slot_id)`
→ slots `(campaign_id, id)` ON DELETE CASCADE, so an availability row can
only name a slot of this campaign's setup.

### 03-results.sql

Adds to **applications**: `result` TEXT NULL CHECK in (`pass`, `fail`) and
`result_published` BOOLEAN NOT NULL DEFAULT FALSE (an unpublished result is
recorded but hidden from the applicant).

**notifications** — `id` TEXT PRIMARY KEY DEFAULT `'n-' || lpad(nextval
('notification_id_sequence'), 2, '0')`; `applicant_id` → users ON DELETE
CASCADE; `application_id` → applications ON DELETE CASCADE; `message`,
`created_at` TEXT NOT NULL; **UNIQUE (application_id)** — one result
notification per application (R8).

### 03-schedule.sql

**schedules** — `campaign_id` TEXT PRIMARY KEY → campaigns ON DELETE
CASCADE (one schedule per campaign); `state` CHECK in (`draft`,
`confirmed`); `date`, `window_start`, `window_end` TEXT NOT NULL;
`slot_duration` INTEGER NOT NULL CHECK in (15, 20, 30).

**schedule_entries** — `id` TEXT PRIMARY KEY (e-01, e-02, …); `campaign_id`
→ schedules ON DELETE CASCADE; `application_id` TEXT NOT NULL;
`applicant_name`, `position_title` TEXT NOT NULL; `interviewer_id` → users
ON DELETE CASCADE; `interviewer_name`, `room`, `start_time`, `end_time`
TEXT (nullable — an Unassigned entry has none); `status` CHECK in
(`proposed`, `unassigned`, `conflict`, `confirmed`); `reason` (why it is
unassigned, or which entry it conflicts with).

**assessments** — `id` TEXT PRIMARY KEY; `entry_id` TEXT NOT NULL **UNIQUE**
→ schedule_entries ON DELETE CASCADE — this UNIQUE constraint enforces
**R8**'s "one assessment per interview (entry)": a second insert for the
same entry fails at the database level behind the route's 409;
`application_id` TEXT NOT NULL; `comment` TEXT NOT NULL; `score` INTEGER;
`suggestion` CHECK in (`pass`, `fail`); `submitted_at` TIMESTAMPTZ NOT
NULL.

### 04-notifications-read.sql

Adds to **notifications**: `read` BOOLEAN NOT NULL DEFAULT FALSE — the B5
feature, `PATCH /api/notifications/:id/read`.

## 5. Rules, flaws and their tests

Part A maps every rule (R1–R8) and every flaw (S1–S6) of the brief to the
contract file that defines it, the test file(s) that cover it, the most
representative test names (verbatim, from the `test(...)` calls), and the key
HTTP requests involved.

| Rule/Flaw | Contract file | Test file(s) | Key test names (verbatim) | Key request(s) |
|---|---|---|---|---|
| R1 | `02-campaigns.md` | `r1-campaign.test.js`, `r1-published-campaign.test.js` | `R1 refused publishes leave a non-current draft that can be corrected and published`, `R1 only the Executive can create or publish campaigns`, `R1 published campaign refuses changes other than positions, quota increases, and closesAt` | `POST /api/campaigns`, `POST /api/campaigns/:id/publish`, `PUT /api/campaigns/:id`, `GET /api/campaigns/current` |
| R2 | `02-campaigns.md`, `04-applications.md` | `r2-apply.test.js`, `r2-open.test.js` | `R2 an Applicant creates A25, sees it in mine, and increments Executive stats`, `R2 invalid application fields return validation errors and leave stats unchanged`, `R2 APP_TODAY decides whether the seeded published campaign accepts applications` | `POST /api/applications`, `GET /api/campaigns/current`, `GET /api/applications/stats` |
| R3 | `04-applications.md` | `r3-one-per-position.test.js` | `R3 Student A may add another position but not duplicate A01 or A02`, `R3 duplicate checks are per applicant`, `R3 simultaneous duplicate submissions create exactly one application` | `POST /api/applications`, `GET /api/applications/stats` |
| R4 | `04-applications.md` | `r4-decision.test.js` | `R4 shortlisting A01 changes only A01 and A02 can be shortlisted separately`, `R4 rejecting A01 changes only A01`, `R4 notes remain on their own application through decisions and clearing` | `POST /api/applications/:id/decision`, `POST /api/applications/:id/note`, `GET /api/applications/:id` |
| R5 | `03-setup.md`, `05-schedule.md` | `setup.test.js`, `r5-schedule.test.js` | `R5 only Shortlisted applications are scheduled`, `R5 an application that cannot be placed is Unassigned with a reason and stays Shortlisted`, `SETUP slot duration must be 15, 20 or 30` | `POST /api/campaigns/:id/schedule/generate`, `GET /api/campaigns/:id/schedule`, `PUT /api/campaigns/:id/interview-setup` |
| R6 | `05-schedule.md` | `r6-edit.test.js` | `R6 moving A01 and A02 to the same slot makes both Conflict, each reason naming the other`, `R6 giving one interviewer two interviews at the same time makes both Conflict, each reason naming the other`, `R6 after a PATCH the answer returns the whole recomputed schedule and a valid move clears the Conflict` | `PATCH /api/schedule/entries/:id` |
| R7 | `02-campaigns.md`, `04-applications.md`, `05-schedule.md` | `r7-confirm.test.js`, `r7-export.test.js` | `R7 confirm is refused with 409 naming the applications while one is still submitted`, `R7 confirm succeeds when every condition holds and returns the confirmed schedule`, `R7 after confirmation a PATCH, a second generate, a setup PUT and a save all answer 409` | `POST /api/campaigns/:id/schedule/confirm`, `PATCH /api/schedule/entries/:id`, `PUT /api/campaigns/:id`, `GET /api/campaigns/:id/schedule/export` |
| R8 | `06-assessments.md` | `assessments.test.js`, `r8-results.test.js` | `R8 the assigned interviewer submits an assessment (201) and it shows in GET /api/interviews/mine with assessment non-null`, `R8 publication names missing shortlisted results, publishes only after all are recorded, and then locks results`, `R8 publication reveals results to the applicant but not assessments or interviewer result fields` | `POST /api/interviews/:id/assessment`, `GET /api/interviews/mine`, `PUT /api/applications/:id/result`, `POST /api/campaigns/:id/results/publish` |
| S1 | `01-auth.md`, `04-applications.md`, `06-assessments.md` | `s1-login.test.js`, `s1-parameters.test.js`, `s4-results.test.js`, `b5-notification-read.test.js` | `S1 SQL text in sign-in fields is rejected while Student A can sign in`, `S1 list and export q and positionId SQL text return no matches and leave tables intact`, `S1 SQL text in application id paths is never an application or server error` | `POST /api/auth/login`, `GET /api/applications`, `GET /api/applications/export`, `GET /api/applications/:id` |
| S2 | `README.md`, `01-auth.md` | `s2-secret.test.js` | `S2 server refuses missing secrets and the example has placeholders only` | `GET /api/health` (server start and stop) |
| S3 | `README.md` | `s3-cors.test.js` | `S3 allows only the configured origin on health and login requests`, `S3 allows only the configured origin on login preflight`, `S3 does not enable CORS without a configured origin and still serves requests without Origin` | `GET /api/health`, `POST /api/auth/login`, `OPTIONS /api/auth/login` |
| S4 | `04-applications.md`, `06-assessments.md` | `s4-ownership.test.js`, `s4-results.test.js`, `assessments.test.js`, `b5-notification-read.test.js` | `S4 studentB cannot read Student A application or CV while its owner and Executive can`, `S4 the internal screening note on A01 appears in no answer to studentA, int-content or int-comms`, `S4 only the Executive may record or publish results` | `GET /api/applications/:id`, `GET /api/applications/:id/cv`, `GET /api/applications/mine`, `GET /api/interviews/mine` |
| S5 | `04-applications.md` | `s5-upload.test.js` | `S5 a PDF of 5 MB plus one byte is refused without storage and exactly 5 MB is accepted`, `S5 an HTML file named cv.pdf and declared application/pdf is refused without storage while a PDF is accepted`, `S5 a traversal-like CV name is replaced with distinct server names inside UPLOAD_DIR` | `POST /api/applications`, `GET /api/applications/:id/cv` |
| S6 | `01-auth.md` (sign-in must keep working; `BCRYPT_ROUNDS` itself is defined in `brief.md`, not the contract) | `s6-bcrypt-rounds.test.js` | `S6 BCRYPT_ROUNDS=4 seeds cheap hashes and every demo account still signs in`, `S6 without BCRYPT_ROUNDS the seed keeps cost 12`, `S6 BCRYPT_ROUNDS outside 4..14 stops the server` | `POST /api/auth/login`, `GET /api/health` |

Two further test files lock the state every row builds on, without belonging to
one row: `seed.test.js` (the five demo accounts of `01-auth.md` can sign in, and
`npm run seed` twice leaves every public table with the same row count) and
`b5-notification-read.test.js` (the B5 feature: `PATCH
/api/notifications/:id/read`, defined in `06-assessments.md`).

## The schedule subsystem (R5–R7)

The schedule subsystem lives in `server/src/routes/schedule.js`, with the
interview setup it reads from `server/src/routes/setup.js`, and is covered by
`setup.test.js`, `r5-schedule.test.js`, `r6-edit.test.js`,
`r7-confirm.test.js` and `r7-export.test.js`. It exposes six endpoints, all
Executive-only: `POST /api/campaigns/:id/schedule/generate` (creates a draft,
replacing one only with `confirm: true` in the body), `GET
/api/campaigns/:id/schedule` (the current draft or confirmed schedule, 404
before any generate), `PATCH /api/schedule/entries/:id` (edits, resolves or
assigns one entry), `POST /api/campaigns/:id/schedule/save` (persists the
draft as it stands), `POST /api/campaigns/:id/schedule/confirm` (locks it)
and `GET /api/campaigns/:id/schedule/export` (CSV).

Generation (R5) is first-fit over the Shortlisted applications in ascending
`submittedAt` order, in five steps. Which applications: only `shortlisted`
ones get an entry. Which interviewer: one of the interviewers the setup
assigned to that entry's position, tried in order. Which slot: a setup slot
that is in both the applicant's declared availability and that interviewer's
available slots, and is still free for that interviewer. Which room: the
first room of the setup's list that is free at that slot. One duration: every
entry uses the campaign's single slot duration (15, 20 or 30 minutes,
matching the setup). The generator keeps an interviewer and a room free per
slot, but an applicant may still land on an occupied slot; an application
that cannot be placed stays `unassigned` with its reason (the interviewer is
still named when one covers the position) and the application itself stays
Shortlisted, never rejected.

Conflict detection (R6) is one shared function,
`recomputeEntryStatuses(entries)` in `schedule.js`, used by both generate and
PATCH. Two entries conflict when their times overlap and they share the
applicant (the person, across positions), the interviewer or the room;
interviews that only touch (09:00–09:20 and 09:20–09:40) are fine. Both
entries become `conflict`, each reason naming the other entry. An entry
missing its slot, room or interviewer is `unassigned`, and the recheck never
assigns a slot on its own. After every PATCH the whole recomputed schedule is
returned in one answer; a valid move clears the Conflict.

Confirmation (R7) is gated by four preconditions checked together, with every
failing one named in a single 409 message: the campaign is no longer
accepting applications (the Executive closes it with `PUT /api/campaigns/:id`
and an earlier `closesAt`), no application is still `submitted`, every
Shortlisted application has a valid entry, and no entry is Unassigned or in
Conflict. On success every entry becomes `confirmed` with `reason` null and
the state becomes `confirmed`. From then on `isScheduleConfirmed(campaignId)`
from `server/src/schedule-state.js` makes PATCH, generate, the setup PUT and
save answer 409, and the campaign PUT and the decision answer 409 from their
own routes (`r7-confirm.test.js` tests all of these).

The export (`GET /api/campaigns/:id/schedule/export`) answers `text/csv`,
UTF-8, with CRLF line endings: the header row
`entryId,applicationId,applicantName,positionTitle,interviewerName,room,start,end,status`
followed by one row per entry, null fields as empty strings, exactly as
`r7-export.test.js` checks.

## 6. Authentication and authorisation

**`JWT_SECRET`** is read once in `config.js` and has no default anywhere:
`server.js` checks `DATABASE_URL` and `JWT_SECRET` before anything starts
and exits with `… is required.` on stderr if either is missing (S2). No
fallback string exists in any commit.

**Signing in** (`POST /api/auth/login` in `app.js`) looks the user up by
e-mail with a parameterised query, then always runs a bcrypt compare —
against the stored hash when the user exists, and against
`dummyPasswordHash` (a hash of a constant, computed once at startup) when
the e-mail is unknown. The answer is identical for a wrong password and an
unknown e-mail (`401 UNAUTHENTICATED`, "Invalid e-mail or password."), so
response timing cannot be used to enumerate accounts. On success the server
signs an HS256 token with `jwt.sign({ id, role }, JWT_SECRET, {
expiresIn: '8h' })` — well inside the 24-hour ceiling — and returns
`{ token, user: { id, name, role } }`.

**`authenticate`** (`middleware.js`) requires an `Authorization: Bearer
<token>` header and calls `jwt.verify` (never `jwt.decode`) with the
algorithms list pinned to `['HS256']`. It checks the payload carries a
string `id` and `role` before setting `request.user`; any failure is 401.
The role always comes from this verified token, never from a request
body.

**`requireRole(...roles)`** compares `request.user.role` against its allow
list and answers `403 FORBIDDEN` otherwise. Mounted as
`requireRole('executive')` etc. per route. Role values: `executive`,
`applicant`, `interviewer` (the CHECK on `users.role`).

**`BCRYPT_ROUNDS`** (section 2): unset means cost 12 for production; the
test helper injects 4 for fast seeding; values outside 4–14 stop the
server.

`GET /api/auth/me` re-reads the user from the database through
`authenticate`, so a stale or forged token gets no data. Two routes are
intentionally public: `GET /api/health` and `GET /api/campaigns/current`
(the visitor's C1 screen), plus `POST /api/auth/login`.

## 7. Error handling

Every route builds errors through the small **`apiError(status, code,
message, fields, existingId)`** helper (it appears in `app.js`,
`middleware.js` and each route module): it wraps the message in an `Error`
carrying `status`, `code`, and optionally `fields` (a `{ field: message }`
map) and `existingId` (the R3 conflict).

**The single handler** at the end of `app.js` (mounted after the 404
catch-all) turns any error into the shape of `docs/api/README.md`:

```json
{ "error": { "code": "VALIDATION", "message": "…", "fields": { "…": "…" } } }
```

- `fields` is added only for `VALIDATION` errors; `existingId` only for
  `CONFLICT` (the id of the application that already exists, R3).
- A `SyntaxError` with status 400 (broken JSON body) becomes
  `400 INVALID_JSON`, "The request body is not valid JSON."
- **`LIMIT_FILE_SIZE`** (Multer's 5 MB upload refusal, S5) is caught before
  the generic path and answered as `400 VALIDATION` with the field message
  "CV must be a PDF file no larger than 5 MB." — in the standard error
  shape, not Multer's raw HTML.
- On status 500 the message is replaced with "An unexpected error
  occurred." — no stack trace, no SQL text, ever.

**Check order** in every route: authentication first (401 via
`authenticate`), then the role (403 via `requireRole`), then existence of
the addressed resource (404), then the body's validity (400), and only
then state conflicts (409). So an applicant with no token asking for a
non-existent campaign still gets 401, and an Executive sending a bad body
for a non-existent application gets 404, not 400. A `GET
/api/applications/:id` additionally checks ownership *after* the 404 (403
for another student or an unassigned interviewer, S4), and the apply route
checks the campaign and duplicate application (409) only after the body
passes its 400.

## 8. CORS and security

**CORS is hand-written** in `app.js` — no `cors` package, and never
`Access-Control-Allow-Origin: *`. The middleware compares the request's
`Origin` header with `CORS_ORIGIN` by exact string match; only on equality
does it set `Access-Control-Allow-Origin` to that origin plus
`Vary: Origin` (so caches cannot reuse the answer for another origin). A
preflight (`OPTIONS` with the matching origin) is answered `204` with
`Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE` and
`Access-Control-Allow-Headers: Authorization, Content-Type`. With
`CORS_ORIGIN` unset, or for any other origin
(`http://attacker.example`), no CORS header is sent at all and the request
simply proceeds (S3: nothing echoes an unallowed origin).

**S1 — no query built from strings.** Every SQL statement in the server
takes request data through `$n` placeholders via `db.js`. Sort and filter
field names never reach SQL from the request: `application-list.js`
validates `sortBy` against the whitelist `submittedAt | applicantName |
positionTitle` (mapped to fixed column names) and `sortDir` against
`asc | desc`, `status` against the three status values, and escapes
`%`/`_`/`\` in the `q` search before using it in an `ILIKE` pattern that
is itself a parameter. Sign-in and the login lookup are parameterised, so
`' OR '1'='1` and `'; DROP TABLE users; --` find nothing and change
nothing.

**S2 — no secret in the code.** `JWT_SECRET` and `DATABASE_URL` have no
defaults; `server.js` refuses to start without them, with a message naming
the missing variable. `.env.example` lists every variable with a
placeholder, and `.env` is never committed. The startup check runs before
`listen`, so a misconfigured server answers nothing.

Upload hardening (S5) sits in the apply route: Multer memory storage with
a `fileSize` limit, a check that the buffer starts with `%PDF-`, storage
under a server-generated `<randomUUID>.pdf` inside `UPLOAD_DIR` (a
traversal name like `../../index.js` never reaches the filesystem), and
CVs served with `Content-Type: application/pdf` and an attachment
disposition.

## 9. Seed and demo data

`npm run seed` (`src/seed/run.js`) opens one transaction, applies every
`schema/*.sql` in file order, then runs the seed modules, so a failure
leaves nothing half-done. Each module clears its own rows before
inserting, which makes the whole seed idempotent: running it on an empty
database and on an already-seeded one produces the same state — the row
counts of every public table are unchanged by a second run, as
`seed.test.js` asserts.

**Demo accounts** (`seed/core.js`, hashed at the configured `BCRYPT_ROUNDS`
— cost 12 in production, 4 in the fast test path):

| E-mail | Role | Id |
|---|---|---|
| `exec@clubflow.test` (password `exec-demo`) | executive | u-exec |
| `studenta@clubflow.test` (`studenta-demo`) | applicant | u-studenta |
| `studentb@clubflow.test` (`studentb-demo`) | applicant | u-studentb |
| `int-content@clubflow.test` (`int-content-demo`) | interviewer | u-int-content |
| `int-comms@clubflow.test` (`int-comms-demo`) | interviewer | u-int-comms |

The 21 non-demo applicant users behind the extra applications
(`u-studentc` … `u-studentw`) are created with random unusable passwords
hashed at bcrypt cost 4, so they can never sign in but hashing stays
cheap. No person is both an applicant and an interviewer.

**Campaign**: `c-2026` "SAB Recruitment 2026", published, opens
2026-11-02, closes 2026-11-15, with the four positions p-content
(quota 3), p-events (5), p-design (2), p-communications (2) across three
departments.

**Applications**: 24 applications A01–A24 taken from
`mock/data/applications.mjs` — A01 (Content) and A02 (Communications)
belong to studentA, A05 (Design) to studentB, and the remaining 21 each to
one of the extra students — with a screening note seeded on A01
("Strong copywriting portfolio; references confirmed."). Each application
gets a generated CV file `seed-A01.pdf` … `seed-A24.pdf` (a minimal
`%PDF-1.4` stub) written into `UPLOAD_DIR`, and the application sequence is
set past them, so the next new application is A25, exactly as the contract
examples continue.

`seed/setup.js` then seeds the interview setup of `c-2026` exactly as the
contract's PUT example: slot duration 20 minutes, slots s-1, s-2, s-3
(09:00–10:00 on 2026-11-20), rooms A-101 and B-202, `u-int-content`
covering content/design/events, `u-int-comms` covering communications, and
their availabilities.

**The `BCRYPT_ROUNDS=4` fast-test path**: the test helper spawns the
server (and the seed it runs) with `BCRYPT_ROUNDS=4` when the environment
does not set it, cutting hash time from ~40 hashes at cost 12 to cost 4
while `s6-bcrypt-rounds.test.js` separately proves that without the
variable the seed keeps cost 12 and that every demo account still signs
in.
