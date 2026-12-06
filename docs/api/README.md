# ClubFlow API — overview

The contract between the React front end (`client/`) and the server. In PA#3 the
server is the mock (`node mock/server.mjs`); in PA#4 it is the Express server on
the same port. Each resource has its own file; every endpoint has at least one
example that `tools/contract-check.mjs` sends to the API.

**Where the code and this contract disagree, the contract is right unless it is
changed on purpose** (and then a line goes in `## Changes`).

## Conventions

- **Base path:** `/api`. The front end always calls relative paths (`/api/applications`).
  The API listens on port `3001` (`PORT` from the environment).
- **Who is calling:** `Authorization: Bearer <token>`. The token comes from
  `POST /api/auth/login`. Without a token only the public endpoints answer.
- **Format:** every answer is JSON (`Content-Type: application/json`), except
  the CV (`application/pdf`), the two exports (`text/csv`) and answers with no
  body (`204`). A request body is JSON, except the application form, which is
  `multipart/form-data` because it carries the CV.
- **Time:** Vietnam time (UTC+7). Date and time values are ISO 8601 with the
  offset (`2026-11-15T00:00:00+07:00`); a value that is only a day
  (`2026-11-15`) means that whole day. An application deadline given as a day
  closes at 00:00 of the next day. Applications are accepted before the closing
  time and refused from that moment.
- **Ids** are strings: `c-2026` (campaign), `A01` (application), `u-exec`
  (user), `e-01` (schedule entry).
- **One campaign** is active at a time; there is one interview date per campaign.
- **Lists** that can be long (`GET /api/applications`) answer
  `{"items": […], "page": 1, "limit": 10, "total": 24}`. `page` is 1 or more
  (default 1); `limit` is 1 to 50 (default 10).

## Roles

| Role | Who | What they may do |
|---|---|---|
| Visitor | no token | Read the published campaign; sign in |
| Applicant | `studentA` and other students | Apply; see only their own applications, schedule and results |
| Interviewer | `int-content`, `int-comms` | See their assigned interviews and the CVs of those applications; one assessment per interview |
| Executive | `exec` | Set up and publish the campaign; review every application; schedule; record and publish results |

A role never sees another role's data: CV screening notes are for the
Executive only, and a CV can be opened only by the Executive, by its own
applicant and by the interviewer assigned to that application — also when the
CV address is opened directly.

## Endpoints

Every endpoint of the API is in this table. `Who` lists the roles that may call
it; anyone else gets `403`. "Signed in" means any role, with a valid token.

| Method | Path | Who | What it does | File |
|---|---|---|---|---|
| `POST` | `/api/auth/login` | Visitor | Signs in with e-mail and password, answers a token and the user | [01-auth.md](./01-auth.md) |
| `GET` | `/api/auth/me` | Signed in | Answers the user of the token | [01-auth.md](./01-auth.md) |
| `GET` | `/api/campaigns/current` | Visitor | The current campaign (c-2026), the same for every caller | [02-campaigns.md](./02-campaigns.md) |
| `POST` | `/api/campaigns` | Executive | Creates a campaign as a draft | [02-campaigns.md](./02-campaigns.md) |
| `PUT` | `/api/campaigns/:id` | Executive | Saves the campaign (draft, or a published one within the limits of the campaign file) | [02-campaigns.md](./02-campaigns.md) |
| `POST` | `/api/campaigns/:id/publish` | Executive | Checks the campaign and publishes it | [02-campaigns.md](./02-campaigns.md) |
| `GET` | `/api/campaigns/:id/interview-setup` | Executive | Interviewers with their positions and slots, rooms, slot duration | [03-setup.md](./03-setup.md) |
| `PUT` | `/api/campaigns/:id/interview-setup` | Executive | Saves the interview setup | [03-setup.md](./03-setup.md) |
| `GET` | `/api/campaigns/:id/slots` | Applicant, Executive | The interview slots of the campaign | [03-setup.md](./03-setup.md) |
| `POST` | `/api/applications` | Applicant | Applies for a position (form with a CV) | [04-applications.md](./04-applications.md) |
| `GET` | `/api/applications/mine` | Applicant | The applications of the caller, with status, interview and result | [04-applications.md](./04-applications.md) |
| `GET` | `/api/applications/stats` | Executive | Counts of applications and applicants | [04-applications.md](./04-applications.md) |
| `GET` | `/api/applications/export` | Executive | CSV of the list, for the filter given | [04-applications.md](./04-applications.md) |
| `GET` | `/api/applications` | Executive | Lists applications: search, filter, sort, pages | [04-applications.md](./04-applications.md) |
| `GET` | `/api/applications/:id` | Executive, own Applicant, assigned Interviewer | One application, with the fields the role may see | [04-applications.md](./04-applications.md) |
| `GET` | `/api/applications/:id/cv` | Executive, own Applicant, assigned Interviewer | The CV (PDF) | [04-applications.md](./04-applications.md) |
| `POST` | `/api/applications/:id/note` | Executive | Saves the internal note | [04-applications.md](./04-applications.md) |
| `POST` | `/api/applications/:id/decision` | Executive | Shortlists or rejects this application only | [04-applications.md](./04-applications.md) |
| `GET` | `/api/campaigns/:id/schedule` | Executive | The schedule draft (or the confirmed schedule) | [05-schedule.md](./05-schedule.md) |
| `POST` | `/api/campaigns/:id/schedule/generate` | Executive | Generates a draft from the date, window and duration | [05-schedule.md](./05-schedule.md) |
| `PATCH` | `/api/schedule/entries/:id` | Executive | Edits, resolves or assigns one entry and rechecks | [05-schedule.md](./05-schedule.md) |
| `POST` | `/api/campaigns/:id/schedule/save` | Executive | Saves the draft | [05-schedule.md](./05-schedule.md) |
| `GET` | `/api/campaigns/:id/schedule/export` | Executive | CSV of the schedule table | [05-schedule.md](./05-schedule.md) |
| `POST` | `/api/campaigns/:id/schedule/confirm` | Executive | Confirms the schedule, or refuses and names what blocks it | [05-schedule.md](./05-schedule.md) |
| `GET` | `/api/interviews/mine` | Interviewer | The assigned interviews and their applications | [06-assessments.md](./06-assessments.md) |
| `POST` | `/api/interviews/:id/assessment` | Interviewer | Sends the assessment of one interview | [06-assessments.md](./06-assessments.md) |
| `PUT` | `/api/applications/:id/result` | Executive | Records Pass or Fail for one application | [06-assessments.md](./06-assessments.md) |
| `POST` | `/api/campaigns/:id/results/publish` | Executive | Publishes the recorded results and notifies the applicants | [06-assessments.md](./06-assessments.md) |
| `GET` | `/api/notifications` | Applicant | The in-app notifications of the caller | [06-assessments.md](./06-assessments.md) |
| `PATCH` | `/api/notifications/:id/read` | Applicant | Marks one of the caller's notifications as read | [06-assessments.md](./06-assessments.md) |

Rows with a fixed word in the path (`mine`, `stats`, `export`) come before the
row with `:id`, so a checker reading this table top to bottom matches them
first.

## The error shape

Every error answer, from every endpoint, has this shape:

```json
{
  "error": {
    "code": "VALIDATION",
    "message": "The campaign has invalid fields.",
    "fields": {
      "closesAt": "Must be after the opening date."
    }
  }
}
```

| Key | Type | Always present | Meaning |
|---|---|---|---|
| `error.code` | string | yes | One of the codes below |
| `error.message` | string | yes | One sentence for a person. When a request is refused because of other records (confirming a schedule), it names them |
| `error.fields` | object | only with `VALIDATION` | One message per invalid field, keyed by the field name of the request; nothing for valid fields. A field inside a list is keyed like `positions[1].quota` |

### Status codes and error codes

| Status | `error.code` | When |
|---|---|---|
| `400` | `VALIDATION` | A field of the request breaks a rule (`fields` says which) |
| `400` | `INVALID_JSON` | The request body is not valid JSON |
| `401` | `UNAUTHENTICATED` | No token, a token the API does not know, or a wrong e-mail or password at sign-in |
| `403` | `FORBIDDEN` | A signed-in user whose role may not do this, or who is not the owner of the record |
| `404` | `NOT_FOUND` | Unknown id, or an unknown path under `/api` |
| `409` | `CONFLICT` | The request is valid but the state does not allow it: a second application for the same position, a closed campaign, a locked campaign, a schedule that cannot be confirmed, a decision on a confirmed schedule |
| `500` | `INTERNAL` | Unexpected server error |

No other code is used. The success statuses are `200`, `201` (created) and
`204` (nothing to send back).

### Order of checks

When a request breaks more than one rule, the first failing check answers:
`INVALID_JSON` → `UNAUTHENTICATED` → `FORBIDDEN` → `NOT_FOUND` → `VALIDATION`
→ `CONFLICT`.

## Shared words

| Thing | Values |
|---|---|
| Application status (`status`) | `submitted`, `shortlisted`, `rejected` |
| Schedule entry status (`status`) | `proposed`, `unassigned` (with a `reason`), `conflict` (with a `reason` that names what overlaps), `confirmed` |
| Result (`result`) | `pass`, `fail`, or `null` until it is published |
| Campaign status (`status`) | `draft`, `queued` (published, but waiting while c-2026 is active), `published` |
| Schedule (`state`) | `draft`, `confirmed` |

A campaign published while another one is active is queued; it becomes the current campaign when the active one finishes.

Two interviews overlap, and are a `conflict`, when they share the applicant (the
person, even for two positions), the interviewer or the room and their times
overlap; interviews that only touch (09:00–09:20 and 09:20–09:40) are fine.
Interview slots all have the same duration: 15, 20 or 30 minutes.

## How the examples run

`tools/contract-check.mjs` reads this file first, then the other files of
`docs/api/` in alphabetical order, and sends every example, top to bottom, to
one freshly started mock. An example that changes something changes what the
next ones receive, so each file is written to work in that order
(`01-auth.md` signs in first; confirming a schedule comes after the examples
that refuse it).

## Changes

- 2026-11-27: Documented the login and current-user endpoints and their contract examples.
- 2026-11-30 — mock: with MOCK_MODE=empty the current campaign, the interview setup, the schedule and the statistics answer 200 with their lists empty and their counts 0; before, the current campaign answered 404. Why: in empty mode a single object still answers and every list inside it is []. Made in commit 8fb877c on 2026-11-29, recorded here afterwards.
- 2026-12-03 — 01-auth: added the table of demo accounts with the e-mail and password of exec, studentB, int-content and int-comms (Student A was already in the examples). studentB (`u-studentb`, `studentb@clubflow.test` / `studentb-demo`) is new and exists only on the server. Why: the server seed and the sign-in tests need the credentials of all five accounts, and the contract gave only Student A's.
- 2026-12-04 — 02-campaigns: the examples assume that the server's today (`APP_TODAY`) is inside the campaign window, for example 2026-11-10. With `APP_TODAY=2026-11-18` the seeded campaign `c-2026` (2026-11-02 to 2026-11-15) is closed and `acceptingApplications` is `false`. Why: the server decides `acceptingApplications` from the date; the examples did not say which date they assume.
- 2026-12-06 — 05-schedule, 06-assessments: the examples assume that the server's today (`APP_TODAY`) is 2026-11-14: the campaign `c-2026` is open before the example that moves `closesAt` to 2026-11-14 and closed after it. Why: the examples close the campaign with a PUT, the server decides `acceptingApplications` from the date, and the examples did not say which date they assume.

- 2026-12-06: Notifications have a `read` field (false until marked), and `PATCH /api/notifications/:id/read` lets an Applicant mark one of their own notifications as read. Why: the Applicant must be able to clear a notification; this is the feature outside the brief of PA#6 (B5).