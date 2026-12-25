# Schedule

All answers in this file are JSON unless stated otherwise. Error answers use
the shared error shape in [README.md](./README.md#the-error-shape).

## Overview

The Executive generates a draft schedule from the shortlisted applications, the
interview setup and the date/window/duration chosen at generation time. The
draft may be edited until it has no Unassigned or Conflict entries. After the
campaign is closed and all applications are decided, the Executive may confirm
the draft. Once confirmed, the schedule is read-only.

## The schedule object

| Field | Type | Meaning |
|---|---|---|
| `campaignId` | string | Campaign this schedule belongs to. |
| `state` | string | `draft` or `confirmed`. |
| `date` | string (`YYYY-MM-DD`) | Interview day. |
| `windowStart` | string (`HH:MM`) | Start of the interview window (Vietnam time). |
| `windowEnd` | string (`HH:MM`) | End of the interview window (Vietnam time). |
| `slotDuration` | integer | Slot duration in minutes (matches the campaign's interview setup). |
| `entries` | array | One entry per shortlisted application (see below). |
| `summary` | object | Counts of `proposed`, `unassigned`, `conflict`, `confirmed`, and `total` entries. |

Each schedule entry has:

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Entry id (also used as the interview id in `06-assessments.md`). |
| `applicationId` | string | Application id. |
| `applicantName` | string | Applicant's display name. |
| `positionTitle` | string | Position title. |
| `interviewerId` | string or `null` | Assigned interviewer's user id. |
| `interviewerName` | string or `null` | Assigned interviewer's display name. |
| `room` | string or `null` | Assigned room. |
| `start` | ISO 8601 date-time string with offset, or `null` | Start of the interview slot. |
| `end` | ISO 8601 date-time string with offset, or `null` | End of the interview slot. |
| `status` | string | `proposed`, `unassigned`, `conflict`, or `confirmed`. |
| `reason` | string or `null` | For `unassigned` and `conflict`: one sentence naming the reason or the conflicting parties. `null` for `proposed` and `confirmed`. |

## Set up the state for this file's examples

These examples start from a fresh seed and establish the needed state.

### Save the interview setup

```http
PUT /api/campaigns/c-2026/interview-setup
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "slotDuration": 20,
  "slots": [
    {
      "start": "2026-11-20T09:00:00+07:00",
      "end": "2026-11-20T09:20:00+07:00"
    },
    {
      "start": "2026-11-20T09:20:00+07:00",
      "end": "2026-11-20T09:40:00+07:00"
    },
    {
      "start": "2026-11-20T09:40:00+07:00",
      "end": "2026-11-20T10:00:00+07:00"
    }
  ],
  "rooms": ["Room A-101", "Room B-202"],
  "interviewers": [
    {
      "userId": "u-int-content",
      "positions": ["p-content", "p-design", "p-events"],
      "availableSlots": ["s-1", "s-2"]
    },
    {
      "userId": "u-int-comms",
      "positions": ["p-communications"],
      "availableSlots": ["s-1", "s-2", "s-3"]
    }
  ]
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "campaignId": "c-2026",
  "slotDuration": 20,
  "slots": [
    {
      "id": "s-1",
      "start": "2026-11-20T09:00:00+07:00",
      "end": "2026-11-20T09:20:00+07:00"
    },
    {
      "id": "s-2",
      "start": "2026-11-20T09:20:00+07:00",
      "end": "2026-11-20T09:40:00+07:00"
    },
    {
      "id": "s-3",
      "start": "2026-11-20T09:40:00+07:00",
      "end": "2026-11-20T10:00:00+07:00"
    }
  ],
  "rooms": ["Room A-101", "Room B-202"],
  "interviewers": [
    {
      "userId": "u-int-content",
      "name": "Content Interviewer",
      "positions": ["p-content", "p-design", "p-events"],
      "availableSlots": ["s-1", "s-2"]
    },
    {
      "userId": "u-int-comms",
      "name": "Communications Interviewer",
      "positions": ["p-communications"],
      "availableSlots": ["s-1", "s-2", "s-3"]
    }
  ]
}
```

### Shortlist A01

```http
POST /api/applications/A01/decision
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "status": "shortlisted"
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "A01",
  "campaignId": "c-2026",
  "positionId": "p-content",
  "positionTitle": "Content Team Specialist",
  "applicantId": "u-studenta",
  "applicantName": "Student A",
  "studentId": "24127000",
  "studentEmail": "studenta@clubflow.test",
  "phone": "0901234567",
  "statement": "…",
  "availability": ["s-1", "s-2", "s-3"],
  "submittedAt": "2026-11-10T08:00:00+07:00",
  "status": "shortlisted",
  "note": "Strong copywriting portfolio; references confirmed.",
  "interview": null,
  "result": null,
  "assessment": null,
  "resultPublished": false
}
```

### Shortlist A02

```http
POST /api/applications/A02/decision
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "status": "shortlisted"
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "A02",
  "campaignId": "c-2026",
  "positionId": "p-communications",
  "positionTitle": "Communications Officer",
  "applicantId": "u-studenta",
  "applicantName": "Student A",
  "studentId": "24127000",
  "studentEmail": "studenta@clubflow.test",
  "phone": "0901234567",
  "statement": "…",
  "availability": ["s-1", "s-2", "s-3"],
  "submittedAt": "2026-11-10T08:05:00+07:00",
  "status": "shortlisted",
  "note": null,
  "interview": null,
  "result": null,
  "assessment": null,
  "resultPublished": false
}
```

### Create A25 as studentA

```sh
curl -X POST /api/applications \
  -H "Authorization: Bearer {{token:studentA}}" \
  -F "campaignId=c-2026" \
  -F "positionId=p-events" \
  -F "studentId=24127000" \
  -F "studentEmail=studenta@clubflow.test" \
  -F "phone=0901234567" \
  -F "statement=I am passionate about event operations and would love to contribute to campus life logistics." \
  -F 'availability=["s-1","s-3"]' \
  -F "cv=@{{file:cv.pdf:1MB}};type=application/pdf"
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "id": "A25",
  "campaignId": "c-2026",
  "positionId": "p-events",
  "positionTitle": "Event Operations Coordinator",
  "applicantId": "u-studenta",
  "applicantName": "Student A",
  "studentId": "24127000",
  "studentEmail": "studenta@clubflow.test",
  "phone": "0901234567",
  "statement": "…",
  "availability": ["s-1", "s-3"],
  "submittedAt": "…",
  "status": "submitted",
  "interview": null,
  "result": null
}
```

## Shortlist A25 before generating

Before generating the draft we shortlist A25 so the schedule covers all three
shortlisted applications. This uses the decision endpoint defined in
04-applications.md.

```http
POST /api/applications/A25/decision
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "status": "shortlisted"
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "A25",
  "campaignId": "c-2026",
  "positionId": "p-events",
  "positionTitle": "Event Operations Coordinator",
  "applicantId": "u-studenta",
  "applicantName": "Student A",
  "studentId": "24127000",
  "studentEmail": "studenta@clubflow.test",
  "phone": "0901234567",
  "statement": "…",
  "availability": ["s-1", "s-3"],
  "submittedAt": "…",
  "status": "shortlisted",
  "note": null,
  "interview": null,
  "result": null,
  "assessment": null,
  "resultPublished": false
}
```

## `POST /api/campaigns/:id/schedule/generate`

**Who may call it:** Executive only.

**Path and query:** `/api/campaigns/:id/schedule/generate`, where `id` is the
campaign id. No query parameters.

**Request body:** JSON object.

| Field | Type | Required | Limits |
|---|---|---|---|
| `date` | string | yes | A calendar day in `YYYY-MM-DD` format. |
| `windowStart` | string | yes | Start of the interview window in `HH:MM` format (Vietnam time). |
| `windowEnd` | string | yes | End of the interview window in `HH:MM` format (Vietnam time). Must be after `windowStart`. |
| `slotDuration` | integer | yes | Must be 15, 20, or 30, and must match the campaign's saved interview-setup value. |
| `confirm` | boolean | no | Send `true` to replace an existing draft without a warning. If a draft exists and this is absent or `false`, the server answers `409`. |

After the schedule is confirmed, calling this endpoint answers `409`.

The generator applies first-fit scheduling over shortlisted applications in
ascending `submittedAt` order, then by application id (Q-01). It uses only the
interview slots that lie completely on `date` between `windowStart` and
`windowEnd` (Vietnam time). For each application it tries the earliest slot
first and, within a slot, the interviewers and the rooms in a fixed order. An
application with no usable slot in the window is Unassigned with a reason. An application becomes Proposed when a
valid slot, interviewer and room can be found. It becomes Unassigned when the
assigned interviewer has no free slot that matches the applicant's availability,
or when no room is free, or no interviewer covers the position. It is in
Conflict when two entries share an applicant, interviewer, or room and their
times overlap (BR-10, BR-11).

**Success — `200 OK`:** the generated schedule object.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `400` | `INVALID_JSON` | The request body is not valid JSON. |
| `400` | `VALIDATION` | A field breaks a rule; `error.fields` says which. |
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user is not an Executive. |
| `404` | `NOT_FOUND` | `id` does not identify a campaign. |
| `409` | `CONFLICT` | A draft already exists and `confirm: true` was not sent; or the schedule is already confirmed. |
| `500` | `INTERNAL` | Unexpected server error. |

Example — generate the initial draft. A01 and A02 are both from Student A.
u-int-content (covers p-content, p-design, p-events; available s-1 and s-2)
is assigned to A01 at s-1 → e-01 proposed. u-int-comms (covers
p-communications; available s-1, s-2, s-3) is assigned to A02 at s-1 →
e-02 conflict (Student A is already in e-01 at the same time). For A25
(p-events), u-int-content covers the position but Student A's availability for
A25 is `["s-1", "s-3"]`; intersecting with u-int-content's available slots
`["s-1", "s-2"]` gives only s-1, which is already taken by e-01; no remaining
slot matches → e-03 unassigned. The interviewer is identified on the entry
even though no slot can be assigned:

```http
POST /api/campaigns/c-2026/schedule/generate
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "date": "2026-11-20",
  "windowStart": "09:00",
  "windowEnd": "12:00",
  "slotDuration": 20
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "campaignId": "c-2026",
  "state": "draft",
  "date": "2026-11-20",
  "windowStart": "09:00",
  "windowEnd": "12:00",
  "slotDuration": 20,
  "entries": [
    {
      "id": "e-01",
      "applicationId": "A01",
      "applicantName": "Student A",
      "positionTitle": "Content Team Specialist",
      "interviewerId": "u-int-content",
      "interviewerName": "Content Interviewer",
      "room": "Room A-101",
      "start": "2026-11-20T09:00:00+07:00",
      "end": "2026-11-20T09:20:00+07:00",
      "status": "proposed",
      "reason": null
    },
    {
      "id": "e-02",
      "applicationId": "A02",
      "applicantName": "Student A",
      "positionTitle": "Communications Officer",
      "interviewerId": "u-int-comms",
      "interviewerName": "Communications Interviewer",
      "room": "Room B-202",
      "start": "2026-11-20T09:00:00+07:00",
      "end": "2026-11-20T09:20:00+07:00",
      "status": "conflict",
      "reason": "Student A already has an interview at 09:00–09:20 (e-01)."
    },
    {
      "id": "e-03",
      "applicationId": "A25",
      "applicantName": "Student A",
      "positionTitle": "Event Operations Coordinator",
      "interviewerId": "u-int-content",
      "interviewerName": "Content Interviewer",
      "room": null,
      "start": null,
      "end": null,
      "status": "unassigned",
      "reason": "No free slot matches both the applicant's availability and the interviewer's available slots."
    }
  ],
  "summary": {
    "proposed": 1,
    "unassigned": 1,
    "conflict": 1,
    "confirmed": 0,
    "total": 3
  }
}
```

Note: e-03 has an interviewer assigned (`u-int-content` covers p-events) but
no slot or room, because Student A's availability for A25 (`["s-1", "s-3"]`)
intersects u-int-content's available slots (`["s-1", "s-2"]`) only at s-1,
which is already occupied by e-01.

## `GET /api/campaigns/:id/schedule`

**Who may call it:** Executive only.

**Path and query:** `/api/campaigns/:id/schedule`, where `id` is the campaign
id. No query parameters.

**Request body:** none.

**Success — `200 OK`:** the current schedule object (draft or confirmed).
If no schedule has been generated yet the server answers `404`.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user is not an Executive. |
| `404` | `NOT_FOUND` | `id` does not identify a campaign, or no schedule has been generated yet. |
| `500` | `INTERNAL` | Unexpected server error. |

Example — read the draft after generation:

```http
GET /api/campaigns/c-2026/schedule
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "campaignId": "c-2026",
  "state": "draft",
  "date": "2026-11-20",
  "windowStart": "09:00",
  "windowEnd": "12:00",
  "slotDuration": 20,
  "entries": [
    {
      "id": "e-01",
      "applicationId": "A01",
      "applicantName": "Student A",
      "positionTitle": "Content Team Specialist",
      "interviewerId": "u-int-content",
      "interviewerName": "Content Interviewer",
      "room": "Room A-101",
      "start": "2026-11-20T09:00:00+07:00",
      "end": "2026-11-20T09:20:00+07:00",
      "status": "proposed",
      "reason": null
    },
    {
      "id": "e-02",
      "applicationId": "A02",
      "applicantName": "Student A",
      "positionTitle": "Communications Officer",
      "interviewerId": "u-int-comms",
      "interviewerName": "Communications Interviewer",
      "room": "Room B-202",
      "start": "2026-11-20T09:00:00+07:00",
      "end": "2026-11-20T09:20:00+07:00",
      "status": "conflict",
      "reason": "Student A already has an interview at 09:00–09:20 (e-01)."
    },
    {
      "id": "e-03",
      "applicationId": "A25",
      "applicantName": "Student A",
      "positionTitle": "Event Operations Coordinator",
      "interviewerId": "u-int-content",
      "interviewerName": "Content Interviewer",
      "room": null,
      "start": null,
      "end": null,
      "status": "unassigned",
      "reason": "No free slot matches both the applicant's availability and the interviewer's available slots."
    }
  ],
  "summary": {
    "proposed": 1,
    "unassigned": 1,
    "conflict": 1,
    "confirmed": 0,
    "total": 3
  }
}
```

## `POST /api/campaigns/:id/schedule/confirm` — REFUSED

**Who may call it:** Executive only.

**Path and query:** `/api/campaigns/:id/schedule/confirm`, where `id` is the
campaign id. No query parameters.

**Request body:** none.

**Preconditions (BR-13):**
1. The campaign is not accepting applications (`acceptingApplications: false`).
2. Every application in the campaign has a decision (none may be `submitted`).
3. Every shortlisted application has exactly one schedule entry.
4. The schedule has 0 Unassigned and 0 Conflict entries.

If any precondition fails the server answers `409` and names every entry that
is Unassigned or in Conflict and every application that is still `submitted`.

**Success — `200 OK`:** the confirmed schedule object (all entries `confirmed`,
`state: "confirmed"`).

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user is not an Executive. |
| `404` | `NOT_FOUND` | `id` does not identify a campaign, or no draft exists. |
| `409` | `CONFLICT` | One or more preconditions fail. `error.message` names every blocking application or entry. |
| `500` | `INTERNAL` | Unexpected server error. |

Example — **REFUSED**: the draft has e-02 in Conflict and e-03 Unassigned, and
the campaign is still accepting applications:

```http
POST /api/campaigns/c-2026/schedule/confirm
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "CONFLICT",
    "message": "Cannot confirm: the campaign is still accepting applications; e-02 (A02) is in Conflict; e-03 (A25) is Unassigned."
  }
}
```

## `PATCH /api/schedule/entries/:id`

**Who may call it:** Executive only. Only allowed while the schedule is in
`draft` state.

**Path and query:** `/api/schedule/entries/:id`, where `id` is the schedule
entry id. No query parameters.

**Request body:** JSON object with any combination of the updatable fields.

| Field | Type | Required | Limits |
|---|---|---|---|
| `interviewerId` | string or `null` | no | Must identify an interviewer-role user who covers the entry's position, or `null` to unassign. |
| `slotId` | string or `null` | no | Must be a slot id from the campaign's interview setup that is in both the applicant's availability and the assigned interviewer's available slots (BR-10), or `null` to unassign the time. |
| `room` | string or `null` | no | Must be one of the fixed room names, or `null` to unassign. |

A manual edit must respect both parties' availability: the assigned slot has to
be one the applicant chose and one the interviewer declared. Assigning a slot
outside either availability answers `400 VALIDATION` on `slotId`.

After saving, the server rechecks all entries in the draft for conflicts and
unassigned state, and returns the updated full schedule object so the client
can refresh the view in one request. The recheck never assigns a slot on its
own: an entry that lost its slot stays Unassigned until the Executive assigns
one.

If the schedule is confirmed, the endpoint answers `409`.

**Success — `200 OK`:** the updated schedule object (all entries, with
recomputed statuses).

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `400` | `INVALID_JSON` | The request body is not valid JSON. |
| `400` | `VALIDATION` | A field value breaks a rule; `error.fields` says which. |
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user is not an Executive. |
| `404` | `NOT_FOUND` | `id` does not identify a schedule entry. |
| `409` | `CONFLICT` | The schedule has been confirmed; it is read-only. |
| `500` | `INTERNAL` | Unexpected server error. |

Example — **Resolve** the conflict on e-02: move it to slot s-3
(09:40–10:00). s-3 is in u-int-comms' available slots (`["s-1", "s-2",
"s-3"]`) and in A02's availability (`["s-1", "s-2", "s-3"]`); Room B-202 is
free at s-3; Student A is free at s-3 (e-01 ends at 09:20). The re-check
clears the conflict; e-01 stays at s-1 and e-03 stays unassigned (s-1 is
still occupied by e-01):

```http
PATCH /api/schedule/entries/e-02
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "slotId": "s-3"
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "campaignId": "c-2026",
  "state": "draft",
  "date": "2026-11-20",
  "windowStart": "09:00",
  "windowEnd": "12:00",
  "slotDuration": 20,
  "entries": [
    {
      "id": "e-01",
      "applicationId": "A01",
      "applicantName": "Student A",
      "positionTitle": "Content Team Specialist",
      "interviewerId": "u-int-content",
      "interviewerName": "Content Interviewer",
      "room": "Room A-101",
      "start": "2026-11-20T09:00:00+07:00",
      "end": "2026-11-20T09:20:00+07:00",
      "status": "proposed",
      "reason": null
    },
    {
      "id": "e-02",
      "applicationId": "A02",
      "applicantName": "Student A",
      "positionTitle": "Communications Officer",
      "interviewerId": "u-int-comms",
      "interviewerName": "Communications Interviewer",
      "room": "Room B-202",
      "start": "2026-11-20T09:40:00+07:00",
      "end": "2026-11-20T10:00:00+07:00",
      "status": "proposed",
      "reason": null
    },
    {
      "id": "e-03",
      "applicationId": "A25",
      "applicantName": "Student A",
      "positionTitle": "Event Operations Coordinator",
      "interviewerId": "u-int-content",
      "interviewerName": "Content Interviewer",
      "room": null,
      "start": null,
      "end": null,
      "status": "unassigned",
      "reason": "No free slot matches both the applicant's availability and the interviewer's available slots."
    }
  ],
  "summary": {
    "proposed": 2,
    "unassigned": 1,
    "conflict": 0,
    "confirmed": 0,
    "total": 3
  }
}
```

Example — **Edit** the proposed entry e-01: move it to slot s-2 (09:20–09:40)
in Room B-202. s-2 is in u-int-content's available slots (`["s-1", "s-2"]`)
and in A01's availability; Room B-202 is free at s-2 (e-02 is at s-3); no
conflicts. This frees s-1, the only slot both Student A (for A25) and
u-int-content share, for the next step. e-03 stays unassigned until a slot is
assigned to it:

```http
PATCH /api/schedule/entries/e-01
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "slotId": "s-2",
  "room": "Room B-202"
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "campaignId": "c-2026",
  "state": "draft",
  "date": "2026-11-20",
  "windowStart": "09:00",
  "windowEnd": "12:00",
  "slotDuration": 20,
  "entries": [
    {
      "id": "e-01",
      "applicationId": "A01",
      "applicantName": "Student A",
      "positionTitle": "Content Team Specialist",
      "interviewerId": "u-int-content",
      "interviewerName": "Content Interviewer",
      "room": "Room B-202",
      "start": "2026-11-20T09:20:00+07:00",
      "end": "2026-11-20T09:40:00+07:00",
      "status": "proposed",
      "reason": null
    },
    {
      "id": "e-02",
      "applicationId": "A02",
      "applicantName": "Student A",
      "positionTitle": "Communications Officer",
      "interviewerId": "u-int-comms",
      "interviewerName": "Communications Interviewer",
      "room": "Room B-202",
      "start": "2026-11-20T09:40:00+07:00",
      "end": "2026-11-20T10:00:00+07:00",
      "status": "proposed",
      "reason": null
    },
    {
      "id": "e-03",
      "applicationId": "A25",
      "applicantName": "Student A",
      "positionTitle": "Event Operations Coordinator",
      "interviewerId": "u-int-content",
      "interviewerName": "Content Interviewer",
      "room": null,
      "start": null,
      "end": null,
      "status": "unassigned",
      "reason": "No slot assigned yet; assign one manually."
    }
  ],
  "summary": {
    "proposed": 2,
    "unassigned": 1,
    "conflict": 0,
    "confirmed": 0,
    "total": 3
  }
}
```

Example — **+ Assign Slot** for the unassigned entry e-03: assign slot s-1
(09:00–09:20) and Room A-101. s-1 is in Student A's availability for A25
(`["s-1", "s-3"]`) and in u-int-content's available slots (`["s-1", "s-2"]`),
and it was freed when e-01 moved to s-2. No conflicts arise: u-int-content is
free at s-1 (e-01 is at s-2), Room A-101 is free at s-1, and Student A is free
at s-1 (e-01 at s-2, e-02 at s-3). The entry becomes `proposed`:

```http
PATCH /api/schedule/entries/e-03
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "slotId": "s-1",
  "room": "Room A-101"
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "campaignId": "c-2026",
  "state": "draft",
  "date": "2026-11-20",
  "windowStart": "09:00",
  "windowEnd": "12:00",
  "slotDuration": 20,
  "entries": [
    {
      "id": "e-01",
      "applicationId": "A01",
      "applicantName": "Student A",
      "positionTitle": "Content Team Specialist",
      "interviewerId": "u-int-content",
      "interviewerName": "Content Interviewer",
      "room": "Room B-202",
      "start": "2026-11-20T09:20:00+07:00",
      "end": "2026-11-20T09:40:00+07:00",
      "status": "proposed",
      "reason": null
    },
    {
      "id": "e-02",
      "applicationId": "A02",
      "applicantName": "Student A",
      "positionTitle": "Communications Officer",
      "interviewerId": "u-int-comms",
      "interviewerName": "Communications Interviewer",
      "room": "Room B-202",
      "start": "2026-11-20T09:40:00+07:00",
      "end": "2026-11-20T10:00:00+07:00",
      "status": "proposed",
      "reason": null
    },
    {
      "id": "e-03",
      "applicationId": "A25",
      "applicantName": "Student A",
      "positionTitle": "Event Operations Coordinator",
      "interviewerId": "u-int-content",
      "interviewerName": "Content Interviewer",
      "room": "Room A-101",
      "start": "2026-11-20T09:00:00+07:00",
      "end": "2026-11-20T09:20:00+07:00",
      "status": "proposed",
      "reason": null
    }
  ],
  "summary": {
    "proposed": 3,
    "unassigned": 0,
    "conflict": 0,
    "confirmed": 0,
    "total": 3
  }
}
```

The final draft: e-03 (A25) at 09:00–09:20 in Room A-101, e-01 (A01) at
09:20–09:40 in Room B-202, e-02 (A02) at 09:40–10:00 in Room B-202. All three
entries are `proposed`, all in slots both parties declared available.

## `POST /api/campaigns/:id/schedule/save`

**Who may call it:** Executive only.

**Path and query:** `/api/campaigns/:id/schedule/save`, where `id` is the
campaign id. No query parameters.

**Request body:** none. The server persists the in-memory draft as-is — no
entries are changed.

**Success — `200 OK`:** the saved schedule object.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user is not an Executive. |
| `404` | `NOT_FOUND` | `id` does not identify a campaign, or no draft exists. |
| `409` | `CONFLICT` | The schedule has been confirmed; nothing to save. |
| `500` | `INTERNAL` | Unexpected server error. |

Example — save the current draft (all 3 entries proposed, no conflicts):

```http
POST /api/campaigns/c-2026/schedule/save
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "campaignId": "c-2026",
  "state": "draft",
  "date": "2026-11-20",
  "windowStart": "09:00",
  "windowEnd": "12:00",
  "slotDuration": 20,
  "entries": [
    {
      "id": "e-01",
      "applicationId": "A01",
      "applicantName": "Student A",
      "positionTitle": "Content Team Specialist",
      "interviewerId": "u-int-content",
      "interviewerName": "Content Interviewer",
      "room": "Room B-202",
      "start": "2026-11-20T09:20:00+07:00",
      "end": "2026-11-20T09:40:00+07:00",
      "status": "proposed",
      "reason": null
    },
    {
      "id": "e-02",
      "applicationId": "A02",
      "applicantName": "Student A",
      "positionTitle": "Communications Officer",
      "interviewerId": "u-int-comms",
      "interviewerName": "Communications Interviewer",
      "room": "Room B-202",
      "start": "2026-11-20T09:40:00+07:00",
      "end": "2026-11-20T10:00:00+07:00",
      "status": "proposed",
      "reason": null
    },
    {
      "id": "e-03",
      "applicationId": "A25",
      "applicantName": "Student A",
      "positionTitle": "Event Operations Coordinator",
      "interviewerId": "u-int-content",
      "interviewerName": "Content Interviewer",
      "room": "Room A-101",
      "start": "2026-11-20T09:00:00+07:00",
      "end": "2026-11-20T09:20:00+07:00",
      "status": "proposed",
      "reason": null
    }
  ],
  "summary": {
    "proposed": 3,
    "unassigned": 0,
    "conflict": 0,
    "confirmed": 0,
    "total": 3
  }
}
```

## `GET /api/campaigns/:id/schedule/export`

**Who may call it:** Executive only.

**Path and query:** `/api/campaigns/:id/schedule/export`, where `id` is the
campaign id. No query parameters.

**Request body:** none.

**Success — `200 OK`:** a `text/csv` file. The first row is the header:
`entryId,applicationId,applicantName,positionTitle,interviewerName,room,start,end,status`.
Every subsequent row is one schedule entry. Fields that are `null` are exported
as empty strings. The file uses UTF-8 encoding with CRLF line endings (BR-14).

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user is not an Executive. |
| `404` | `NOT_FOUND` | `id` does not identify a campaign, or no schedule exists. |
| `500` | `INTERNAL` | Unexpected server error. |

Example — export the schedule table:

```http
GET /api/campaigns/c-2026/schedule/export
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: text/csv
```

## Closing applications

Before confirming, the campaign must have `acceptingApplications: false`
(BR-13). The Executive sets `closesAt` to an earlier time on the published
campaign using `PUT /api/campaigns/:id` (defined in `02-campaigns.md`),
causing the server to set `acceptingApplications` to `false`. All other
campaign fields are sent unchanged.

```http
PUT /api/campaigns/c-2026
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "name": "SAB Recruitment 2026",
  "club": "Student Activities Board (SAB)",
  "description": "Join our student community and help organize creative campus events, lead impactful multimedia storytelling, and foster campus life across university cohorts.",
  "instructions": "complete the form, submit a motivation statement (max 300 words), and attach your CV as a PDF (max 5 MB).",
  "opensAt": "2026-11-02T00:00:00+07:00",
  "closesAt": "2026-11-14T00:00:00+07:00",
  "positions": [
    {
      "id": "p-content",
      "department": "Media & Communications",
      "title": "Content Team Specialist",
      "quota": 3,
      "description": "Write engaging social media posts, press copy, and brainstorm thematic campaign narratives.",
      "requirements": "Strong copywriting skills, familiarity with university channels, creative storytelling"
    },
    {
      "id": "p-events",
      "department": "Logistics & Planning",
      "title": "Event Operations Coordinator",
      "quota": 5,
      "description": "Support on-ground logistics, venue booking coordination, and stage management during events.",
      "requirements": "Teamwork, problem-solving under pressure, on-site event coordination experience"
    },
    {
      "id": "p-design",
      "department": "Creative Arts",
      "title": "Media & Visual Designer",
      "quota": 2,
      "description": "Produce poster designs, stage visuals, digital flyers, and assist with club event photography.",
      "requirements": "Proficiency in Canva / Adobe Creative Suite, basic photography, visual design portfolio"
    },
    {
      "id": "p-communications",
      "department": "Media & Communications",
      "title": "Communications Officer",
      "quota": 2,
      "description": "Write announcements, run the club's social channels and answer applicants' questions.",
      "requirements": "Clear writing, reliable replies, basic social-media experience."
    }
  ]
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "c-2026",
  "name": "SAB Recruitment 2026",
  "club": "Student Activities Board (SAB)",
  "description": "Join our student community and help organize creative campus events, lead impactful multimedia storytelling, and foster campus life across university cohorts.",
  "instructions": "complete the form, submit a motivation statement (max 300 words), and attach your CV as a PDF (max 5 MB).",
  "opensAt": "2026-11-02T00:00:00+07:00",
  "closesAt": "2026-11-14T00:00:00+07:00",
  "status": "published",
  "acceptingApplications": false,
  "positions": [
    {
      "id": "p-content",
      "department": "Media & Communications",
      "title": "Content Team Specialist",
      "quota": 3,
      "description": "Write engaging social media posts, press copy, and brainstorm thematic campaign narratives.",
      "requirements": "Strong copywriting skills, familiarity with university channels, creative storytelling"
    },
    {
      "id": "p-events",
      "department": "Logistics & Planning",
      "title": "Event Operations Coordinator",
      "quota": 5,
      "description": "Support on-ground logistics, venue booking coordination, and stage management during events.",
      "requirements": "Teamwork, problem-solving under pressure, on-site event coordination experience"
    },
    {
      "id": "p-design",
      "department": "Creative Arts",
      "title": "Media & Visual Designer",
      "quota": 2,
      "description": "Produce poster designs, stage visuals, digital flyers, and assist with club event photography.",
      "requirements": "Proficiency in Canva / Adobe Creative Suite, basic photography, visual design portfolio"
    },
    {
      "id": "p-communications",
      "department": "Media & Communications",
      "title": "Communications Officer",
      "quota": 2,
      "description": "Write announcements, run the club's social channels and answer applicants' questions.",
      "requirements": "Clear writing, reliable replies, basic social-media experience."
    }
  ]
}
```

This also demonstrates the closed-campaign apply error described in
04-applications.md. Attempting to apply after this point answers `409`:

```sh
curl -X POST /api/applications \
  -H "Authorization: Bearer {{token:studentA}}" \
  -F "campaignId=c-2026" \
  -F "positionId=p-design" \
  -F "studentId=24127000" \
  -F "studentEmail=studenta@clubflow.test" \
  -F "phone=0901234567" \
  -F "statement=I want to apply for design." \
  -F 'availability=["s-1"]' \
  -F "cv=@{{file:cv.pdf:1MB}};type=application/pdf"
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "CONFLICT",
    "message": "This campaign is no longer accepting applications."
  }
}
```

## `POST /api/campaigns/:id/schedule/confirm` — SUCCEEDS

The draft now has 3 Proposed entries, 0 Unassigned, 0 Conflict. The campaign
is closed. All 25 applications are decided: A01, A02, A25 are `shortlisted`;
A03–A24 are `rejected`. All preconditions of BR-13 pass.

```http
POST /api/campaigns/c-2026/schedule/confirm
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "campaignId": "c-2026",
  "state": "confirmed",
  "date": "2026-11-20",
  "windowStart": "09:00",
  "windowEnd": "12:00",
  "slotDuration": 20,
  "entries": [
    {
      "id": "e-01",
      "applicationId": "A01",
      "applicantName": "Student A",
      "positionTitle": "Content Team Specialist",
      "interviewerId": "u-int-content",
      "interviewerName": "Content Interviewer",
      "room": "Room B-202",
      "start": "2026-11-20T09:20:00+07:00",
      "end": "2026-11-20T09:40:00+07:00",
      "status": "confirmed",
      "reason": null
    },
    {
      "id": "e-02",
      "applicationId": "A02",
      "applicantName": "Student A",
      "positionTitle": "Communications Officer",
      "interviewerId": "u-int-comms",
      "interviewerName": "Communications Interviewer",
      "room": "Room B-202",
      "start": "2026-11-20T09:40:00+07:00",
      "end": "2026-11-20T10:00:00+07:00",
      "status": "confirmed",
      "reason": null
    },
    {
      "id": "e-03",
      "applicationId": "A25",
      "applicantName": "Student A",
      "positionTitle": "Event Operations Coordinator",
      "interviewerId": "u-int-content",
      "interviewerName": "Content Interviewer",
      "room": "Room A-101",
      "start": "2026-11-20T09:00:00+07:00",
      "end": "2026-11-20T09:20:00+07:00",
      "status": "confirmed",
      "reason": null
    }
  ],
  "summary": {
    "proposed": 0,
    "unassigned": 0,
    "conflict": 0,
    "confirmed": 3,
    "total": 3
  }
}
```

After confirmation the same applicant, Student A, has three interviews at
three different times: A25 (e-03) at 09:00–09:20 in Room A-101, A01 (e-01) at
09:20–09:40 in Room B-202, and A02 (e-02) at 09:40–10:00 in Room B-202. A
decision on one never changed the other (BR-07). The schedule cannot be edited
or regenerated.

Example — editing an entry after confirmation answers `409`:

```http
PATCH /api/schedule/entries/e-01
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "room": "Room A-101"
}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "CONFLICT",
    "message": "The schedule has been confirmed and is read-only."
  }
}
```

Example — regenerating the draft after confirmation also answers `409`:

```http
POST /api/campaigns/c-2026/schedule/generate
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "date": "2026-11-20",
  "windowStart": "09:00",
  "windowEnd": "12:00",
  "slotDuration": 20,
  "confirm": true
}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "CONFLICT",
    "message": "The schedule has been confirmed and is read-only."
  }
}
```

## Interviewer's assigned interviews

After confirmation the Interviewer retrieves their assigned interviews (endpoint
defined in `06-assessments.md`), ordered by start time. u-int-content runs
e-03 (A25) at 09:00 and e-01 (A01) at 09:20:

```http
GET /api/interviews/mine
Authorization: Bearer {{token:int-content}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "items": [
    {
      "id": "e-03",
      "applicationId": "A25",
      "applicantName": "Student A",
      "positionTitle": "Event Operations Coordinator",
      "room": "Room A-101",
      "start": "2026-11-20T09:00:00+07:00",
      "end": "2026-11-20T09:20:00+07:00",
      "assessment": null
    },
    {
      "id": "e-01",
      "applicationId": "A01",
      "applicantName": "Student A",
      "positionTitle": "Content Team Specialist",
      "room": "Room B-202",
      "start": "2026-11-20T09:20:00+07:00",
      "end": "2026-11-20T09:40:00+07:00",
      "assessment": null
    }
  ]
}
```

## What the applicant sees once confirmed

```http
GET /api/applications/mine
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "items": [
    {
      "id": "A01",
      "campaignId": "c-2026",
      "positionId": "p-content",
      "positionTitle": "Content Team Specialist",
      "submittedAt": "2026-11-10T08:00:00+07:00",
      "status": "shortlisted",
      "interview": {
        "start": "2026-11-20T09:20:00+07:00",
        "end": "2026-11-20T09:40:00+07:00",
        "room": "Room B-202"
      },
      "result": null
    },
    {
      "id": "A02",
      "campaignId": "c-2026",
      "positionId": "p-communications",
      "positionTitle": "Communications Officer",
      "submittedAt": "2026-11-10T08:05:00+07:00",
      "status": "shortlisted",
      "interview": {
        "start": "2026-11-20T09:40:00+07:00",
        "end": "2026-11-20T10:00:00+07:00",
        "room": "Room B-202"
      },
      "result": null
    },
    {
      "id": "A25",
      "campaignId": "c-2026",
      "positionId": "p-events",
      "positionTitle": "Event Operations Coordinator",
      "submittedAt": "…",
      "status": "shortlisted",
      "interview": {
        "start": "2026-11-20T09:00:00+07:00",
        "end": "2026-11-20T09:20:00+07:00",
        "room": "Room A-101"
      },
      "result": null
    }
  ]
}
```

A25 (e-03) is confirmed at 09:00–09:20 in Room A-101, A01 (e-01) at
09:20–09:40 in Room B-202, and A02 (e-02) at 09:40–10:00 in Room B-202 —
the same applicant, three positions, three consecutive slots, no overlap. Both
rooms are from the setup's room list (`["Room A-101", "Room B-202"]`), and
every slot is within both the applicant's and the interviewer's declared
availability.

## Changes

- 2026-11-29: Added the `assessment` field to the items of the `GET /api/interviews/mine` example, as 06 requires (commit 2254827). (recorded 2026-11-29)
- 2026-11-29: Added `assessment` and `resultPublished` to the Executive-view examples that show an application, as 06 defines (commit a1c4cc6). (recorded 2026-11-29)
- 2026-11-29: The mock's `POST /api/campaigns/:id/schedule/generate` now returns the draft of the contract example (one proposed, one conflict, one unassigned); first-fit gave no conflict, so the screen could not show Resolve and + Assign Slot (commit 7041b92). (recorded 2026-11-29)
- 2026-11-29: The mock accepts the optional `MOCK_SCENARIO=schedule`, which starts with A01, A02 and A25 shortlisted so that the schedule screens can be walked without the examples of 04; the contract is unchanged (commit 579cea7). (recorded 2026-11-29)

- 2026-12-04: Added setup requests at the top so the file runs on a fresh seed.
- 2026-12-26: POST /api/campaigns/:id/schedule/generate uses only the slots inside `date`, `windowStart` and `windowEnd`, and tries the earliest slot first (Q-01). Why: the contract did not say how the window is used, and the server ignored it.
