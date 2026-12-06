# Assessments and results

These examples start from a fresh seed and run the full chain to establish a confirmed schedule.

All answers in this file are JSON. Error answers use the shared error shape in
[README.md](./README.md#the-error-shape). The assessment and result stages are
separate: an Interviewer may submit one assessment for an assigned confirmed
interview, and the Executive records and later publishes each final result.

## Assessment object

| Field | Type | Meaning |
|---|---|---|
| `interviewId` | string | Confirmed schedule entry id. |
| `applicationId` | string | Application assessed in that interview. |
| `comment` | string | Interviewer's required 1–2000-character comment. |
| `score` | integer or `null` | Optional score from 1 to 5. |
| `suggestion` | `"pass"`, `"fail"`, or `null` | Optional Interviewer suggestion; it is not the final result. |
| `submittedAt` | ISO 8601 date-time string with offset | When the assessment was submitted. |

## Additions to the application object

The following fields add to the object documented in
[04-applications.md](./04-applications.md#the-application-object). They are
included in the **Executive view** only unless stated otherwise.

| Field | Type | Meaning and visibility |
|---|---|---|
| `assessment` | assessment object or `null` | The submitted assessment for the application's confirmed interview, or `null`. Executive only. |
| `result` | `"pass"`, `"fail"`, or `null` | The recorded final result; `null` until recorded. The Applicant sees it only after publication. |
| `resultPublished` | boolean | Whether the recorded result has been published. Executive only. |

The Applicant never sees `assessment`, and sees `result` only after
publication. The Interviewer never sees `result`, `note`, `studentEmail`, or
`phone`.

## Set up the state for this file's examples

These examples run the full chain from 05-schedule.md to establish a confirmed schedule.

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
  "status": "shortlisted",
  …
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
  "status": "shortlisted",
  …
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
  "status": "submitted",
  …
}
```

### Shortlist A25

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
  "resultPublished": false,
  …
}
```

### Generate the draft schedule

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
  "entries": [
    {
      "id": "e-01",
      "applicationId": "A01",
      "status": "proposed",
      …
    },
    {
      "id": "e-02",
      "applicationId": "A02",
      "status": "conflict",
      …
    },
    {
      "id": "e-03",
      "applicationId": "A25",
      "status": "unassigned",
      …
    }
  ],
  …
}
```

### Resolve e-02 to s-3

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
  "entries": [
    {
      "id": "e-01",
      "status": "proposed",
      …
    },
    {
      "id": "e-02",
      "status": "proposed",
      …
    },
    {
      "id": "e-03",
      "status": "unassigned",
      …
    }
  ],
  …
}
```

### Edit e-01 to s-2 + Room B-202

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
  "entries": [
    {
      "id": "e-01",
      "status": "proposed",
      …
    },
    {
      "id": "e-02",
      "status": "proposed",
      …
    },
    {
      "id": "e-03",
      "status": "unassigned",
      …
    }
  ],
  …
}
```

### Assign e-03 to s-1 + Room A-101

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
  "entries": [
    {
      "id": "e-01",
      "applicationId": "A01",
      "status": "proposed",
      …
    },
    {
      "id": "e-02",
      "applicationId": "A02",
      "status": "proposed",
      …
    },
    {
      "id": "e-03",
      "applicationId": "A25",
      "status": "proposed",
      …
    }
  ],
  …
}
```

### Close applications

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
  "acceptingApplications": false,
  …
}
```

### Confirm the schedule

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
  "entries": [
    {
      "id": "e-01",
      "applicationId": "A01",
      "status": "confirmed",
      …
    },
    {
      "id": "e-02",
      "applicationId": "A02",
      "status": "confirmed",
      …
    },
    {
      "id": "e-03",
      "applicationId": "A25",
      "status": "confirmed",
      …
    }
  ],
  …
}
```

## `GET /api/interviews/mine`

**Who may call it:** Interviewer only.

**Path and query:** `/api/interviews/mine`; no path parameters or query
parameters.

**Request body:** none.

**Success — `200 OK`:** `{ "items": [...] }`, ordered by `start` ascending.
Each item has the fields in the `05-schedule.md` interview example (`id`,
`applicationId`, `applicantName`, `positionTitle`, `room`, `start`, and `end`)
plus `assessment`, which is `null` or an assessment object. Before the schedule
is confirmed, the answer is `{ "items": [] }`.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user is not an Interviewer. |
| `500` | `INTERNAL` | Unexpected server error. |

The `GET /api/interviews/mine` example in `05-schedule.md` should add
`"assessment": null` to each item when its owner next updates that file.

Example — u-int-comms retrieves its one assigned interview (e-02):

```http
GET /api/interviews/mine
Authorization: Bearer {{token:int-comms}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "items": [
    {
      "id": "e-02",
      "applicationId": "A02",
      "applicantName": "Student A",
      "positionTitle": "Communications Officer",
      "room": "Room B-202",
      "start": "2026-11-20T09:40:00+07:00",
      "end": "2026-11-20T10:00:00+07:00",
      "assessment": null,
      …
    }
  ]
}
```

## `POST /api/interviews/:id/assessment`

**Who may call it:** only the Interviewer assigned to the confirmed interview.

**Path and query:** `/api/interviews/:id/assessment`, where `id` is the
schedule entry id (for example, `e-01`), not the application id. No query
parameters.

**Request body:** JSON object.

| Field | Type | Required | Limits |
|---|---|---|---|
| `comment` | string | yes | 1–2000 characters. |
| `score` | integer | no | 1–5. |
| `suggestion` | string | no | `pass` or `fail`. |

Score and suggestion are optional; the comment is the simple required
assessment form. There is one assessment per interview.

**Success — `201 Created`:** the assessment object. An omitted `score` or
`suggestion` is returned as `null`.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `400` | `VALIDATION` | `comment`, `score`, or `suggestion` is invalid. |
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user is not the Interviewer assigned to this interview, or is not an Interviewer. |
| `404` | `NOT_FOUND` | `id` does not identify a schedule entry. |
| `409` | `CONFLICT` | The schedule is not confirmed, or this interview already has an assessment. |
| `500` | `INTERNAL` | Unexpected server error. |

Example — u-int-content assesses e-01:

```http
POST /api/interviews/e-01/assessment
Authorization: Bearer {{token:int-content}}
Content-Type: application/json

{
  "comment": "Clear examples, thoughtful answers, and strong copywriting skills.",
  "score": 5,
  "suggestion": "pass"
}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "interviewId": "e-01",
  "applicationId": "A01",
  "comment": "Clear examples, thoughtful answers, and strong copywriting skills.",
  "score": 5,
  "suggestion": "pass",
  "submittedAt": "2026-11-20T10:30:00+07:00"
}
```

Example — the same assessment again is refused:

```http
POST /api/interviews/e-01/assessment
Authorization: Bearer {{token:int-content}}
Content-Type: application/json

{
  "comment": "A second assessment must not replace the first."
}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "CONFLICT",
    "message": "This interview already has an assessment."
  }
}
```

Example — u-int-comms is not assigned to e-01:

```http
POST /api/interviews/e-01/assessment
Authorization: Bearer {{token:int-comms}}
Content-Type: application/json

{
  "comment": "This interviewer is not assigned to this interview."
}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{
  "error": {
    "code": "FORBIDDEN",
    "message": "You are not assigned to this interview."
  }
}
```

Example — comment is required:

```http
POST /api/interviews/e-02/assessment
Authorization: Bearer {{token:int-comms}}
Content-Type: application/json

{
  "score": 4
}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION",
    "message": "The assessment has invalid fields.",
    "fields": {
      "comment": "Comment is required."
    }
  }
}
```

Example — unknown interview:

```http
POST /api/interviews/e-99/assessment
Authorization: Bearer {{token:int-content}}
Content-Type: application/json

{
  "comment": "This interview does not exist."
}
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{
  "error": {
    "code": "NOT_FOUND",
    "message": "Interview e-99 was not found."
  }
}
```

Example — no token:

```http
POST /api/interviews/e-02/assessment
Content-Type: application/json

{
  "comment": "Authentication is required first."
}
```

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{
  "error": {
    "code": "UNAUTHENTICATED",
    "message": "Authentication is required."
  }
}
```

Example — an Applicant cannot assess an interview:

```http
POST /api/interviews/e-02/assessment
Authorization: Bearer {{token:studentA}}
Content-Type: application/json

{
  "comment": "Applicants cannot submit assessments."
}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{
  "error": {
    "code": "FORBIDDEN",
    "message": "Only the assigned Interviewer may submit an assessment."
  }
}
```

## `PUT /api/applications/:id/result`

**Who may call it:** Executive only.

**Path and query:** `/api/applications/:id/result`, where `id` is the
application id. No query parameters.

**Request body:** JSON object.

| Field | Type | Required | Limits |
|---|---|---|---|
| `result` | string | yes | `pass` or `fail`. |

The application must be `shortlisted` and its campaign's schedule must be
confirmed. The Executive may change a recorded result until publication; after
publication it is read-only. Recording a result does not expose it to the
Applicant.

**Success — `200 OK`:** the application object in the Executive view.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `400` | `VALIDATION` | `result` is missing or is not `pass` or `fail`. |
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user is not an Executive. |
| `404` | `NOT_FOUND` | `id` does not identify an application. |
| `409` | `CONFLICT` | The application is not shortlisted, the schedule is not confirmed, or results have been published. |
| `500` | `INTERNAL` | Unexpected server error. |

## `POST /api/campaigns/:id/results/publish`

**Who may call it:** Executive only.

**Path and query:** `/api/campaigns/:id/results/publish`, where `id` is the
campaign id. No query parameters.

**Request body:** none.

All shortlisted applications must have a recorded result. Publication creates
one in-app notification for each published result; it sends no e-mail.

**Success — `200 OK`:**

```json
{ "campaignId": "c-2026", "published": 3 }
```

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user is not an Executive. |
| `404` | `NOT_FOUND` | `id` does not identify a campaign. |
| `409` | `CONFLICT` | A shortlisted application has no recorded result (the message names each one), or results were already published. |
| `500` | `INTERNAL` | Unexpected server error. |

## `GET /api/notifications`

**Who may call it:** Applicant only.

**Path and query:** `/api/notifications`; no path parameters or query
parameters.

**Request body:** none.

**Success — `200 OK`:** `{ "items": [...] }`, containing only the caller's
notifications, newest first. Each item has `id`, `applicationId`, `message`,
`read` (a boolean: `false` until the Applicant marks the notification as
read), and `createdAt`. Before results are published, the answer is
`{ "items": [] }`. The message names the position and the published result.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user is not an Applicant. |
| `500` | `INTERNAL` | Unexpected server error. |

Example — Student A has no notifications before publication:

```http
GET /api/notifications
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{ "items": [] }
```

Example — publication is refused while every shortlisted application lacks a result:

```http
POST /api/campaigns/c-2026/results/publish
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "CONFLICT",
    "message": "Results are missing for shortlisted applications A01, A02, A25."
  }
}
```

Example — record A01 as Pass:

```http
PUT /api/applications/A01/result
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{ "result": "pass" }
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
  "interview": { "start": "2026-11-20T09:20:00+07:00", "end": "2026-11-20T09:40:00+07:00", "room": "Room B-202" },
  "assessment": {
    "interviewId": "e-01",
    "applicationId": "A01",
    "comment": "Clear examples, thoughtful answers, and strong copywriting skills.",
    "score": 5,
    "suggestion": "pass",
    "submittedAt": "2026-11-20T10:30:00+07:00"
  },
  "result": "pass",
  "resultPublished": false
}
```

Example — record A02 as Fail:

```http
PUT /api/applications/A02/result
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{ "result": "fail" }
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
  "interview": { "start": "2026-11-20T09:40:00+07:00", "end": "2026-11-20T10:00:00+07:00", "room": "Room B-202" },
  "assessment": null,
  "result": "fail",
  "resultPublished": false
}
```

Example — record A25 as Pass:

```http
PUT /api/applications/A25/result
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{ "result": "pass" }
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
  "interview": { "start": "2026-11-20T09:00:00+07:00", "end": "2026-11-20T09:20:00+07:00", "room": "Room A-101" },
  "assessment": null,
  "result": "pass",
  "resultPublished": false
}
```

Example — result must be Pass or Fail:

```http
PUT /api/applications/A01/result
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{ "result": "maybe" }
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION",
    "message": "The result has invalid fields.",
    "fields": {
      "result": "Must be pass or fail."
    }
  }
}
```

Example — an Applicant cannot record a result:

```http
PUT /api/applications/A01/result
Authorization: Bearer {{token:studentA}}
Content-Type: application/json

{ "result": "pass" }
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{
  "error": {
    "code": "FORBIDDEN",
    "message": "Only an Executive may record results."
  }
}
```

Example — publish the three recorded results:

```http
POST /api/campaigns/c-2026/results/publish
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{ "campaignId": "c-2026", "published": 3 }
```

Example — results cannot be published twice:

```http
POST /api/campaigns/c-2026/results/publish
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "CONFLICT",
    "message": "Results have already been published."
  }
}
```

Example — Student A sees one newest-first in-app notification per result:

```http
GET /api/notifications
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "items": [
    {
      "id": "n-03",
      "applicationId": "A25",
      "message": "Your result for Event Operations Coordinator is Pass.",
      "read": false,
      "createdAt": "2026-11-20T12:00:02+07:00"
    },
    {
      "id": "n-02",
      "applicationId": "A02",
      "message": "Your result for Communications Officer is Fail.",
      "read": false,
      "createdAt": "2026-11-20T12:00:01+07:00"
    },
    {
      "id": "n-01",
      "applicationId": "A01",
      "message": "Your result for Content Team Specialist is Pass.",
      "read": false,
      "createdAt": "2026-11-20T12:00:00+07:00"
    }
  ]
}
```

Example — Student A's applications now show only the published results:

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
      "result": "pass"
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
      "result": "fail"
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
      "result": "pass"
    }
  ]
}
```
## `PATCH /api/notifications/:id/read`

**Who may call it:** Applicant only, for their own notifications.

**Path and query:** `/api/notifications/:id/read`, where `id` is the notification id; no query parameters.

**Request body:** none.

The notification is marked as read. Calling it again for a notification that is already read changes nothing and answers `200`.

**Success — `200 OK`:** the notification object, with `read` `true`.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | The signed-in user is not an Applicant, or the notification belongs to another Applicant. |
| `404` | `NOT_FOUND` | `id` does not identify a notification. |
| `500` | `INTERNAL` | Unexpected server error. |

Example — Student A marks the first notification of the example above as read (copy its `id`, `applicationId`, `message` and `createdAt` from that example):

```http
PATCH /api/notifications/n-03/read
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "n-03",
  "applicationId": "A25",
  "message": "Your result for Event Operations Coordinator is Pass.",
  "read": true,
  "createdAt": "2026-11-20T12:00:02+07:00"
}
```

Example — an Interviewer may not mark a notification:

```http
PATCH /api/notifications/n-03/read
Authorization: Bearer {{token:int-content}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{
  "error": {
    "code": "FORBIDDEN",
    "message": "You are not allowed to do that."
  }
}
```

Example — an unknown notification:

```http
PATCH /api/notifications/n-unknown/read
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{
  "error": {
    "code": "NOT_FOUND",
    "message": "Notification n-unknown was not found."
  }
}
```
## Changes

- 2026-11-29: The mock sends `assessment` and `resultPublished` in every Executive view of an application, which this file defines and the first mock left out (commit 1d1f7f0). (recorded 2026-11-29)

- 2026-12-04: Added setup requests at the top so the file runs on a fresh seed.

- 2026-12-06: The answers of the setup examples show only the fields the example is about and end with `…`, as the README allows; the server answers with the full object. Why: contract-check reported the extra fields of the full object as differences.

- 2026-12-06: Notifications have a `read` field (false until marked), and `PATCH /api/notifications/:id/read` lets an Applicant mark one of their own notifications as read. Why: the Applicant must be able to clear a notification; this is the feature outside the brief of PA#6 (B5).