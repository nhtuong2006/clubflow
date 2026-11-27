# Campaigns

All answers in this file are JSON. Error answers use the shared error shape in
[README.md](./README.md#the-error-shape).

## The campaign object

A campaign object has these fields:

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Campaign id. |
| `name` | string | Campaign name. |
| `club` | string or `null` | Host club. |
| `description` | string or `null` | Campaign description. |
| `instructions` | string or `null` | Instructions for applicants. |
| `opensAt` | ISO 8601 date-time string with offset, or `null` | When applications open. |
| `closesAt` | ISO 8601 date-time string with offset, or `null` | When applications close. |
| `status` | string | `draft`, `queued`, or `published`. |
| `acceptingApplications` | boolean | Decided by the server. The front end must not compare dates with the browser clock. |
| `positions` | array | The campaign positions. |

Every item of `positions` has `id` (string), `department` (string), `title`
(string), `quota` (positive whole number), `description` (string), and
`requirements` (string).

In the mock, c-2026 accepts applications from the start; the mock does not read the clock.

The active `c-2026` campaign has these four positions and 12 openings:

```json
[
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
```

## `GET /api/campaigns/current`

**Who may call it:** Anyone, with or without a token.

**Path and query:** `/api/campaigns/current`; no path parameters or query
parameters.

**Request body:** none.

**Success — `200 OK`:** the published, active campaign (`c-2026`) for every
caller.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `404` | `NOT_FOUND` | There is no current campaign. |
| `500` | `INTERNAL` | An unexpected server error occurs. |

Example — current campaign:

```http
GET /api/campaigns/current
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
  "closesAt": "2026-11-15T00:00:00+07:00",
  "status": "published",
  "acceptingApplications": true,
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

Example — current campaign without a token:

```http
GET /api/campaigns/current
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
  "closesAt": "2026-11-15T00:00:00+07:00",
  "status": "published",
  "acceptingApplications": true,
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

## `POST /api/campaigns`

**Who may call it:** Executive only. A valid Executive bearer token is required.

**Path and query:** `/api/campaigns`; no path parameters or query parameters.

**Request body:** JSON object. It creates a `draft`; `id`, `status`, and
`acceptingApplications` are server-controlled and must not be sent.

| Field | Type | Required | Limits |
|---|---|---|---|
| `name` | string | yes | 1–120 characters. |
| `club` | string | no | No additional limit before publish. |
| `description` | string | no | No additional limit before publish. |
| `instructions` | string | no | No additional limit before publish. |
| `opensAt` | ISO 8601 date-time string with offset | no | No additional limit before publish. |
| `closesAt` | ISO 8601 date-time string with offset | no | No additional limit before publish. |
| `positions` | array of position inputs | no | No additional limit before publish. |

Each position input has `id`, `department`, `title`, `quota`, `description`,
and `requirements`; `id` is required when a position is sent, and all other
position fields are optional while the campaign remains a draft.

**Success — `201 Created`:** the created draft campaign (`c-2027`).

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `400` | `INVALID_JSON` | The request body is not valid JSON. |
| `400` | `VALIDATION` | `name` is absent, not a string, or outside 1–120 characters; `error.fields` identifies it. |
| `401` | `UNAUTHENTICATED` | The bearer token is absent, malformed, or unknown. |
| `403` | `FORBIDDEN` | The signed-in user is not an Executive. |
| `500` | `INTERNAL` | An unexpected server error occurs. |

Example — create a draft with only a name:

```http
POST /api/campaigns
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "name": "SAB Recruitment 2026"
}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "id": "c-2027",
  "name": "SAB Recruitment 2026",
  "club": null,
  "description": null,
  "instructions": null,
  "opensAt": null,
  "closesAt": null,
  "status": "draft",
  "acceptingApplications": false,
  "positions": []
}
```

Example — publishing the incomplete draft:

```http
POST /api/campaigns/c-2027/publish
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION",
    "message": "The campaign has invalid fields.",
    "fields": {
      "club": "Required.",
      "description": "Required.",
      "instructions": "Required.",
      "opensAt": "Required.",
      "closesAt": "Required.",
      "positions": "Add at least one position."
    }
  }
}
```

## `PUT /api/campaigns/:id`

**Who may call it:** Executive only. A valid Executive bearer token is required.

**Path and query:** `/api/campaigns/:id`, where `id` is the campaign id; no
query parameters.

**Request body:** JSON object replacing the campaign. `id`, `status`, and
`acceptingApplications` are server-controlled and must not be sent.

| Field | Type | Required | Limits |
|---|---|---|---|
| `name` | string | yes | 1–120 characters. |
| `club` | string | no for a draft; yes for publish | No additional limit. |
| `description` | string | no for a draft; yes for publish | No additional limit. |
| `instructions` | string | no for a draft; yes for publish | No additional limit. |
| `opensAt` | ISO 8601 date-time string with offset | no for a draft; yes for publish | Must be before `closesAt` on publish. |
| `closesAt` | ISO 8601 date-time string with offset | no for a draft; yes for publish | Must be after `opensAt` on publish. |
| `positions` | array of position inputs | no for a draft; yes for publish | At least one item on publish. |
| `positions[].id` | string | required when a position is sent | Unique within the campaign. |
| `positions[].department` | string | yes on publish | No additional limit. |
| `positions[].title` | string | yes on publish | No additional limit. |
| `positions[].quota` | number | yes on publish | Positive whole number. |
| `positions[].description` | string | yes on publish | No additional limit. |
| `positions[].requirements` | string | yes on publish | No additional limit. |

A draft is replaced as a whole. On a published campaign, the only allowed
changes are adding positions, increasing a quota, or changing `closesAt` later
or earlier to close applications early. Removing a position with applications
is refused. After the schedule is confirmed, campaign configuration is locked.

**Success — `200 OK`:** the saved campaign object.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `400` | `INVALID_JSON` | The request body is not valid JSON. |
| `400` | `VALIDATION` | A body field has an invalid type or value, or a published campaign changes a field outside the allowed changes; `error.fields` identifies the fields. |
| `401` | `UNAUTHENTICATED` | The bearer token is absent, malformed, or unknown. |
| `403` | `FORBIDDEN` | The signed-in user is not an Executive. |
| `404` | `NOT_FOUND` | `id` does not identify a campaign. |
| `409` | `CONFLICT` | A position with applications is removed, or the campaign configuration is locked after schedule confirmation. |
| `500` | `INTERNAL` | An unexpected server error occurs. |

Example — complete the draft:

```http
PUT /api/campaigns/c-2027
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "name": "SAB Recruitment 2026",
  "club": "Student Activities Board (SAB)",
  "description": "Join our student community and help organize creative campus events, lead impactful multimedia storytelling, and foster campus life across university cohorts.",
  "instructions": "complete the form, submit a motivation statement (max 300 words), and attach your CV as a PDF (max 5 MB).",
  "opensAt": "2026-11-02T00:00:00+07:00",
  "closesAt": "2026-11-15T00:00:00+07:00",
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
  "id": "c-2027",
  "name": "SAB Recruitment 2026",
  "club": "Student Activities Board (SAB)",
  "description": "Join our student community and help organize creative campus events, lead impactful multimedia storytelling, and foster campus life across university cohorts.",
  "instructions": "complete the form, submit a motivation statement (max 300 words), and attach your CV as a PDF (max 5 MB).",
  "opensAt": "2026-11-02T00:00:00+07:00",
  "closesAt": "2026-11-15T00:00:00+07:00",
  "status": "draft",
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

## `POST /api/campaigns/:id/publish`

**Who may call it:** Executive only. A valid Executive bearer token is required.

**Path and query:** `/api/campaigns/:id/publish`, where `id` is the campaign
id; no query parameters.

**Request body:** none. The server validates the saved campaign.

**Success — `200 OK`:** the campaign object. It is `published` when no other
campaign is active; it is `queued` while `c-2026` is active, so the current
campaign does not change.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `400` | `VALIDATION` | The saved campaign lacks a required field, `opensAt` is not before `closesAt`, it has no positions, or a quota is not a positive whole number. `error.fields` has one message per invalid field, including keys such as `positions[1].quota`. |
| `401` | `UNAUTHENTICATED` | The bearer token is absent, malformed, or unknown. |
| `403` | `FORBIDDEN` | The signed-in user is not an Executive. |
| `404` | `NOT_FOUND` | `id` does not identify a campaign. |
| `409` | `CONFLICT` | The campaign is already `published` or `queued`. |
| `500` | `INTERNAL` | An unexpected server error occurs. |

Example — publish the completed campaign while `c-2026` is active:

```http
POST /api/campaigns/c-2027/publish
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "c-2027",
  "name": "SAB Recruitment 2026",
  "club": "Student Activities Board (SAB)",
  "description": "Join our student community and help organize creative campus events, lead impactful multimedia storytelling, and foster campus life across university cohorts.",
  "instructions": "complete the form, submit a motivation statement (max 300 words), and attach your CV as a PDF (max 5 MB).",
  "opensAt": "2026-11-02T00:00:00+07:00",
  "closesAt": "2026-11-15T00:00:00+07:00",
  "status": "queued",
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

Example — publish it again:

```http
POST /api/campaigns/c-2027/publish
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "CONFLICT",
    "message": "Campaign c-2027 is already queued."
  }
}
```

Example — unknown campaign id:

```http
PUT /api/campaigns/c-unknown
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "name": "SAB Recruitment 2026"
}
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

Example — creating without a token:

```http
POST /api/campaigns
Content-Type: application/json

{
  "name": "SAB Recruitment 2026"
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

Example — Applicant cannot create a campaign:

```http
POST /api/campaigns
Authorization: Bearer {{token:studentA}}
Content-Type: application/json

{
  "name": "SAB Recruitment 2026"
}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{
  "error": {
    "code": "FORBIDDEN",
    "message": "You may not create campaigns."
  }
}
```

Example — cannot remove a position with applications:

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
  "closesAt": "2026-11-15T00:00:00+07:00",
  "positions": [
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
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "CONFLICT",
    "message": "Position p-content cannot be removed because it has applications."
  }
}
```

## Changes
