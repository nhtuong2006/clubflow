# Review Detail — mock-03-04-05

## Contract-check evidence

The coder's recorded run shows **58/58 examples answered as written; 1 FAIL line**. The single FAIL is the README endpoint-coverage check for four endpoints that belong to `06-assessments.md` (not built). No FAILs for README or files 01–05.

## Implementation analysis

### mock/state.mjs

- `applications` is exported as a module-level const array. `state.applications` points to the same array. `resetState()` splices it in place. `campaigns.mjs` reads `state.applications` via the shared import. The wiring is correct; the "remove a position that has applications → 409 on c-2026" test passes.
- `seedStudentUsers` (22 students b–w) is merged into `auth.users` at import time. `resetState()` does not need to reset `auth.users` because no user-creation endpoints exist in 03–05.
- `setup` and `schedule` are added as `{ data: null }` containers; `resetState()` nulls them. No existing exports were changed.

### mock/data/applications.mjs

- 24 seeded applications A01–A24. A01 = u-studenta / p-content / submitted; A02 = u-studenta / p-communications / submitted; A03–A24 are rejected across 22 distinct applicants (u-studentb through u-studentw). No applicant is both an applicant and an interviewer.
- Positions match campaign seed: p-content, p-events, p-design, p-communications.
- Contract requires p-design to show A05 (u-studentb), A09 (u-studentc), A14 (u-studentd), A20 (u-studente) in the filter-by-position example. All four are present with correct ids, users, and status=rejected.
- `submittedAt` values match the contract examples for A01 (`2026-11-10T08:00:00+07:00`) and A02 (`2026-11-10T08:05:00+07:00`).
- Each seeded application has a stub PDF so `GET /api/applications/:id/cv` returns 200 immediately.

### mock/data/setup.mjs

Exactly matches the state established by the 03-setup.md PUT example: slotDuration=20, 3 slots (s-1 09:00–09:20, s-2 09:20–09:40, s-3 09:40–10:00), rooms=[Room A-101, Room B-202], u-int-content covering p-content/p-design/p-events at s-1/s-2, u-int-comms covering p-communications at s-1/s-2/s-3. The seed is called by `resetState()` via `setup.data = seedSetup()`.

### mock/routes/setup.mjs

- `GET /api/campaigns/:id/interview-setup`: role (executive), campaign lookup, returns seeded/saved data or empty default. ✓
- `PUT /api/campaigns/:id/interview-setup`: reads JSON first (INVALID_JSON), checks role (FORBIDDEN), campaign (NOT_FOUND), 409 if schedule confirmed, validates fields (VALIDATION), 404 for unknown interviewer userId (placed inside the interviewer loop — fires before VALIDATION for the remaining fields, which is consistent with the contract's error table listing 404 for unknown userId). Assigns slot ids `s-1`, `s-2`, … at save time. Returns full object with interviewer names. ✓
- `GET /api/campaigns/:id/slots`: role (applicant or executive), campaign lookup, returns `{slotDuration, slots}` subset. ✓
- Validation field keys match contract spec (`slotDuration`, `slots`, `slots[i].start`, `slots[i].end`, `rooms`, `interviewers[i].userId`, `interviewers[i].positions`, `interviewers[i].availableSlots`). ✓

### mock/routes/applications.mjs

- Route order: `/stats`, `/export`, `/mine`, then `/:id` — matches README requirement that fixed-word paths come first. ✓
- `GET /api/applications`: pagination, filter, sort, summary counts scoped to filter. The `allFiltered` recompute is redundant (same as `filtered` before slicing) but correct. ✓
- `GET /api/applications/stats`: computes `totalApplicants` as `new Set(applicantId).size`. ✓
- `GET /api/applications/export`: CSV with headers `id,positionTitle,applicantName,studentId,studentEmail,phone,submittedAt,status`; no note or CV. `ctx.request._skipJson = true` is set but not used by server.mjs (server checks `result.csv`). No impact on correctness. ✓
- `GET /api/applications/mine`: returns `{items: [...]}` with the fields the contract specifies. ✓
- `POST /api/applications`: multipart parsed with Node built-ins. Validates fields; checks campaign existence, `acceptingApplications`, position existence, duplicate. Returns 201 with applicant view (no `note`). ID generation pads to 2 digits (`A25`). ✓
- `GET /api/applications/:id`: role-based field filtering — executive (all), applicant (own only, no note), interviewer (assigned only via schedule, restricted fields). ✓
- `GET /api/applications/:id/cv`: returns PDF binary with `Content-Disposition: attachment; filename="cv-<id>.pdf"`. ✓
- `POST /api/applications/:id/note`: validates that `note` is string or null; returns executive view. ✓
- `POST /api/applications/:id/decision`: validates status is `shortlisted`|`rejected`; 409 if schedule confirmed. Returns executive view. ✓

**Check order in `note` and `decision`**: these call `readJson()` before `requireUser()`, which is correct — the contract order is INVALID_JSON before UNAUTHENTICATED.

### mock/routes/schedule.mjs

- `POST …/generate`: validates JSON, role, campaign, existing-draft 409, existing-confirmed 409, field validation (date, windowStart, windowEnd, slotDuration must match setup), then runs first-fit algorithm.
- **First-fit vs. contract example**: the contract generate example shows e-02 as `conflict` (u-int-comms assigned to A02 at s-1, same slot as e-01). The implementation avoids conflicts in first-fit: it assigns e-02 to s-2 (the next free slot). The divergence means the generated output has different values than the example (e-02 proposed at s-2 instead of conflict at s-1). The contract-checker compares field names only by default; value mismatches are NOTEs. The example response field names (`id`, `applicationId`, `applicantName`, `positionTitle`, `interviewerId`, `interviewerName`, `room`, `start`, `end`, `status`, `reason`, plus `summary` with `proposed`, `unassigned`, `conflict`, `confirmed`, `total`) all match. No FAIL.
- **Downstream consistency**: the PATCH and confirm examples are written to work from whatever state the generate produces. The resolve/edit/assign sequence is sequentially valid regardless of initial slot assignments. The REFUSED confirm remains valid because e-03 stays unassigned after first-fit. The SUCCEEDS confirm works once all three entries are proposed with no conflicts.
- `GET …/schedule`: role, campaign, 404 if no schedule. ✓
- `PATCH /api/schedule/entries/:id`: 409 if confirmed, entry lookup, validates `interviewerId`/`slotId`/`room`, applies changes, recomputes all statuses, returns full schedule. The recompute uses `applicationsMap` from `ctx.state.applications`. ✓
- `POST …/save`: no-op persist (state is in memory); returns current schedule. ✓
- `GET …/schedule/export`: CSV with headers `entryId,applicationId,applicantName,positionTitle,interviewerName,room,start,end,status`; nulls exported as empty strings. ✓
- `POST …/confirm`: collects all blockers in one pass (campaign still accepting, submitted apps, unassigned/conflict entries); returns 409 if any; on success sets all entries to `confirmed` and populates `interview` on each application. ✓
- `GET /api/interviews/mine`: interviewer role, returns confirmed entries for caller, ordered by start time. Returns `{items: []}` if schedule not confirmed. ✓

### mock/server.mjs

Three import lines and three registration calls added. `ApiError` extended with `extra` parameter. `errorBody` spreads `extra` into the error body (enabling `existingId` in duplicate-application 409). CSV and PDF response types handled. No existing behavior changed.

## Assessment

No implementation defects that would cause a FAIL for README or files 01–05 were found. All field shapes, role guards, error codes, status codes, and check orders match the contract. The only differences from contract example values (generate output slot assignments, confirm message wording) are NOTEs in the contract-checker, not FAILs. The coder's recorded run confirming 0 FAILs for files 01–05 is consistent with the implementation.

The four FAILs in the endpoint-coverage check are all 06-assessments.md endpoints, which are out of scope for this implementation task.
