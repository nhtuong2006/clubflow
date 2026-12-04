# Applications

All answers in this file are JSON unless stated otherwise. Error answers use
the shared error shape in [README.md](./README.md#the-error-shape).

## The application object

An application object has the fields listed below. The fields shown to each
role are detailed per endpoint; the Executive sees everything, the Applicant
sees only their own and never the internal `note`, the Interviewer gets the
single-application endpoint for their assigned application.

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Application id. |
| `campaignId` | string | Campaign id. |
| `positionId` | string | Position id. |
| `positionTitle` | string | Position title at the time of submission. |
| `applicantId` | string | User id of the applicant. |
| `applicantName` | string | Display name of the applicant. |
| `studentId` | string | University student id from the application form. |
| `studentEmail` | string | Contact e-mail from the application form. |
| `phone` | string | Phone number from the application form. |
| `statement` | string | Motivation statement (at most 300 words). |
| `availability` | array of strings | Slot ids the applicant chose when applying. |
| `submittedAt` | ISO 8601 date-time string with offset | When the application was submitted. |
| `status` | string | `submitted`, `shortlisted`, or `rejected`. |
| `note` | string or `null` | Internal note — Executive only; never shown to the Applicant or Interviewer. |
| `interview` | object or `null` | Set once the schedule is confirmed: `{ "start": "…", "end": "…", "room": "…" }`. `null` before confirmation. |
| `result` | `"pass"`, `"fail"`, or `null` | Published result. `null` until the Executive publishes results. |

The list endpoints return a **summary object** (without `statement`,
`availability`, `note`, `interview`, `result`). The single-application
endpoints return the full object (with role-based field filtering as described
per endpoint).

## `GET /api/applications`

**Who may call it:** Executive only.

**Path and query:** `/api/applications`; accepts these query parameters:

| Parameter | Type | Default | Meaning |
|---|---|---|---|
| `q` | string | — | Free-text search over applicant name, student id, and position title. |
| `positionId` | string | — | Filter to one position. |
| `status` | string | — | Filter to one status: `submitted`, `shortlisted`, or `rejected`. |
| `sortBy` | string | `submittedAt` | Sort key: `submittedAt`, `applicantName`, or `positionTitle`. |
| `sortDir` | string | `asc` | Sort direction: `asc` or `desc`. |
| `page` | integer | `1` | 1-based page number. |
| `limit` | integer | `10` | Items per page; 1 to 50. |

**Request body:** none.

**Success — `200 OK`:** paginated list of summary application objects plus a
`summary` object counting by status for the current filter scope:

```json
{
  "items": [ "…" ],
  "page": 1,
  "limit": 10,
  "total": 24,
  "summary": {
    "submitted": 2,
    "shortlisted": 0,
    "rejected": 22
  }
}
```

The `summary` counts reflect the active filter (if `status=shortlisted` is
given, `submitted` and `rejected` are 0 and `shortlisted` equals `total`).
In the seed state A01 and A02 are `submitted`; A03–A24 are `rejected`.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user is not an Executive. |
| `500` | `INTERNAL` | Unexpected server error. |

Example — first page of applications (before any decisions):

```http
GET /api/applications?page=1&limit=2
Authorization: Bearer {{token:exec}}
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
      "applicantId": "u-studenta",
      "applicantName": "Student A",
      "submittedAt": "2026-11-10T08:00:00+07:00",
      "status": "submitted"
    },
    {
      "id": "A02",
      "campaignId": "c-2026",
      "positionId": "p-communications",
      "positionTitle": "Communications Officer",
      "applicantId": "u-studenta",
      "applicantName": "Student A",
      "submittedAt": "2026-11-10T08:05:00+07:00",
      "status": "submitted"
    }
  ],
  "page": 1,
  "limit": 2,
  "total": 24,
  "summary": {
    "submitted": 2,
    "shortlisted": 0,
    "rejected": 22
  }
}
```

Example — filter by position (p-design; four of the seeded applications, all
`rejected`):

```http
GET /api/applications?positionId=p-design&page=1&limit=10
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "items": [
    {
      "id": "A05",
      "campaignId": "c-2026",
      "positionId": "p-design",
      "positionTitle": "Media & Visual Designer",
      "applicantId": "u-studentb",
      "applicantName": "Student B",
      "submittedAt": "2026-11-10T09:10:00+07:00",
      "status": "rejected"
    },
    {
      "id": "A09",
      "campaignId": "c-2026",
      "positionId": "p-design",
      "positionTitle": "Media & Visual Designer",
      "applicantId": "u-studentc",
      "applicantName": "Student C",
      "submittedAt": "2026-11-10T10:00:00+07:00",
      "status": "rejected"
    },
    {
      "id": "A14",
      "campaignId": "c-2026",
      "positionId": "p-design",
      "positionTitle": "Media & Visual Designer",
      "applicantId": "u-studentd",
      "applicantName": "Student D",
      "submittedAt": "2026-11-10T11:20:00+07:00",
      "status": "rejected"
    },
    {
      "id": "A20",
      "campaignId": "c-2026",
      "positionId": "p-design",
      "positionTitle": "Media & Visual Designer",
      "applicantId": "u-studente",
      "applicantName": "Student E",
      "submittedAt": "2026-11-11T08:30:00+07:00",
      "status": "rejected"
    }
  ],
  "page": 1,
  "limit": 10,
  "total": 4,
  "summary": {
    "submitted": 0,
    "shortlisted": 0,
    "rejected": 4
  }
}
```

Example — search with no matches (empty state):

```http
GET /api/applications?q=nobody&page=1&limit=10
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "items": [],
  "page": 1,
  "limit": 10,
  "total": 0,
  "summary": {
    "submitted": 0,
    "shortlisted": 0,
    "rejected": 0
  }
}
```

## `GET /api/applications/stats`

**Who may call it:** Executive only.

**Path and query:** `/api/applications/stats`; no path parameters, no query
parameters.

**Request body:** none.

**Success — `200 OK`:**

```json
{
  "total": 24,
  "submitted": 2,
  "shortlisted": 0,
  "rejected": 22,
  "totalApplicants": 23
}
```

`total` is the count of application records; `totalApplicants` is the count of
distinct applicant users (BR-06: one student with two applications counts as
one applicant and two applications). In the seed state A01 and A02 are
`submitted` (Student A, one applicant); A03–A24 belong to 22 other applicants
and are `rejected`.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user is not an Executive. |
| `500` | `INTERNAL` | Unexpected server error. |

Example — statistics before any decisions:

```http
GET /api/applications/stats
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "total": 24,
  "submitted": 2,
  "shortlisted": 0,
  "rejected": 22,
  "totalApplicants": 23
}
```

## `GET /api/applications/export`

**Who may call it:** Executive only.

**Path and query:** `/api/applications/export`; accepts the same filter query
parameters as `GET /api/applications` (`q`, `positionId`, `status`) but no
pagination parameters — the export always returns all matching rows.

**Request body:** none.

**Success — `200 OK`:** a `text/csv` file. The first row is the header:
`id,positionTitle,applicantName,studentId,studentEmail,phone,submittedAt,status`.
Every subsequent row is one application matching the filter. The CV file and
the internal note are not included (BR-09). Column values containing a comma or
a double-quote are double-quote-wrapped with inner double-quotes escaped.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user is not an Executive. |
| `500` | `INTERNAL` | Unexpected server error. |

Example — export all applications as CSV:

```http
GET /api/applications/export
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: text/csv
```

## `GET /api/applications/:id`

**Who may call it:** Executive (any application); Applicant (their own
applications only); Interviewer assigned to this application.

**Path and query:** `/api/applications/:id`, where `id` is the application id.
No query parameters.

**Request body:** none.

**Success — `200 OK`:** the full application object. Role-based field
filtering:
- **Executive**: all fields including `note`.
- **Applicant**: all fields **except** `note`. Once the schedule is confirmed
  `interview` is populated; `result` is populated once results are published.
- **Interviewer**: `id`, `campaignId`, `positionId`, `positionTitle`,
  `applicantId`, `applicantName`, `studentId`, `statement`, `submittedAt`,
  `status`, `interview` (if confirmed). The `note`, `studentEmail`, `phone`,
  `availability`, and `result` fields are not included.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | The signed-in user may not view this application (not the owner, not the assigned interviewer, not an Executive). |
| `404` | `NOT_FOUND` | `id` does not identify an application. |
| `500` | `INTERNAL` | Unexpected server error. |

Example — Executive views application A01:

```http
GET /api/applications/A01
Authorization: Bearer {{token:exec}}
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
  "status": "submitted",
  "note": null,
  "interview": null,
  "result": null,
  "assessment": null,
  "resultPublished": false
}
```

Example — Applicant views their own application A01 (no `note` field):

```http
GET /api/applications/A01
Authorization: Bearer {{token:studentA}}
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
  "status": "submitted",
  "interview": null,
  "result": null
}
```

Example — Interviewer who is not yet assigned to any application cannot view A02:

```http
GET /api/applications/A02
Authorization: Bearer {{token:int-content}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{
  "error": {
    "code": "FORBIDDEN",
    "message": "You may not view this application."
  }
}
```

## `GET /api/applications/:id/cv`

**Who may call it:** Executive; the applicant who owns this application;
the interviewer assigned to this application (BR-09, Q-07).

**Path and query:** `/api/applications/:id/cv`, where `id` is the application
id. No query parameters.

**Request body:** none.

**Success — `200 OK`:** the CV as `application/pdf`. The file is served with
`Content-Disposition: attachment; filename="cv-<id>.pdf"` so the browser
downloads it.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user may not access this CV. |
| `404` | `NOT_FOUND` | `id` does not identify an application, or the CV has not been uploaded yet. |
| `500` | `INTERNAL` | Unexpected server error. |

Example — Executive downloads the CV for A01:

```http
GET /api/applications/A01/cv
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/pdf
```

## `POST /api/applications/:id/note`

**Who may call it:** Executive only.

**Path and query:** `/api/applications/:id/note`, where `id` is the application
id. No query parameters.

**Request body:** JSON object.

| Field | Type | Required | Limits |
|---|---|---|---|
| `note` | string or `null` | yes | No length limit. `null` clears the note. |

**Success — `200 OK`:** the updated application object (Executive view,
including the saved `note`).

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `400` | `INVALID_JSON` | The request body is not valid JSON. |
| `400` | `VALIDATION` | `note` field is absent or not a string or null. |
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user is not an Executive. |
| `404` | `NOT_FOUND` | `id` does not identify an application. |
| `500` | `INTERNAL` | Unexpected server error. |

Example — Executive adds an internal note to A01:

```http
POST /api/applications/A01/note
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "note": "Strong copywriting portfolio; references confirmed."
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
  "status": "submitted",
  "note": "Strong copywriting portfolio; references confirmed.",
  "interview": null,
  "result": null,
  "assessment": null,
  "resultPublished": false
}
```

## Shortlist A01 and A02 for the schedule examples

Before generating the schedule in 05-schedule.md we need to shortlist both A01 and A02.

Example — shortlist application A01:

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

Example — shortlist application A02:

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

## `POST /api/applications/:id/decision`

**Who may call it:** Executive only.

**Path and query:** `/api/applications/:id/decision`, where `id` is the
application id. No query parameters.

**Request body:** JSON object.

| Field | Type | Required | Limits |
|---|---|---|---|
| `status` | string | yes | Must be `shortlisted` or `rejected`. |

The decision applies only to the application identified by `:id`. No other
application is affected (BR-07). After the schedule is confirmed, calling this
endpoint on any application of the same campaign answers `409`.

**Success — `200 OK`:** the updated application object (Executive view).

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `400` | `INVALID_JSON` | The request body is not valid JSON. |
| `400` | `VALIDATION` | `status` is absent or not `shortlisted` or `rejected`. |
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user is not an Executive. |
| `404` | `NOT_FOUND` | `id` does not identify an application. |
| `409` | `CONFLICT` | The schedule has been confirmed; decisions are locked. |
| `500` | `INTERNAL` | Unexpected server error. |

Example — shortlist application A01:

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

Example — A02 is still `submitted` after deciding A01 (decisions are independent):

```http
GET /api/applications/A02
Authorization: Bearer {{token:exec}}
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
  "status": "submitted",
  "note": null,
  "interview": null,
  "result": null,
  "assessment": null,
  "resultPublished": false
}
```

Example — shortlist application A02:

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
  "status": "shortlisted",
  "note": null,
  "interview": null,
  "result": null,
  "assessment": null,
  "resultPublished": false
}
```

Example — invalid status value:

```http
POST /api/applications/A02/decision
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "status": "approved"
}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION",
    "message": "The decision has invalid fields.",
    "fields": {
      "status": "Must be shortlisted or rejected."
    }
  }
}
```

## `GET /api/applications/mine`

**Who may call it:** Applicant only.

**Path and query:** `/api/applications/mine`; no path parameters or query
parameters.

**Request body:** none.

**Success — `200 OK`:** an array of the caller's own applications. Each item
includes `id`, `campaignId`, `positionId`, `positionTitle`, `submittedAt`,
`status`, `interview` (populated once the schedule is confirmed), and `result`
(populated once results are published). The `note` field is never included.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user is not an Applicant. |
| `500` | `INTERNAL` | Unexpected server error. |

Example — applicant views their own applications (after both shortlisted):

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
      "interview": null,
      "result": null
    },
    {
      "id": "A02",
      "campaignId": "c-2026",
      "positionId": "p-communications",
      "positionTitle": "Communications Officer",
      "submittedAt": "2026-11-10T08:05:00+07:00",
      "status": "shortlisted",
      "interview": null,
      "result": null
    }
  ]
}
```

## `POST /api/applications`

**Who may call it:** Applicant only. The campaign must be accepting
applications (`acceptingApplications: true`).

**Path and query:** `/api/applications`; no path parameters or query
parameters.

**Request body:** `multipart/form-data`. Fields:

| Field | Type | Required | Limits |
|---|---|---|---|
| `campaignId` | string | yes | Must identify the current campaign. |
| `positionId` | string | yes | Must identify a position in the campaign. |
| `studentId` | string | yes | University student id; 1–20 characters. |
| `studentEmail` | string | yes | Valid e-mail address. |
| `phone` | string | yes | 1–20 characters. |
| `statement` | string | yes | At most 300 words (words separated by whitespace). |
| `availability` | string (JSON array of slot ids) | yes | At least one slot id from the campaign's current slot list. Encoded as a JSON array string, e.g. `["s-1","s-2"]`. |
| `cv` | file | yes | PDF file; at most 5 MB. |

**Success — `201 Created`:** the created application object (Applicant view,
without `note`).

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `400` | `VALIDATION` | A field breaks a rule; `error.fields` says which. |
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user is not an Applicant. |
| `409` | `CONFLICT` | The applicant already has an application for this position in this campaign (`error.existingId` holds the existing application id). |
| `409` | `CONFLICT` | The campaign is no longer accepting applications. |
| `500` | `INTERNAL` | Unexpected server error. |

For the duplicate-position conflict the error body is:

```json
{
  "error": {
    "code": "CONFLICT",
    "message": "You already have an application for this position.",
    "existingId": "A01"
  }
}
```

For a closed campaign:

```json
{
  "error": {
    "code": "CONFLICT",
    "message": "This campaign is no longer accepting applications."
  }
}
```

The closed-campaign error can only occur when the campaign's
`acceptingApplications` is `false`. An example showing this error appears in
[05-schedule.md](./05-schedule.md) where that state is established.

Example — Student A applies for a third position (p-events), creating A25:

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

Example — Student A applies for p-content again (duplicate — A01 already exists):

```sh
curl -X POST /api/applications \
  -H "Authorization: Bearer {{token:studentA}}" \
  -F "campaignId=c-2026" \
  -F "positionId=p-content" \
  -F "studentId=24127000" \
  -F "studentEmail=studenta@clubflow.test" \
  -F "phone=0901234567" \
  -F "statement=I want to apply again for the content position." \
  -F 'availability=["s-1"]' \
  -F "cv=@{{file:cv.pdf:1MB}};type=application/pdf"
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "CONFLICT",
    "message": "You already have an application for this position.",
    "existingId": "A01"
  }
}
```

Example — CV is too large:

```sh
curl -X POST /api/applications \
  -H "Authorization: Bearer {{token:studentA}}" \
  -F "campaignId=c-2026" \
  -F "positionId=p-design" \
  -F "studentId=24127000" \
  -F "studentEmail=studenta@clubflow.test" \
  -F "phone=0901234567" \
  -F "statement=I have strong visual design skills." \
  -F 'availability=["s-1"]' \
  -F "cv=@{{file:cv.pdf:6MB}};type=application/pdf"
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION",
    "message": "The application has invalid fields.",
    "fields": {
      "cv": "File must be a PDF and at most 5 MB."
    }
  }
}
```

## Changes

- 2026-11-29: Added `assessment` and `resultPublished` to the Executive-view examples of an application (GET /api/applications/:id and the answers of note and decision), because 06 defines both fields for the Executive view (commit a1c4cc6). The mock now sends both fields in every Executive view; the first mock left them out (commit 1d1f7f0). (recorded 2026-11-29)

- 2026-11-30 — mock: the placeholder statements ("…") in mock/data/applications.mjs were replaced by real motivation statements. Why: the Executive and the Interviewer saw "…" instead of a statement. No change to the fields or to the answers shown in the contract examples. (commit e32c3b3, recorded afterwards)

- 2026-12-04: Added setup requests at the top so the file runs on a fresh seed.