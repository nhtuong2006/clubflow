# BACKEND.md — the ClubFlow server

<!-- section 1: Tường -->
<!-- section 2: Tường -->
<!-- section 3: Tường -->
<!-- section 4: Tường -->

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

<!-- section 6: Tường -->
<!-- section 7: Tường -->
<!-- section 8: Tường -->
<!-- section 9: Tường -->
