# brief.md — what we gave the assistant (PA#3, ClubFlow front end)

Team: Đào Duy Long (24127443), Nguyễn Hữu Tường (24127584)
Assistants: Claude (claude.ai chat) for planning and review; Kiro / Codex (agentic sessions in the repository) for writing the contract, the mock and the code. Prompts are pasted in the order they were sent, each as sent.

## Member A — Đào Duy Long (24127443)

## Member B — Nguyễn Hữu Tường (24127584)

### Messages to Claude, before the contract
(translated from Vietnamese)

1. I attached the `contract-check` README and script and the PA#3 rubric and wrote: "guide me through PA#3 and split the work between the two of us".
2. I attached the PA#2 `CLAUDE.md`, `brief.md` and `AI-LOG.md` and the ClubFlow final project brief.
3. I pasted the business specification and the product owners' answers (Q-01 to Q-07).
4. I asked Claude to restart the guide from the beginning, because I had not done anything yet, and to give me the steps of the first block.

Claude produced the rules file (`CLAUDE.md`), the contract README (`docs/api/README.md`) and a skeleton of `FRONTEND.md`; they are in the first commits of PA#3.

### Prompt 1 — <Kiro or Codex>: write docs/api/01-auth.md

```
Read CLAUDE.md first and follow it. Then read docs/api/README.md (conventions, roles,
the endpoint table, the one error shape) and docs/clubflow-business-spec.md.

Write docs/api/01-auth.md only. Do not edit any other file.

For each endpoint of the table whose File column is 01-auth.md (POST /api/auth/login and
GET /api/auth/me), write: who may call it; path and query; body fields (type, required,
limits); the success answer; every error answer with its status and error.code; at least
one example. Examples are a request block followed by its answer block, both fenced as
`http`, written exactly as docs/api/README.md says. Rules for the examples:
- The first example is the sign-in: POST /api/auth/login with studenta@clubflow.test /
  studenta-demo, answer 200 {"token": "…", "user": {"id": "u-studenta", "name": "Student A",
  "role": "applicant"}}. No {{token:…}} in it. The token has the form token-<user id>.
- Then: a wrong password → 401 UNAUTHENTICATED (a wrong e-mail gets the same message);
  missing fields → 400 VALIDATION with fields; a body that is not JSON → 400 INVALID_JSON.
- GET /api/auth/me with "Authorization: Bearer {{token:studentA}}" → 200 with the user;
  with no token → 401.
Use the demo accounts of FRONTEND.md. Do not add an endpoint. End the file with a
"## Changes" section. If something is unclear, stop and ask me.

When you finish, tell me which files you changed and which checks you ran. Do not claim
a check you did not run.
```