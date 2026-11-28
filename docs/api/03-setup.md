# Interview Setup

All answers in this file are JSON unless stated otherwise. Error answers use
the shared error shape in [README.md](./README.md#the-error-shape).

## Overview

Before the application window opens the Executive assigns interviewers to
positions, records each interviewer's available slots for the interview day,
picks the rooms to use, and sets the single slot duration (15, 20 or 30 min)
for the campaign. That configuration is what this file documents.

Applicants need the slot list (`GET …/slots`) when filling out the apply form
so they can mark their own availability.

## The interview-setup object

| Field | Type | Meaning |
|---|---|---|
| `campaignId` | string | Campaign this setup belongs to. |
| `slotDuration` | 15, 20, or 30 (integer) | Duration of every interview slot in minutes. |
| `slots` | array | The ordered time slots applicants may choose from. Each has `id` (string), `start` (ISO 8601 date-time with offset), and `end` (ISO 8601 date-time with offset). |
| `rooms` | array of strings | Rooms available on the interview day, chosen from the fixed list below. |
| `interviewers` | array | One entry per interviewer. Each has `userId` (string), `name` (string), `positions` (array of position ids they cover), and `availableSlots` (array of slot ids). |

**Fixed room list (read-only, chosen from when saving setup):**

`Room A-101`, `Room A-102`, `Room B-201`, `Room B-202`, `Room C-301`

## `GET /api/campaigns/:id/interview-setup`

**Who may call it:** Executive only.

**Path and query:** `/api/campaigns/:id/interview-setup`, where `id` is the
campaign id. No query parameters.

**Request body:** none.

**Success — `200 OK`:** the saved interview-setup object for the campaign.
If the Executive has not yet saved a setup, the server answers the default
empty state: `slotDuration` is `null`, `slots` is `[]`, `rooms` is `[]`,
`interviewers` is `[]`.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user is not an Executive. |
| `404` | `NOT_FOUND` | `id` does not identify a campaign. |
| `500` | `INTERNAL` | Unexpected server error. |

Example — read the setup before it has been saved:

```http
GET /api/campaigns/c-2026/interview-setup
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "campaignId": "c-2026",
  "slotDuration": null,
  "slots": [],
  "rooms": [],
  "interviewers": []
}
```

## `PUT /api/campaigns/:id/interview-setup`

**Who may call it:** Executive only.

**Path and query:** `/api/campaigns/:id/interview-setup`, where `id` is the
campaign id. No query parameters.

**Request body:** JSON object replacing the entire setup.

| Field | Type | Required | Limits |
|---|---|---|---|
| `slotDuration` | integer | yes | Must be 15, 20, or 30. |
| `slots` | array | yes | At least one slot. Each item must have `start` (ISO 8601 date-time with offset) and `end` (ISO 8601 date-time with offset). The server assigns each slot an `id` (e.g. `s-1`, `s-2`, …). `start` must be before `end`. All slots must be on the same day. |
| `rooms` | array of strings | yes | At least one room. Every string must be one of the five fixed room names. |
| `interviewers` | array | yes | Zero or more entries. Each must have `userId` (string identifying an interviewer-role user), `positions` (array of position ids in this campaign, at least one), and `availableSlots` (array of slot ids returned by the server in this same request, may be empty). |

After saving, the schedule is not automatically regenerated; call
`POST /api/campaigns/:id/schedule/generate` to create a fresh draft.
If the schedule has already been confirmed this endpoint answers `409`.

**Success — `200 OK`:** the saved interview-setup object, with `id` populated
on every slot.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `400` | `INVALID_JSON` | The request body is not valid JSON. |
| `400` | `VALIDATION` | A field breaks a rule; `error.fields` says which. |
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user is not an Executive. |
| `404` | `NOT_FOUND` | `id` does not identify a campaign, or a `userId` in `interviewers` is not a known interviewer-role user. |
| `409` | `CONFLICT` | The schedule has already been confirmed; the setup is locked. |
| `500` | `INTERNAL` | Unexpected server error. |

**Validation field keys used in `error.fields`:**

| Key | Rule |
|---|---|
| `slotDuration` | Must be 15, 20, or 30. |
| `slots` | Must be a non-empty array. |
| `slots[i].start` | Required; must be a valid ISO 8601 date-time with offset. |
| `slots[i].end` | Required; must be after `slots[i].start`. |
| `rooms` | Must be a non-empty array; every entry must be one of the five fixed room names. |
| `interviewers[i].userId` | Required; must identify an interviewer-role user. |
| `interviewers[i].positions` | Required; must be a non-empty array of position ids that exist in this campaign. |
| `interviewers[i].availableSlots` | Each id must be a slot id assigned in this same request. |

Example — save the interview setup:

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

Example — read the saved setup:

```http
GET /api/campaigns/c-2026/interview-setup
Authorization: Bearer {{token:exec}}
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

Example — invalid `slotDuration`:

```http
PUT /api/campaigns/c-2026/interview-setup
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "slotDuration": 25,
  "slots": [
    {
      "start": "2026-11-20T09:00:00+07:00",
      "end": "2026-11-20T09:25:00+07:00"
    }
  ],
  "rooms": ["Room A-101"],
  "interviewers": []
}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION",
    "message": "The interview setup has invalid fields.",
    "fields": {
      "slotDuration": "Must be 15, 20, or 30."
    }
  }
}
```

Example — non-Executive cannot call this endpoint:

```http
PUT /api/campaigns/c-2026/interview-setup
Authorization: Bearer {{token:studentA}}
Content-Type: application/json

{
  "slotDuration": 20,
  "slots": [],
  "rooms": [],
  "interviewers": []
}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{
  "error": {
    "code": "FORBIDDEN",
    "message": "You may not update interview setup."
  }
}
```

## `GET /api/campaigns/:id/slots`

**Who may call it:** Applicant or Executive. A valid bearer token is required.

**Path and query:** `/api/campaigns/:id/slots`, where `id` is the campaign id.
No query parameters.

**Request body:** none.

**Success — `200 OK`:** an object with `slotDuration` (integer or `null`) and
`slots` (array of slot objects — same shape as in the interview-setup object).
If no setup has been saved yet, `slotDuration` is `null` and `slots` is `[]`.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `401` | `UNAUTHENTICATED` | No token or token unknown. |
| `403` | `FORBIDDEN` | Signed-in user is not an Applicant or Executive. |
| `404` | `NOT_FOUND` | `id` does not identify a campaign. |
| `500` | `INTERNAL` | Unexpected server error. |

Example — applicant reads the available slots before applying:

```http
GET /api/campaigns/c-2026/slots
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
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
  ]
}
```

Example — unknown campaign:

```http
GET /api/campaigns/c-unknown/slots
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{
  "error": {
    "code": "NOT_FOUND",
    "message": "Campaign c-unknown was not found."
  }
}
```

## Changes

