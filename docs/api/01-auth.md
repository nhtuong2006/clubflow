# Authentication

All answers in this file are JSON. Error answers use the shared error shape in
[README.md](./README.md#the-error-shape).

## `POST /api/auth/login`

**Who may call it:** Visitor. No `Authorization` header is required.

**Path and query:** `/api/auth/login`; it has no path parameters and accepts no
query parameters.

**Request body:** JSON object.

| Field | Type | Required | Limits |
|---|---|---|---|
| `email` | string | yes | A valid e-mail address; no length limit is specified. |
| `password` | string | yes | No length limit is specified. |

**Success — `200 OK`:**

```json
{
  "token": "token-<user id>",
  "user": {
    "id": "u-studenta",
    "name": "Student A",
    "role": "applicant"
  }
}
```

`token` is a string in the form `token-<user id>`. `user.id` and `user.name`
are strings; `user.role` is one of `executive`, `applicant`, or `interviewer`.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `400` | `INVALID_JSON` | The request body is not valid JSON. |
| `400` | `VALIDATION` | `email` or `password` is missing or invalid. `error.fields` contains a message for each invalid field. |
| `401` | `UNAUTHENTICATED` | The e-mail or password is wrong. Both cases use the same message. |
| `500` | `INTERNAL` | An unexpected server error occurs. |

Demo accounts (the same on the mock and on the server after `npm run seed`):

| Account | Id | Name | Role | E-mail | Password |
|---|---|---|---|---|---|
| `exec` | `u-exec` | Executive | `executive` | `exec@clubflow.test` | `exec-demo` |
| `studentA` | `u-studenta` | Student A | `applicant` | `studenta@clubflow.test` | `studenta-demo` |
| `studentB` | `u-studentb` | Student B | `applicant` | `studentb@clubflow.test` | `studentb-demo` |
| `int-content` | `u-int-content` | Content Interviewer | `interviewer` | `int-content@clubflow.test` | `int-content-demo` |
| `int-comms` | `u-int-comms` | Communications Interviewer | `interviewer` | `int-comms@clubflow.test` | `int-comms-demo` |

Example — sign in as Student A:

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "studenta@clubflow.test",
  "password": "studenta-demo"
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "token": "…",
  "user": {
    "id": "u-studenta",
    "name": "Student A",
    "role": "applicant"
  }
}
```

Example — wrong password (a wrong e-mail receives the same answer):

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "studenta@clubflow.test",
  "password": "wrong-password"
}
```

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{
  "error": {
    "code": "UNAUTHENTICATED",
    "message": "Invalid e-mail or password."
  }
}
```

Example — missing required fields:

```http
POST /api/auth/login
Content-Type: application/json

{}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION",
    "message": "Please fix the invalid fields.",
    "fields": {
      "email": "E-mail is required.",
      "password": "Password is required."
    }
  }
}
```

Example — body is not JSON:

```http
POST /api/auth/login
Content-Type: application/json

{ "email": "studenta@clubflow.test",
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "INVALID_JSON",
    "message": "The request body is not valid JSON."
  }
}
```

## `GET /api/auth/me`

**Who may call it:** Signed-in Executive, Applicant, or Interviewer. A valid
`Authorization: Bearer <token>` header is required.

**Path and query:** `/api/auth/me`; it has no path parameters and accepts no
query parameters.

**Request body:** none.

**Success — `200 OK`:**

```json
{
  "id": "u-studenta",
  "name": "Student A",
  "role": "applicant"
}
```

`id` and `name` are strings. `role` is one of `executive`, `applicant`, or
`interviewer`.

**Errors:**

| Status | `error.code` | When |
|---|---|---|
| `401` | `UNAUTHENTICATED` | The header is absent, malformed, or contains a token the API does not know. |
| `500` | `INTERNAL` | An unexpected server error occurs. |

Example — get the signed-in user:

```http
GET /api/auth/me
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "u-studenta",
  "name": "Student A",
  "role": "applicant"
}
```

Example — no token:

```http
GET /api/auth/me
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

## Changes

- 2026-11-27: Documented the login and current-user endpoints and their contract examples.
