# brief.md — what we gave the assistant (PA#3, ClubFlow front end)

Team: Đào Duy Long (24127443), Nguyễn Hữu Tường (24127584)
Assistants: Claude (claude.ai chat) for planning and review; Kiro / Codex (agentic sessions in the repository) for writing the contract, the mock and the code. Prompts are pasted in the order they were sent, each as sent.

## Member A — Đào Duy Long (24127443)

### Prompt 1 — Kiro: write docs/api/03-setup.md, 04-applications.md and 05-schedule.md
 
```
You are helping with CSC13008 PA#3 (ClubFlow). We work contract-first: today you write
ONLY the API contract. Do not write or change any code.
 
READ FIRST, in this order: CLAUDE.md, docs/clubflow-business-spec.md, docs/api/README.md,
docs/api/01-auth.md, docs/api/02-campaigns.md, tools/contract-check-README.md (the format
rules the grader's tool uses), and mock/data/ (read-only, to see the ids already used).
 
TASK: create exactly three files and nothing else:
 
- docs/api/03-setup.md: interviewers with the positions they cover and their available slots;
  rooms chosen from the existing list; one slot duration for the campaign (15, 20 or 30 minutes).
 
- docs/api/04-applications.md: list with search, filter, sort, pagination and statistics; CSV
  export; one application (role-aware); apply with the fixed form (student info, CV as PDF up
  to 5 MB, statement up to 300 words, availability chosen from the club's slots) as a curl/sh
  multipart example; duplicate application for the same position; campaign closed; shortlist or
  reject one application; internal note; CV download.
 
- docs/api/05-schedule.md: generate a draft (date, time window, duration); read the draft;
  Edit and Resolve an entry; + Assign Slot for an Unassigned application; Save Changes (keeps
  the draft only); export the table as CSV; the closing of applications; Approve & Confirm;
  the interviewer's assigned interviews; what the applicant sees once confirmed.
 
You may also add the rows for these endpoints to the endpoint table in docs/api/README.md.
Do not touch anything else (mock/, client/, 01, 02, 06).
 
SHARED FACTS: campaign c-2026; users u-exec, u-studenta, u-int-content (Nam),
u-int-comms (Hân); token names exec, studentA, int-content, int-comms (check FRONTEND.md
for any other); positions with the p-… ids already in 02; interview ids e-01 (A01) and
e-02 (A02), and an interview id is the id of its schedule entry. Applications are A01–A24:
A01 = Student A / Content, A02 = Student A / Communications, both submitted when the mock
starts. Statuses: submitted, shortlisted, rejected. Schedule row statuses: proposed,
unassigned (with a reason), conflict (naming what overlaps). Use the error shape, field
naming and style of README and 02. Keep ids and names exactly as they are there.
 
FOR EVERY ENDPOINT: who may call it (roles); path and query parameters; body fields with
type, required or not, and limits; the success answer; every error answer that can happen
(400 with a message per field, 401, 403, 404, 409 where they apply); at least one example.
At the end of each file add a "## Changes" section (empty list with a header line is fine
for now).
 
RULES THAT MATTER:
 
1. Examples follow tools/contract-check-README.md exactly: a request block then its answer
   block, both fenced http; {{token:name}} for tokens; no "…" in request bodies; "…" only
   where the answer may vary. The tool compares the status and every field name at every
   depth, so the answer example must show exactly the fields the server will return.
 
2. All examples run in file order on one fresh mock: README, then 01 … 06, top to bottom.
   Write them so they work in that order. State left by 02: c-2026 published and still
   accepting applications. 04 must end with A01 and A02 both shortlisted and each decided
   by its own request (show that deciding A01 leaves A02 unchanged). A successful apply by
   studentA goes to a third position (not Content, not Communications) and returns the next
   id (A25); applying again to Content opens A01 (409, per the README error shape, with the
   existing application id).
 
3. In 05, the Approve & Confirm example that is REFUSED (409, naming the Unassigned and
   Conflict applications) comes BEFORE the one that succeeds. Use the brief's story: A01
   and A02 both at 09:00–09:20 gives a real overlap (same applicant) and blocks
   confirmation; one is moved, the draft is checked again, then the campaign's applications
   are closed, then confirm succeeds. At the end of 05, A01 and A02 are confirmed at
   different times, and edits or regeneration answer 409.
 
4. Counts are always computed from the rows: in every example, the numbers in a summary or
   statistics object must add up to the rows shown (proposed + unassigned + conflict = rows).
   No person is both an applicant and an interviewer. A Conflict is a real overlap of the
   same applicant, interviewer or room. Internal notes are never shown to applicants or
   interviewers. The word "verified" never appears.
 
5. Errors that depend on a later state (for example editing after confirmation) may be
   described in prose and shown by an example only where the state exists.
 
6. Do not invent endpoints the screens do not need. Do not edit 01, 02 or 06; if something
   there blocks you (for example no endpoint to close applications, or an error shape that
   cannot carry the existing application id), STOP and list it at the top of your reply
   instead of guessing.
 
When done, reply with: the endpoint table (method, path, roles, file) you added; every
assumption you made; and every conflict with 01 or 02.
```
 
### Prompt 2 — Kiro: fix 03-setup.md, 04-applications.md and 05-schedule.md (four problems)
 
```
Fix docs/api/04-applications.md and 05-schedule.md and 03-setup.md only.
Do not touch other files.
 
(a) The mock will seed 24 applications A01-A24 (A01 and A02 = Student A, both submitted;
the others belong to other applicants, none shortlisted). Update every example in 04 so
totals, summaries, stats and the p-design filter are consistent with 24 applications; the
apply example still returns A25.
 
(b) Interviewer assignment in 03/05 must respect positions: the manual assignment of e-03
must use an interviewer who covers p-events; add p-events to that interviewer in 03 and
change the Unassigned reason to a missing slot or room.
 
(c) Use only rooms listed in the 03 PUT example in 05.
 
(d) Remove the "…" body from the CSV export answers.
 
List every change you made. If you think an endpoint is missing, stop and say so.
```
 
### Prompt 3 — Kiro: fix 05-schedule.md only: availability-respecting edit sequence
 
```
Fix only docs/api/05-schedule.md. Do not touch other files.
 
Problem: after "+ Assign Slot", e-03 (A25, u-int-content) sits at s-3 but u-int-content
is only available s-1 and s-2 (03-setup.md). A manual edit must still respect both
parties' availability.
 
New edit sequence, all valid at every step:
 
1. PATCH e-02 body {"slotId":"s-3"} (resolves the conflict). e-01 stays at s-1,
   e-03 stays unassigned.
 
2. PATCH e-01 body {"slotId":"s-2","room":"Room B-202"}. This frees s-1.
 
3. PATCH e-03 body {"slotId":"s-1","room":"Room A-101"}; status becomes proposed.
 
Final: e-03 = 09:00-09:20 Room A-101, e-01 = 09:20-09:40 Room B-202,
e-02 = 09:40-10:00 Room B-202. Update every later answer to match: the intermediate PATCH
answers, Save, Confirm success, post-confirm 409 examples, GET /api/interviews/mine
(u-int-content sees e-03 then e-01, ordered by start), GET /api/applications/mine
(A01 09:20 Room B-202, A02 09:40 Room B-202, A25 09:00 Room A-101), and any prose
describing the sequence. Keep summary counts equal to the rows. List every change.
```

### Prompt 4 — Kiro: build mock/routes/setup.mjs, applications.mjs and schedule.mjs with mock/data/, then run contract-check

```
You are helping with CSC13008 PA#3 (ClubFlow). We work contract-first. The contract
files in docs/api/ are DONE and are the source of truth: you build the mock to match
them. Never edit docs/api/, client/ or CLAUDE.md.

READ FIRST, in this order: CLAUDE.md, docs/api/README.md (conventions, roles, order of
checks, the error shape, the contract-check section), docs/api/03-setup.md,
04-applications.md, 05-schedule.md, then mock/server.mjs, mock/state.mjs,
mock/routes/auth.mjs and mock/routes/campaigns.mjs (my teammate wrote these; follow
their style), and tools/contract-check.mjs (the grader's tool). If
tools/contract-check-README.md exists, read it too. Do not assume any other file exists.

TASK: build the mock for the endpoints of 03, 04 and 05 only. Do not build 06
(assessments): that is my teammate's.

1. One route module per contract file, same shape as auth.mjs and campaigns.mjs:
   mock/routes/setup.mjs (03), mock/routes/applications.mjs (04),
   mock/routes/schedule.mjs (05).

2. Seed data in mock/data/ (applications, setup; add a file for the schedule only if
   it needs one). Seed exactly the state that the contract says at the start of its
   examples. Take every id, name, position, status, count and date from the examples of
   04 so that totals and statistics add up (24 applications A01-A24; A01 = Student A /
   Content and A02 = Student A / Communications, both submitted; no person is both an
   applicant and an interviewer). Interviewers, positions, slots and rooms come from 03.

3. mock/state.mjs: add exports for your areas only (applications, setup, schedule). Do
   not change existing exports. state.applications must be the array that the removal
   check in campaigns.mjs reads, so the 02 example "remove a position that has
   applications" (409 on c-2026) now passes.

4. Behaviour: everything the three files say. Roles and the 400/401/403/404/409 answers
   in the order of checks of README. Multipart parsing with Node built-ins only (no npm
   package): CV is a PDF up to 5 MB, statement up to 300 words, availability chosen from
   the club's slots. Duplicate application for the same position is 409 with the
   existing id as the contract shows. Campaign closed. CSV exports. CV download.
   Internal notes are never shown to applicants or interviewers. The schedule (generate,
   edit and resolve with availability checks, assign slot, save, close applications,
   confirm refused with 409 and then confirm success, 409 on edits after confirmation,
   interviews/mine, applications/mine) computes every summary from the rows, so
   proposed + unassigned + conflict = rows. The word "verified" never appears. The four
   MOCK_MODE values (normal, slow, error, empty) must work: reuse the shared handling of
   server.mjs.

5. server.mjs belongs to my teammate. Add ONLY the import and register lines for your
   three modules, change nothing else, and tell me the exact lines you added.

6. Run: start the mock fresh (state is in memory and the examples change it, so restart
   before every run), then `node tools/contract-check.mjs --base http://localhost:3001`.
   Repeat until there is no FAIL for README and files 01 to 05. FAILs for 06 are expected
   (assessments not built): list them separately. For every other FAIL say which side is
   wrong: the mock (fix it) or the contract (STOP: do not edit docs/api/, list the
   contract line and why).

Do not commit. When done, reply with: the files you created or changed; the contract-check
summary of the last run; every assumption you made; every conflict with the contract;
and what you could not check (for example, no browser was opened). Do not claim a check
you did not run.
```

### Prompt 5 — Kiro: check that Tường's React foundation is in the repository (no file changed)

```
Check only. Do not create, edit or delete any file, and do not commit. You may run
git fetch, git status, git log, ls, npm install and npm run build.

Goal: tell me whether Tường's React foundation is in this repository, so that I can
start my screens (C3, C4, C7, C8, C9, C11).

1. Run `git fetch origin`, `git status` and `git log HEAD..origin/<current branch>
   --oneline`. If origin has commits that are not in my working tree, list them and say
   that I must pull first.
2. In client/, check that each of these exists, and say yes or no for each:
   package.json (scripts dev, build, preview); vite.config.js with the /api proxy in
   both server.proxy and preview.proxy; src/main.jsx with the routes of the table in
   FRONTEND.md; src/api.js; src/auth/AuthContext.jsx; the RequireRole guard; the
   LoadingState, ErrorState and EmptyState components; the useLoad hook; the layout
   (header, nav, main, footer); and one stub page under src/pages/ for each of
   these screens: campaign, setup, applications, application detail, schedule,
   results, interviewer home, interview detail.
3. Run `npm install` and then `npm run build` in client/. Give the result.
4. Read src/api.js and tell me in 3 lines what it can do (JSON, FormData, text or Blob
   answers, how it reads the error shape) and what useLoad returns.
5. Say whether main.jsx wraps the app in StrictMode, and whether any rule of CLAUDE.md
   is already broken in what exists (!important, <a href> to an app page, a mock URL
   or a password in client/src).

Reply with a table: item, yes/no, file. Then one line: "Foundation OK" if 1 to 3 are all
fine, or "Foundation NOT READY" with the list of what is missing or failing. Do not
build the missing part. Do not claim a check you did not run.
```

### Prompt 6 — Kiro: make Generate return the Conflict and Unassigned entries of the contract example (mock/routes/schedule.mjs)

```
Change only mock/routes/schedule.mjs (and mock/data/ if needed). Do not touch docs/api/,
client/ or the other route modules. Do not commit.

First, without changing anything: start the mock fresh and run
`node tools/contract-check.mjs --base http://localhost:3001`. The result must be 58 of 58
examples, and the only FAIL is the README coverage of 06. If not, STOP and report the
first FAIL line only.

Problem: POST /api/campaigns/c-2026/schedule/generate uses first-fit, so the draft has no
Conflict (proposed 2, conflict 0). The contract example in docs/api/05-schedule.md (the
generate example) has A01 and A02 of the same applicant both at 09:00-09:20 (a real
overlap, status conflict with the reason shown there), A25 unassigned with its reason,
and summary proposed 1 / unassigned 1 / conflict 1. The front end cannot show the
Resolve and + Assign Slot steps without it.

Make the generated draft equal that example field by field (entries, statuses, reasons,
summary), computed from the rows, not hard-coded text in the answer. Then make the
confirm-refused message use the wording of its example. Restart the mock and run
`node tools/contract-check.mjs --base http://localhost:3001` again: the 58 examples must
still pass, and the NOTEs about generate, schedule and confirm should be gone. If matching
the example breaks a later example (the PATCH sequence), STOP and tell me which one.
Reply with: the files changed, the result of both runs, every assumption. Do not claim a
check you did not run.
```

### Prompt 7 — Kiro: build C3, the Create campaign screen (/executive/campaign)

```
COMMON RULES. Work in client/ only. Tường's foundation is in place and was checked:
api.js (JSON and FormData only; it returns { } for 204 and throws ApiError with code,
message and fields), AuthContext, RequireRole, LoadingState / ErrorState / EmptyState,
useLoad (returns { status, data, error, reload } with status loading | ready | empty |
error, aborts on unmount), the layout, main.jsx with the routes, and one stub page per
screen. Read first: CLAUDE.md (all of it), FRONTEND.md (Routes, Demo accounts),
docs/api/README.md, the contract files named below, then the existing client/src (api.js,
useLoad, the shared components, the stub of your screen).
Never edit docs/api/ or mock/. Do not edit Tường's files (api.js, auth/, components/,
layout, main.jsx, existing rules of styles.css): put your screen in its own file under
src/pages/ (replace the stub's content, keep its route and file name) and add your CSS
as a new numbered section at the end of client/src/styles.css. If you need a change in a
shared file, or an endpoint that the contract does not have, STOP and tell me instead of
guessing.
Rules for every screen: all data through api.js and useLoad (one request per load, no
repeated request, AbortController on unmount); loading, error with Retry, and empty
states; one message per field from the API's 400 `fields`, tied with aria-describedby;
the submit button disabled while a request is out; what the user typed stays after an
error; times shown in Asia/Ho_Chi_Minh; never compare a date with the browser's clock;
semantic landmarks and one h1; mobile-first at 360/768/1280, 44 px targets, spacing
scale, no !important, no inline style for layout, never <a href> to a page of the app;
the word "verified" never appears.
When done: run `npm run build`; start the mock fresh (`node mock/server.mjs`), sign in as
the Executive and walk through the screen; read the mock's request log to confirm there
is no repeated request; check 360, 768 and 1280 px (scrollWidth > clientWidth is false);
try MOCK_MODE slow, error and empty. Do not commit. Reply with: the files you created or
changed, what you ran and saw, every assumption, and what you did not check. Do not claim
a check you did not run.

Contracts: docs/api/02-campaigns.md (and the error shape in docs/api/README.md).
Build the Executive screen C3, the route of FRONTEND.md for creating a campaign:
- A form for the campaign object: name, club, description, instructions, opens and closes
  (date-times in Vietnam time), and a list of position rows (department, title, quota,
  description, requirements). The position id is required when a position is sent:
  generate it as the contract says. Add row and Remove row buttons; at least one row
  always stays.
- Save Draft: POST /api/campaigns the first time (the draft needs only the name, 1 to 120
  characters: the only check made in the browser), then PUT /api/campaigns/:id.
- Preview: shows the campaign as the Visitor will see it, built from the form state only.
  Do not add an endpoint and do not send a request for it.
- Publish: save first, then POST /api/campaigns/:id/publish. A 400 VALIDATION shows one
  message per field on the matching input, including keys like positions[1].quota on the
  right row. A 409 shows its message. Success shows the status the API returned
  ("queued" or "published") as text. Never decide queued vs published in the browser.
- Load an existing draft only if FRONTEND.md says the route does so; otherwise start empty.
Check as the Executive, and that the Applicant is redirected by RequireRole. Because each
example changes the mock's state, restart the mock before every walk-through.
```

### Prompt 8 — Kiro: build C4, the Interview setup screen (/executive/setup)

```
COMMON RULES. Work in client/ only. Tường's foundation is in place and was checked:
api.js (JSON and FormData only; it returns { } for 204 and throws ApiError with code,
message and fields), AuthContext, RequireRole, LoadingState / ErrorState / EmptyState,
useLoad (returns { status, data, error, reload } with status loading | ready | empty |
error, aborts on unmount), the layout, main.jsx with the routes, and one stub page per
screen. Read first: CLAUDE.md (all of it), FRONTEND.md (Routes, Demo accounts),
docs/api/README.md, the contract files named below, then the existing client/src (api.js,
useLoad, the shared components, the stub of your screen).
Never edit docs/api/ or mock/. Do not edit Tường's files (api.js, auth/, components/,
layout, main.jsx, existing rules of styles.css): put your screen in its own file under
src/pages/ (replace the stub's content, keep its route and file name) and add your CSS
as a new numbered section at the end of client/src/styles.css. If you need a change in a
shared file, or an endpoint that the contract does not have, STOP and tell me instead of
guessing.
Rules for every screen: all data through api.js and useLoad (one request per load, no
repeated request, AbortController on unmount); loading, error with Retry, and empty
states; one message per field from the API's 400 `fields`, tied with aria-describedby;
the submit button disabled while a request is out; what the user typed stays after an
error; times shown in Asia/Ho_Chi_Minh; never compare a date with the browser's clock;
semantic landmarks and one h1; mobile-first at 360/768/1280, 44 px targets, spacing
scale, no !important, no inline style for layout, never <a href> to a page of the app;
the word "verified" never appears.
When done: run `npm run build`; start the mock fresh (`node mock/server.mjs`), sign in as
the Executive and walk through the screen; read the mock's request log to confirm there
is no repeated request; check 360, 768 and 1280 px (scrollWidth > clientWidth is false);
try MOCK_MODE slow, error and empty. Do not commit. Reply with: the files you created or
changed, what you ran and saw, every assumption, and what you did not check. Do not claim
a check you did not run.

Contracts: docs/api/03-setup.md.
Build C4, the interview setup:
- Interviewers, each with the positions he or she covers and the slots he or she is
  available for; the rooms chosen from the existing list; one slot duration of 15, 20 or
  30 minutes.
- Load with GET /api/campaigns/:id/interview-setup and GET /api/campaigns/:id/slots as the
  contract says (one request each, in parallel); save with PUT.
- The browser checks only that required fields are not empty. Slot times, duplicate rooms
  and the like come back from the API as 400 VALIDATION with keys such as slots[0].end:
  show each on its field.
- A 409 (setup locked after confirmation) is shown as a message and the form becomes
  read-only.
- "Continue to Interview Scheduling" is a <Link> to the schedule route of FRONTEND.md and
  is enabled only after a successful save.
```

### Prompt 9 — Kiro: build C7, the Applications review screen (/executive/applications)

```
COMMON RULES. Work in client/ only. Tường's foundation is in place and was checked:
api.js (JSON and FormData only; it returns { } for 204 and throws ApiError with code,
message and fields), AuthContext, RequireRole, LoadingState / ErrorState / EmptyState,
useLoad (returns { status, data, error, reload } with status loading | ready | empty |
error, aborts on unmount), the layout, main.jsx with the routes, and one stub page per
screen. Read first: CLAUDE.md (all of it), FRONTEND.md (Routes, Demo accounts),
docs/api/README.md, the contract files named below, then the existing client/src (api.js,
useLoad, the shared components, the stub of your screen).
Never edit docs/api/ or mock/. Do not edit Tường's files (api.js, auth/, components/,
layout, main.jsx, existing rules of styles.css): put your screen in its own file under
src/pages/ (replace the stub's content, keep its route and file name) and add your CSS
as a new numbered section at the end of client/src/styles.css. If you need a change in a
shared file, or an endpoint that the contract does not have, STOP and tell me instead of
guessing.
Rules for every screen: all data through api.js and useLoad (one request per load, no
repeated request, AbortController on unmount); loading, error with Retry, and empty
states; one message per field from the API's 400 `fields`, tied with aria-describedby;
the submit button disabled while a request is out; what the user typed stays after an
error; times shown in Asia/Ho_Chi_Minh; never compare a date with the browser's clock;
semantic landmarks and one h1; mobile-first at 360/768/1280, 44 px targets, spacing
scale, no !important, no inline style for layout, never <a href> to a page of the app;
the word "verified" never appears.
When done: run `npm run build`; start the mock fresh (`node mock/server.mjs`), sign in as
the Executive and walk through the screen; read the mock's request log to confirm there
is no repeated request; check 360, 768 and 1280 px (scrollWidth > clientWidth is false);
try MOCK_MODE slow, error and empty. Do not commit. Reply with: the files you created or
changed, what you ran and saw, every assumption, and what you did not check. Do not claim
a check you did not run.

Contracts: docs/api/04-applications.md.

First, a helper. api.js only returns JSON, so it cannot download the CSV exports or the CV
PDF. Do NOT edit api.js. Create one new file, client/src/download.js, with one function
that sends a GET to a relative /api path with the same Authorization: Bearer token that
api.js uses (read how AuthContext stores the token; do not copy the token anywhere else),
reads the answer as a Blob, and starts the download from a temporary object URL that is
revoked afterwards. On an error answer it reads the JSON error shape and throws an
ApiError like api.js does (import ApiError from api.js; if it is not exported, STOP and
tell me). List this new file in your reply so that I can tell Tường.

Build C7, the applications review:
- Statistics from GET /api/applications/stats and the list from GET /api/applications, in
  parallel on load. Every count shown comes from the answer, not from the browser.
- Search with a 300 ms debounce, filter (position, status), sort and pagination. Keep every
  one of them in the URL query string (useSearchParams) so that they survive closing the
  drawer, Back and a reload. Use the query names of the contract. Changing a filter resets
  the page to 1 and sends one request.
- CSV: GET /api/applications/export with the current filters, through download.js.
- Drawer: opening a row calls GET /api/applications/:id. The CV is downloaded through GET
  /api/applications/:id/cv with download.js. Shortlist or reject through POST
  /api/applications/:id/decision. The internal note through POST
  /api/applications/:id/note. The drawer updates from each answer.
- Closing the drawer must NOT call the list again and must keep the filters. The drawer is
  a section with a heading; focus moves into it when it opens and back to the row when it
  closes; Escape closes it.
- Statuses are submitted, shortlisted and rejected, shown as text and not by colour alone.
- The internal note is shown only to the Executive: never put it in any text that an
  Applicant or Interviewer screen could show.
```

### Prompt 10 — Kiro: add MOCK_SCENARIO=schedule to the mock (shortlisted A01, A02 and A25)

```
Change only mock/ (server.mjs, state.mjs, mock/data/ or the route modules). Do not touch
docs/api/ or client/. Do not commit.

Problem: to build and test the schedule screens (C8, C9) the front end needs the state that
the examples of 04 and 05 create before Generate: A01 and A02 shortlisted, and A25
(Student A, p-events, availability s-1 and s-3) submitted and shortlisted. A fresh mock does
not have this and must not have it by default: the apply example of 04 creates A25, so
seeding A25 would turn that 201 into a 409 and break contract-check.

Add an optional environment variable MOCK_SCENARIO, read once at start like MOCK_MODE.
- When it is absent the mock must behave exactly as it does now.
- When it is "schedule", the initial state is: A01 and A02 shortlisted; A25 exists with the
  fields that the 201 answer of the apply example in 04-applications.md shows (the same id,
  position, availability and submittedAt shape), status shortlisted. Nothing else changes
  (campaign, setup, slots, other applications). The counts and statistics must stay
  consistent with the rows (total 25, shortlisted 3, and so on).

Checks, restart the mock before each:
1. Without the variable: `node tools/contract-check.mjs --base http://localhost:3001` gives
   the same result as before (60 of 77, the 17 FAIL lines only in 06-assessments.md).
2. With MOCK_SCENARIO=schedule, sign in as the Executive and call POST
   /api/campaigns/c-2026/schedule/generate: e-01 proposed, e-02 conflict, e-03 unassigned,
   summary proposed 1 / unassigned 1 / conflict 1. Then run the contract's PATCH sequence of
   05-schedule.md (resolve, edit, assign), save, close applications and confirm, and tell me
   whether each answer matches the example.
   (contract-check is expected to FAIL with this variable, because A25 already exists; do
   not try to fix that.)
Reply with: the files changed, the result of both checks, every assumption. Do not claim a
check you did not run.
```

### Prompt 11 — Kiro: build C8 and C9, the Scheduling and Confirmation screens (/executive/schedule)

```
COMMON RULES. Work in client/ only. Tường's foundation is in place and was checked:
api.js (JSON and FormData only; it returns { } for 204 and throws ApiError with code,
message and fields), AuthContext, RequireRole, LoadingState / ErrorState / EmptyState,
useLoad (returns { status, data, error, reload } with status loading | ready | empty |
error, aborts on unmount), the layout, main.jsx with the routes, and one stub page per
screen. Read first: CLAUDE.md (all of it), FRONTEND.md (Routes, Demo accounts),
docs/api/README.md, the contract files named below, then the existing client/src (api.js,
useLoad, the shared components, the stub of your screen).
Never edit docs/api/ or mock/. Do not edit Tường's files (api.js, auth/, components/,
layout, main.jsx, existing rules of styles.css): put your screen in its own file under
src/pages/ (replace the stub's content, keep its route and file name) and add your CSS
as a new numbered section at the end of client/src/styles.css. If you need a change in a
shared file, or an endpoint that the contract does not have, STOP and tell me instead of
guessing.
Rules for every screen: all data through api.js and useLoad (one request per load, no
repeated request, AbortController on unmount); loading, error with Retry, and empty
states; one message per field from the API's 400 `fields`, tied with aria-describedby;
the submit button disabled while a request is out; what the user typed stays after an
error; times shown in Asia/Ho_Chi_Minh; never compare a date with the browser's clock;
semantic landmarks and one h1; mobile-first at 360/768/1280, 44 px targets, spacing
scale, no !important, no inline style for layout, never <a href> to a page of the app;
the word "verified" never appears.
When done: run `npm run build`; start the mock fresh (`node mock/server.mjs`), sign in as
the Executive and walk through the screen; read the mock's request log to confirm there
is no repeated request; check 360, 768 and 1280 px (scrollWidth > clientWidth is false);
try MOCK_MODE slow, error and empty. Do not commit. Reply with: the files you created or
changed, what you ran and saw, every assumption, and what you did not check. Do not claim
a check you did not run.

Contracts: docs/api/05-schedule.md, and 04 for the application ids it mentions.

Before building: start the mock with the scenario of Prompt 10
(`$env:MOCK_SCENARIO="schedule"; node mock/server.mjs`), sign in as the Executive and call
POST /api/campaigns/c-2026/schedule/generate. Use the request body of the generate example
of 05-schedule.md (date 2026-11-20, windowStart 09:00, windowEnd 12:00, slotDuration 20).
The answer must have one Conflict and one Unassigned (proposed 1 / unassigned 1 /
conflict 1). If not, STOP and tell me what the answer was. Do NOT change mock/ yourself.
Restart the mock with the same variable after this check. Check also that
client/src/download.js exists; if not, STOP.

Build C8 and C9 on the routes of FRONTEND.md:
- C8: the form for the draft (date, time window, duration) and Generate. The table of
  entries with start, end, interviewer, room and status (proposed, unassigned, conflict),
  with the reason or the overlap named in the row. The summary counts come from the answer.
  Edit and Resolve an entry, and + Assign Slot for an Unassigned one, with
  PATCH /api/schedule/entries/:id. Use the whole schedule that each PATCH returns as the new
  state, and never call GET after a PATCH. Save Changes. Export CSV through download.js.
- C9: "Close applications" (the contract says which call) and then Approve & Confirm. A
  refused confirm (409) shows its message and lists the Unassigned and Conflict applications
  it names, and the draft stays editable. After a successful confirm the screen is read
  only: no edit controls, no Generate, and a clear text that the schedule is confirmed; if
  the API still answers 409 to an edit, show its message.
Do not assume the order of the entries: follow the contract. Test with the scenario mock:
Generate shows one Conflict and one Unassigned; resolve both with the contract's PATCH
sequence; close the applications; confirm. Restart the mock with the scenario before every
walk-through.
```

### Prompt 12 — Kiro: build mock/routes/assessments.mjs for 06-assessments.md

````
Change only mock/ (a new mock/routes/assessments.mjs, mock/state.mjs, mock/data/ if needed,
and the register lines in mock/server.mjs). Do not touch docs/api/ or client/. Do not
commit. Do not change the behaviour of the 01 to 05 routes.

Read first: CLAUDE.md, docs/api/README.md, docs/api/06-assessments.md, then
mock/server.mjs, mock/state.mjs, mock/routes/applications.mjs and schedule.mjs (follow
their style), and tools/contract-check.mjs.

Build the mock for every endpoint of 06-assessments.md (POST /api/interviews/:id/assessment,
PUT /api/applications/:id/result, POST /api/campaigns/:id/results/publish,
GET /api/notifications) and what its examples need on the existing endpoints (for
example GET /api/interviews/mine, which today fails its example at 06-assessments.md:65).
Roles, status codes, the order of checks of README, and the error shapes: exactly as the
contract says. Every count and flag is computed from the rows. The four MOCK_MODE values
must keep working. In server.mjs add only the import and register lines for the new module
and tell me the exact lines.

Checks, restart the mock fresh (no MOCK_SCENARIO) before each run:
`node tools/contract-check.mjs --base http://localhost:3001` must give 77 of 77 examples
answered as written, with no FAIL line. For every FAIL say which side is wrong: the mock
(fix it) or the contract (STOP; do not edit docs/api/, list the contract line and why).
Reply with: the files changed, the exact lines added to server.mjs, the result of the
last run, every assumption, and what you could not check. Do not claim a check you did
not run.
````

### Prompt 13 — Kiro: build the Executive side of C11, the Results screen (/executive/results)

````
COMMON RULES. Work in client/ only. Tường's foundation is in place and was checked:
api.js (JSON and FormData only; it returns { } for 204 and throws ApiError with code,
message and fields), AuthContext, RequireRole, LoadingState / ErrorState / EmptyState,
useLoad (returns { status, data, error, reload } with status loading | ready | empty |
error, aborts on unmount), the layout, main.jsx with the routes, and one stub page per
screen. Read first: CLAUDE.md (all of it), FRONTEND.md (Routes, Demo accounts),
docs/api/README.md, the contract files named below, then the existing client/src (api.js,
useLoad, the shared components, the stub of your screen).
Never edit docs/api/ or mock/. Do not edit Tường's files (api.js, auth/, components/,
layout, main.jsx, existing rules of styles.css): put your screen in its own file under
src/pages/ (replace the stub's content, keep its route and file name) and add your CSS
as a new numbered section at the end of client/src/styles.css. If you need a change in a
shared file, or an endpoint that the contract does not have, STOP and tell me instead of
guessing.
Rules for every screen: all data through api.js and useLoad (one request per load, no
repeated request, AbortController on unmount); loading, error with Retry, and empty
states; one message per field from the API's 400 `fields`, tied with aria-describedby;
the submit button disabled while a request is out; what the user typed stays after an
error; times shown in Asia/Ho_Chi_Minh; never compare a date with the browser's clock;
semantic landmarks and one h1; mobile-first at 360/768/1280, 44 px targets, spacing
scale, no !important, no inline style for layout, never <a href> to a page of the app;
the word "verified" never appears.
When done: run `npm run build`; start the mock fresh (`node mock/server.mjs`), sign in as
the Executive and walk through the screen; read the mock's request log to confirm there
is no repeated request; check 360, 768 and 1280 px (scrollWidth > clientWidth is false);
try MOCK_MODE slow, error and empty. Do not commit. Reply with: the files you created or
changed, what you ran and saw, every assumption, and what you did not check. Do not claim
a check you did not run.

Contracts: docs/api/06-assessments.md.
Before building: check that 06 exists, that mock/routes/assessments.mjs is registered and
that the endpoints answer (start the mock fresh, sign in as the Executive, call GET
/api/notifications). If not, STOP and say so. Do NOT change mock/ yourself.
Build the Executive side of C11 (route in FRONTEND.md):
- List the interviewed applicants and set each result through PUT
  /api/applications/:id/result.
- Publish the results through POST /api/campaigns/:id/results/publish, with a clear
  message when it is refused; after publishing the screen is read only.
- Notifications are shown only where the contract and FRONTEND.md say so
  (GET /api/notifications).
````

### Prompt 14 — Kiro: add assessment and resultPublished to every Executive view of an application (mock)

````
Change only mock/ (mock/routes/applications.mjs and, if needed, assessments.mjs or state.mjs). Do not touch docs/api/ or client/. Do not commit.

Problem: docs/api/06-assessments.md (lines 23 to 36) says that the application object has the added fields assessment, result and resultPublished, in the Executive view only. The mock's toExecView in applications.mjs omits assessment and resultPublished; only toExecViewWithAssessment in assessments.mjs has them. So GET /api/applications/:id as the Executive has no assessment and no resultPublished, and after the results are published a reload of the Results screen cannot know it.

Make every Executive view of an application include assessment (the submitted assessment object or null) and resultPublished, computed from state, never typed: GET /api/applications/:id, the answers of POST /api/applications/:id/note and POST /api/applications/:id/decision, and the answer of PUT /api/applications/:id/result. Use one shared function, not two copies. The Applicant view must have result only after publication and never assessment; the Interviewer never has result, note, studentEmail or phone. Do not change those views.

Then restart the mock fresh (no MOCK_SCENARIO) and run `node tools/contract-check.mjs --base http://localhost:3001`. EXPECTED: some examples in 04-applications.md and 05-schedule.md (the Executive views) will FAIL only because the answer has assessment and resultPublished and the example does not. Do NOT edit docs/api/. List every FAIL line (file, line number) and say for each whether its only differences are `$.assessment` and `$.resultPublished`. If any FAIL has another difference, or is in 01, 02, 03 or 06, STOP and tell me.
Reply with: the files changed, the full list of FAIL lines, every assumption. Do not claim a check you did not run.
````

### Prompt 15 — Kiro: make the whole interface of the four Executive screens English

````
COMMON RULES. Work in client/ only. Tường's foundation is in place and was checked:
api.js (JSON and FormData only; it returns { } for 204 and throws ApiError with code,
message and fields), AuthContext, RequireRole, LoadingState / ErrorState / EmptyState,
useLoad (returns { status, data, error, reload } with status loading | ready | empty |
error, aborts on unmount), the layout, main.jsx with the routes, and one stub page per
screen. Read first: CLAUDE.md (all of it), FRONTEND.md (Routes, Demo accounts),
docs/api/README.md, the contract files named below, then the existing client/src (api.js,
useLoad, the shared components, the stub of your screen).
Never edit docs/api/ or mock/. Do not edit Tường's files (api.js, auth/, components/,
layout, main.jsx, existing rules of styles.css): put your screen in its own file under
src/pages/ (replace the stub's content, keep its route and file name) and add your CSS
as a new numbered section at the end of client/src/styles.css. If you need a change in a
shared file, or an endpoint that the contract does not have, STOP and tell me instead of
guessing.
Rules for every screen: all data through api.js and useLoad (one request per load, no
repeated request, AbortController on unmount); loading, error with Retry, and empty
states; one message per field from the API's 400 `fields`, tied with aria-describedby;
the submit button disabled while a request is out; what the user typed stays after an
error; times shown in Asia/Ho_Chi_Minh; never compare a date with the browser's clock;
semantic landmarks and one h1; mobile-first at 360/768/1280, 44 px targets, spacing
scale, no !important, no inline style for layout, never <a href> to a page of the app;
the word "verified" never appears.
When done: run `npm run build`; start the mock fresh (`node mock/server.mjs`), sign in as
the Executive and walk through the screen; read the mock's request log to confirm there
is no repeated request; check 360, 768 and 1280 px (scrollWidth > clientWidth is false);
try MOCK_MODE slow, error and empty. Do not commit. Reply with: the files you created or
changed, what you ran and saw, every assumption, and what you did not check. Do not claim
a check you did not run.

Task: make the whole user interface of my screens English. No Vietnamese may remain in
them. This overrides "do not edit Tường's files" for nothing: you edit only these four
files: client/src/pages/ApplicationsPage.jsx, SchedulePage.jsx, CampaignPage.jsx and
ResultsPage.jsx. Do not edit styles.css unless a CSS comment of sections 9 to 13 has
Vietnamese text.

1. In ApplicationsPage.jsx and SchedulePage.jsx translate every Vietnamese text to clear,
   short English: visible text, button and link text, headings, table headers and
   captions, labels, option texts, placeholders, aria-label and other aria texts,
   status labels, error, empty, loading and success messages, and fallback messages like
   `err.message || '...'`. Also the mixed texts like `Resolve xung đột của ...` and
   `Edit ca của ...`: write them fully in English.
2. Status labels: applications are Submitted, Shortlisted and Rejected; schedule entries
   are Proposed, Confirmed, Conflict and Unassigned (the words of the contract). Do not
   change any value that is sent to or read from the API, and no id, class name, route,
   function name or query name.
3. Dates and times: in the five places that use the locale 'vi-VN'
   (ApplicationsPage.jsx:16, CampaignPage.jsx:31, ResultsPage.jsx:36, SchedulePage.jsx:18
   and SchedulePage.jsx:28) use 'en-GB' and keep timeZone 'Asia/Ho_Chi_Minh'. The time
   that is shown must stay the same; only the language of month and weekday names
   changes.
4. Do not translate text that comes from the API (names, positions, reasons, messages):
   show it as received.
5. Search again after the change, with the characters that have Vietnamese diacritics and
   also for common Vietnamese words written without diacritics (for example Xem, Luu, Tim
   kiem, Trang, Huy). Search the four files and also the other files of client/src; if
   Vietnamese text remains in a file that I did not list, do not edit it: list it as
   file:line and the text.

Run `npm run build`; then on a fresh mock (MOCK_SCENARIO=schedule when needed) open the
Applications and Schedule screens and check that no Vietnamese is left, including the
error state (MOCK_MODE=error), the empty state (MOCK_MODE=empty), the refusal message of
Confirm and the dates. Reply with: the files changed, the list of strings you changed
(old to new), the list of Vietnamese text that remains in files I do not own, what you
ran, and what you did not check. Do not claim a check you did not run.
````

### Prompt 16 — Kiro: build the Executive home screen (/executive)

````
COMMON RULES. Work in client/ only. Tường's foundation is in place and was checked:
api.js (JSON and FormData only; it returns { } for 204 and throws ApiError with code,
message and fields), AuthContext, RequireRole, LoadingState / ErrorState / EmptyState,
useLoad (returns { status, data, error, reload } with status loading | ready | empty |
error, aborts on unmount), the layout, main.jsx with the routes, and one stub page per
screen. Read first: CLAUDE.md (all of it), FRONTEND.md (Routes, Demo accounts),
docs/api/README.md, the contract files named below, then the existing client/src (api.js,
useLoad, the shared components, the stub of your screen).
Never edit docs/api/ or mock/. Do not edit Tường's files (api.js, auth/, components/,
layout, main.jsx, existing rules of styles.css): put your screen in its own file under
src/pages/ (replace the stub's content, keep its route and file name) and add your CSS
as a new numbered section at the end of client/src/styles.css. If you need a change in a
shared file, or an endpoint that the contract does not have, STOP and tell me instead of
guessing.
Rules for every screen: all data through api.js and useLoad (one request per load, no
repeated request, AbortController on unmount); loading, error with Retry, and empty
states; one message per field from the API's 400 `fields`, tied with aria-describedby;
the submit button disabled while a request is out; what the user typed stays after an
error; times shown in Asia/Ho_Chi_Minh; never compare a date with the browser's clock;
semantic landmarks and one h1; mobile-first at 360/768/1280, 44 px targets, spacing
scale, no !important, no inline style for layout, never <a href> to a page of the app;
the word "verified" never appears.
When done: run `npm run build`; start the mock fresh (`node mock/server.mjs`), sign in as
the Executive and walk through the screen; read the mock's request log to confirm there
is no repeated request; check 360, 768 and 1280 px (scrollWidth > clientWidth is false);
try MOCK_MODE slow, error and empty. Do not commit. Reply with: the files you created or
changed, what you ran and saw, every assumption, and what you did not check. Do not claim
a check you did not run.

Task: build the Executive home, the screen an Executive lands on after signing in (route
/executive), replacing the placeholder. Change only client/src/pages/ExecutiveHome.jsx and,
for new classes, a new section 14 at the end of client/src/styles.css (reuse the existing
classes such as page-title, card and stat where they fit).
Contract: docs/api/02-campaigns.md, endpoint GET /api/campaigns/current.
- One request on load, with useLoad and a useCallback fetcher, like HomePage.jsx.
- h1 "Executive home". Under it, the campaign: name, club, status (draft, queued or
  published, as the API returns it, shown as text), whether applications are accepted (the
  field acceptingApplications of the answer, shown as "Open" or "Closed" in words; never
  decide it from the browser's clock), opening and closing dates (en-GB, Asia/Ho_Chi_Minh,
  as HomePage does), the number of positions and the total quota, both counted from
  campaign.positions.
- Quick links as <Link>: Campaign (/executive/campaign), Interview setup
  (/executive/setup), Applications (/executive/applications), Interview schedule
  (/executive/schedule), Results (/executive/results). Each has a short sentence and a tap
  target of at least 44 px.
- States: loading, and error with Retry. Empty: when the API answers 404 NOT_FOUND or the
  campaign is missing, show "There is no campaign yet." with a <Link> to
  /executive/campaign. A campaign with positions: [] shows 0 positions and total quota 0,
  and does not crash.
- No data written into the component: only the labels and the sentences of the links.
Check as exec: open /executive directly at 360, 768 and 1280 px; try MOCK_MODE slow, error
(Retry recovers when the mock is back in normal mode) and empty.
````

### Prompt 17 — Kiro: fill the position filter of the Applications screen from the API

````
COMMON RULES. Work in client/ only. Tường's foundation is in place and was checked:
api.js (JSON and FormData only; it returns { } for 204 and throws ApiError with code,
message and fields), AuthContext, RequireRole, LoadingState / ErrorState / EmptyState,
useLoad (returns { status, data, error, reload } with status loading | ready | empty |
error, aborts on unmount), the layout, main.jsx with the routes, and one stub page per
screen. Read first: CLAUDE.md (all of it), FRONTEND.md (Routes, Demo accounts),
docs/api/README.md, the contract files named below, then the existing client/src (api.js,
useLoad, the shared components, the stub of your screen).
Never edit docs/api/ or mock/. Do not edit Tường's files (api.js, auth/, components/,
layout, main.jsx, existing rules of styles.css): put your screen in its own file under
src/pages/ (replace the stub's content, keep its route and file name) and add your CSS
as a new numbered section at the end of client/src/styles.css. If you need a change in a
shared file, or an endpoint that the contract does not have, STOP and tell me instead of
guessing.
Rules for every screen: all data through api.js and useLoad (one request per load, no
repeated request, AbortController on unmount); loading, error with Retry, and empty
states; one message per field from the API's 400 `fields`, tied with aria-describedby;
the submit button disabled while a request is out; what the user typed stays after an
error; times shown in Asia/Ho_Chi_Minh; never compare a date with the browser's clock;
semantic landmarks and one h1; mobile-first at 360/768/1280, 44 px targets, spacing
scale, no !important, no inline style for layout, never <a href> to a page of the app;
the word "verified" never appears.
When done: run `npm run build`; start the mock fresh (`node mock/server.mjs`), sign in as
the Executive and walk through the screen; read the mock's request log to confirm there
is no repeated request; check 360, 768 and 1280 px (scrollWidth > clientWidth is false);
try MOCK_MODE slow, error and empty. Do not commit. Reply with: the files you created or
changed, what you ran and saw, every assumption, and what you did not check. Do not claim
a check you did not run.

Task: remove the position list that is written into ApplicationsPage.jsx (the constant
POSITIONS, near lines 82 to 88; find it by name) and fill the Position filter from the API.
Change only client/src/pages/ApplicationsPage.jsx.
Contract: docs/api/02-campaigns.md (GET /api/campaigns/current, the field positions with id
and title).
- Load the current campaign once with useLoad and a useCallback fetcher (one request, abort
  on unmount). The options are "All positions" and one option per item of
  campaign.positions (value = id, text = title), taken from the answer only.
- If the request fails, the campaign is missing or positions is [], the select shows only
  "All positions"; the rest of the page (statistics, list, drawer, export) works as before
  and shows no new error.
- Do not change the other requests, the URL query handling, the debounce, the drawer or the
  export. A positionId in the URL that is not among the options stays in the URL and still
  filters the list.
- Leave no position id or title written in the file (search for p-content, p-events,
  p-design, p-communications and the four titles).
Check on a fresh mock: the select lists the campaign's positions; with MOCK_MODE=empty the
select shows only "All positions" and the page does not break; the mock's request log has
one GET /api/campaigns/current for each load of the page.
````

### Prompt 18 — Kiro: make the application drawer part of the URL (/executive/applications/:id)

````
COMMON RULES. Work in client/ only. Tường's foundation is in place and was checked:
api.js (JSON and FormData only; it returns { } for 204 and throws ApiError with code,
message and fields), AuthContext, RequireRole, LoadingState / ErrorState / EmptyState,
useLoad (returns { status, data, error, reload } with status loading | ready | empty |
error, aborts on unmount), the layout, main.jsx with the routes, and one stub page per
screen. Read first: CLAUDE.md (all of it), FRONTEND.md (Routes, Demo accounts),
docs/api/README.md, the contract files named below, then the existing client/src (api.js,
useLoad, the shared components, the stub of your screen).
Never edit docs/api/ or mock/. Do not edit Tường's files (api.js, auth/, components/,
layout, main.jsx, existing rules of styles.css): put your screen in its own file under
src/pages/ (replace the stub's content, keep its route and file name) and add your CSS
as a new numbered section at the end of client/src/styles.css. If you need a change in a
shared file, or an endpoint that the contract does not have, STOP and tell me instead of
guessing.
Rules for every screen: all data through api.js and useLoad (one request per load, no
repeated request, AbortController on unmount); loading, error with Retry, and empty
states; one message per field from the API's 400 `fields`, tied with aria-describedby;
the submit button disabled while a request is out; what the user typed stays after an
error; times shown in Asia/Ho_Chi_Minh; never compare a date with the browser's clock;
semantic landmarks and one h1; mobile-first at 360/768/1280, 44 px targets, spacing
scale, no !important, no inline style for layout, never <a href> to a page of the app;
the word "verified" never appears.
When done: run `npm run build`; start the mock fresh (`node mock/server.mjs`), sign in as
the Executive and walk through the screen; read the mock's request log to confirm there
is no repeated request; check 360, 768 and 1280 px (scrollWidth > clientWidth is false);
try MOCK_MODE slow, error and empty. Do not commit. Reply with: the files you created or
changed, what you ran and saw, every assumption, and what you did not check. Do not claim
a check you did not run.

Task: make the application drawer part of the URL, so that /executive/applications/:id
opens the list with the drawer of that application. Change only client/src/main.jsx (the
one exception to "do not edit Tường's files": the routes) and
client/src/pages/ApplicationsPage.jsx.
- main.jsx: replace the two routes /executive/applications and /executive/applications/A01
  with ONE route path="/executive/applications/:id?" whose element is ApplicationsPage,
  protected for 'executive' as now. One route, so that the page does not remount when the
  drawer opens or closes. Remove the import of ApplicationDetailPage; do not delete its
  file.
- ApplicationsPage.jsx: replace the local state openAppId with the id from useParams().
  Opening a row: navigate({ pathname: `/executive/applications/${id}`, search:
  location.search }). Closing the drawer (Close button and Escape): navigate({ pathname:
  '/executive/applications', search: location.search }), so the search, filters, sort and
  page stay. Keep the focus handling: into the drawer when it opens, back to the row's
  button when it closes; when it was opened by the URL there is no row button, so move
  focus to the drawer's heading.
- The list must not be requested again when the drawer opens or closes (the list fetcher
  depends on the query string only). Changing the search or a filter while the drawer is
  open keeps the drawer open.
- An unknown id (for example /executive/applications/A99) shows the drawer's error state
  with Retry and a Close button; the list stays.
- Browser Back after opening a drawer closes it.
Check as exec on a fresh mock: open /executive/applications/A01 directly (drawer open, list
behind it); open a drawer by clicking Review in a row (the URL changes); change the search
while it is open; close it (filters kept; read the request log: the list is not requested
again); reload on /executive/applications/A01; Back; /executive/applications/A99; and
360, 768 and 1280 px.
````

### Prompt 19 — Kiro: fix the aria-label on a div in CampaignPage.jsx (W3C error)

````
Change only client/src/pages/CampaignPage.jsx. Do not touch docs/api/, mock/, main.jsx,
api.js, auth/, components/, the layout, or styles.css. Do not commit.

Problem: the W3C validator (rendered HTML of /executive/campaign, copied from a clean
Chrome window) reports one error:

The aria-label attribute must not be specified on any div element unless the
element has a role value other than caption, code, deletion, emphasis, generic,
insertion, paragraph, presentation, strong, subscript, or superscript.
Snippet: <div class="position-card" aria-label="Position 1">

Fix: give that element role="group" and keep its aria-label exactly as it is, so each
position card keeps its accessible name. This is the smallest change: do not turn the
div into another element and do not rename any class.

The position cards are repeated once per row, so the fix goes in the JSX that renders
a row, not in each output row. Apply the same fix to every other place in
CampaignPage.jsx where aria-label or aria-labelledby is on a div or span without a role.

Then search ExecutiveHome.jsx, SetupPage.jsx, ApplicationsPage.jsx, SchedulePage.jsx and
ResultsPage.jsx for the same pattern (aria-label or aria-labelledby on a div or span with
no role). Do not edit them: list each place as file:line and the element.

Do not change any text, label, id, route, query name, or value sent to the API. Do not
change the use of aria-describedby for field errors.

Run npm run build. Reply with: the file changed, the old and the new line, the list of
other places found in my other files (file:line), and what you did not check. Do not
claim a check you did not run (you cannot run the W3C validator).
````

### Prompt 20 — Kiro: fix the aria-disabled on a span in SetupPage.jsx (W3C warning)

````
Change only client/src/pages/SetupPage.jsx and, only if it is needed to keep the look,
section 10 of client/src/styles.css (the section of the interview setup screen). Do not
touch docs/api/, mock/, main.jsx, api.js, auth/, components/, the layout, or any other
section of styles.css. Do not commit.

Problem: the W3C validator (rendered HTML of /executive/setup, copied from a clean
Chrome window) reports one warning:

The aria-disabled attribute should not be used on element span, since its
implicit role is generic.
Snippet: <span class="button button-secondary setup-link-disabled" aria-disabled="true">Contin…

This is the "Continue to Interview Scheduling" element before a save has succeeded.

Fix: render it as <button type="button" disabled> with the same classes and the same
visible text, and remove the aria-disabled attribute. After a successful save it must
still become a real <Link> to /executive/schedule, exactly as now. Do not change the
text, the route, or the moment when it becomes a link.

Check section 10 of styles.css for a rule that depends on the element being a span
(for example span.setup-link-disabled). If the button looks different from the span
because of the browser's default button style, adjust only that rule, with spacing
tokens and without !important. The element must keep a minimum height of 44 px.

Then search ExecutiveHome.jsx, CampaignPage.jsx, ApplicationsPage.jsx, SchedulePage.jsx
and ResultsPage.jsx for aria-disabled on an element that is not a button, input, select
or textarea. Do not edit them: list each place as file:line and the element.

Do not change any text, label, id, route, query name, or value sent to the API.

Run npm run build. Reply with: the files changed, the old and the new lines, the list
of other places found (file:line), and what you did not check. Do not claim a check you
did not run (you cannot run the W3C validator).
````

### Prompt 21 — Kiro: move aria-sort from the sort buttons to the column headers in ApplicationsPage.jsx (W3C errors)

````
Change only client/src/pages/ApplicationsPage.jsx. Do not touch docs/api/, mock/, main.jsx,
api.js, auth/, components/, download.js, the layout, or styles.css. Do not commit.

Problem: the W3C validator (rendered HTML of /executive/applications, copied from a clean
Chrome window) reports three errors of the same kind:

Attribute aria-sort not allowed on element button at this point.
Snippet: <th scope="col"><button type="button" class="sort-btn" aria-sort="none">Applic…
(and the same for the columns Position and Submitted, with aria-sort="none" and "ascending")

aria-sort is allowed on a column header, not on a button inside it.

Fix: for every sortable column, remove aria-sort from the <button class="sort-btn"> and put
it on the <th scope="col"> that contains the button, with exactly the same value as now
(none, ascending or descending, computed from the sort state as now). Keep the button, its
text, its class, its onClick and the sort behaviour unchanged. Do not change the sort
query names, the URL handling, the 300 ms debounce, the drawer, the export or any other
request.

The three columns in the error are the ones the validator reached; fix every column that
has a sort button, also if it was not in the error.

Then search ExecutiveHome.jsx, CampaignPage.jsx, SetupPage.jsx, SchedulePage.jsx and
ResultsPage.jsx for aria-sort. Do not edit them: list each place as file:line and the
element.

Do not change any text, label, id, route, query name, or value sent to the API.

Run npm run build. Reply with: the file changed, the old and the new lines for one
column (and how many columns you changed), the list of other places found (file:line),
and what you did not check. Do not claim a check you did not run (you cannot run the W3C
validator).
````

### Prompt 22 — Kiro: fix the nested main and the redundant aria-required on the schedule screen (W3C)

````
Change only client/src/pages/SchedulePage.jsx. Do not touch docs/api/, mock/, main.jsx,
api.js, auth/, components/, download.js, the layout, or styles.css. Do not commit.
SchedulePage.jsx is long: make small targeted edits and do not rewrite the file.

Problem: the W3C validator (rendered HTML of /executive/schedule before the first
Generate, copied from a clean Chrome window) reports two errors and four warnings.

Errors:

The main element must not appear as a descendant of the main element.
A document must not include more than one visible main element.
Snippet for both: ...app-main"><main class="app-main" id="main-content"><div c...

Warnings (four times, on the date, windowStart, windowEnd and slotDuration fields of the
Generate form):
3-6. Attribute aria-required is unnecessary for elements that have attribute required.
Snippet: <input id=":r2:-date" type="date" name="date" required="" aria-required="true" ...>

Step 1, find the cause of errors 1 and 2 without changing anything: read the layout
component and main.jsx, find where the app's <main id="main-content"> is rendered, and
find every <main> in SchedulePage.jsx. Say which of the two is the extra one.

If the extra <main> is in SchedulePage.jsx: replace it with a <div> (or remove the
wrapper if it only wraps), keep every class name and keep the one <h1> of the page.
Do not give the replacement an id that the layout already uses.
If the extra <main> is in the layout or any file I do not own: do NOT edit it. Stop
and list the file:line and the two elements.

Step 2, warnings 3 to 6: remove aria-required from the four fields of the Generate form
in SchedulePage.jsx and keep required. If the aria-required comes from a shared
component that I do not own, do not edit it: list file:line instead.

Do not change any text, label, id, route, query name, value sent to the API, or the
behaviour of Generate, Edit, Resolve, Assign Slot, Save, Export or Confirm.

Then search ExecutiveHome.jsx, CampaignPage.jsx, SetupPage.jsx, ApplicationsPage.jsx
and ResultsPage.jsx for aria-required next to required, and for a second <main>. Do not
edit them: list each place as file:line.

Run npm run build. Reply with: the files changed, the old and the new lines, which
element was the extra <main> and where it came from, the places found in my other
files (file:line), and what you did not check. Do not claim a check you did not run
(you cannot run the W3C validator).
````

### Prompt 23 — Kiro: remove the redundant aria-required in CampaignPage.jsx and delete two unused page files

````
COMMON RULES. Work in client/ only. Tường's foundation is in place and was checked:
api.js (JSON and FormData only; it returns { } for 204 and throws ApiError with code,
message and fields), AuthContext, RequireRole, LoadingState / ErrorState / EmptyState,
useLoad (returns { status, data, error, reload } with status loading | ready | empty |
error, aborts on unmount), the layout, main.jsx with the routes, and one stub page per
screen. Read first: CLAUDE.md (all of it), FRONTEND.md (Routes, Demo accounts),
docs/api/README.md, the contract files named below, then the existing client/src (api.js,
useLoad, the shared components, the stub of your screen).
Never edit docs/api/ or mock/. Do not edit Tường's files (api.js, auth/, components/,
layout, main.jsx, existing rules of styles.css): put your screen in its own file under
src/pages/ (replace the stub's content, keep its route and file name) and add your CSS
as a new numbered section at the end of client/src/styles.css. If you need a change in a
shared file, or an endpoint that the contract does not have, STOP and tell me instead of
guessing.
Rules for every screen: all data through api.js and useLoad (one request per load, no
repeated request, AbortController on unmount); loading, error with Retry, and empty
states; one message per field from the API's 400 `fields`, tied with aria-describedby;
the submit button disabled while a request is out; what the user typed stays after an
error; times shown in Asia/Ho_Chi_Minh; never compare a date with the browser's clock;
semantic landmarks and one h1; mobile-first at 360/768/1280, 44 px targets, spacing
scale, no !important, no inline style for layout, never <a href> to a page of the app;
the word "verified" never appears.
When done: run `npm run build`; start the mock fresh (`node mock/server.mjs`), sign in as
the Executive and walk through the screen; read the mock's request log to confirm there
is no repeated request; check 360, 768 and 1280 px (scrollWidth > clientWidth is false);
try MOCK_MODE slow, error and empty. Do not commit. Reply with: the files you created or
changed, what you ran and saw, every assumption, and what you did not check. Do not claim
a check you did not run.

Task: three small clean-ups. Change only client/src/pages/CampaignPage.jsx, delete the
two files named in step 3, and rebuild client/dist with npm run build. This overrides "do
not edit Tường's files" only for the deletion of those two files.
1. In CampaignPage.jsx remove the attribute aria-required="true" from the four elements
   that have it (they are near lines 204, 220, 238 and 527; find them by searching for
   aria-required, because the line numbers may have moved). Remove it only where the same
   element also has the native `required` attribute (W3C reports it as redundant). If one
   of them has aria-required but no native `required`, do not remove it: report it to me
   with the line. Change nothing else in the file; the schedule page was already fixed in
   the same way.
2. Before deleting anything, search client/src (every .js and .jsx file, main.jsx
   included) for LaterPage and ApplicationDetailPage, in imports and in JSX. If either
   name is still used anywhere, STOP: do not delete that file, list file:line of each
   use, and tell me. Delete only the files that have no use left.
3. Delete client/src/pages/LaterPage.jsx and client/src/pages/ApplicationDetailPage.jsx
   (only those that passed step 2).
4. Run `npm run build` in client/ and tell me the result (modules, any warning). Run
   `git status` and list every file under client/dist that changed, was added or was
   deleted. Do not commit.
Check: search client/src for aria-required (the only ones left are the ones you reported);
start the mock fresh, sign in as the Executive and open /executive/campaign: the form
still loads, a required field left empty still shows its message, Save Draft and Publish
still work as before; open /executive, /executive/applications and /executive/schedule
and check that no page is blank. Reply with the files changed or deleted, what you ran and
saw, and what you did not check. Do not claim a check you did not run.
````

### Prompt 24 — Kiro: delete two unused page files and rebuild dist

````
COMMON RULES. Work in client/ only. Tường's foundation is in place and was checked:
api.js (JSON and FormData only; it returns { } for 204 and throws ApiError with code,
message and fields), AuthContext, RequireRole, LoadingState / ErrorState / EmptyState,
useLoad (returns { status, data, error, reload } with status loading | ready | empty |
error, aborts on unmount), the layout, main.jsx with the routes, and one stub page per
screen. Read first: CLAUDE.md (all of it), FRONTEND.md (Routes, Demo accounts),
docs/api/README.md, the contract files named below, then the existing client/src (api.js,
useLoad, the shared components, the stub of your screen).
Never edit docs/api/ or mock/. Do not edit Tường's files (api.js, auth/, components/,
layout, main.jsx, existing rules of styles.css): put your screen in its own file under
src/pages/ (replace the stub's content, keep its route and file name) and add your CSS
as a new numbered section at the end of client/src/styles.css. If you need a change in a
shared file, or an endpoint that the contract does not have, STOP and tell me instead of
guessing.
Rules for every screen: all data through api.js and useLoad (one request per load, no
repeated request, AbortController on unmount); loading, error with Retry, and empty
states; one message per field from the API's 400 `fields`, tied with aria-describedby;
the submit button disabled while a request is out; what the user typed stays after an
error; times shown in Asia/Ho_Chi_Minh; never compare a date with the browser's clock;
semantic landmarks and one h1; mobile-first at 360/768/1280, 44 px targets, spacing
scale, no !important, no inline style for layout, never <a href> to a page of the app;
the word "verified" never appears.
When done: run `npm run build`; start the mock fresh (`node mock/server.mjs`), sign in as
the Executive and walk through the screen; read the mock's request log to confirm there
is no repeated request; check 360, 768 and 1280 px (scrollWidth > clientWidth is false);
try MOCK_MODE slow, error and empty. Do not commit. Reply with: the files you created or
changed, what you ran and saw, every assumption, and what you did not check. Do not claim
a check you did not run.

Task: two small clean-ups. Delete the two files named below and rebuild client/dist with
npm run build. Do not change CampaignPage.jsx or any other source file. This overrides "do
not edit Tường's files" only for the deletion of those two files.
1. Before deleting anything, search client/src (every .js and .jsx file, main.jsx
   included) for LaterPage and ApplicationDetailPage, in imports and in JSX. The only
   uses allowed are the two files themselves (ApplicationDetailPage.jsx imports
   LaterPage). If either name is used anywhere else, STOP: do not delete, list file:line of
   each use, and tell me.
2. Delete client/src/pages/LaterPage.jsx and client/src/pages/ApplicationDetailPage.jsx.
3. Run `npm run build` in client/ and tell me the result (modules, any warning). Run
   `git status` and list every file under client/dist that changed, was added or was
   deleted. Do not commit.
Check: start the mock fresh, sign in as the Executive and open /executive,
/executive/campaign, /executive/applications, /executive/applications/A01,
/executive/setup, /executive/schedule and /executive/results: no page is blank and no
console error about a missing module. Reply with the files deleted, what you ran and saw,
and what you did not check. Do not claim a check you did not run.
````

### Prompt 25 — Kiro: remove hardcoded CAMPAIGN_ID from SchedulePage

```
Fix one rule violation in client/src/pages/SchedulePage.jsx.

READ FIRST: CLAUDE.md (the "no data written into a component" rule and the Fix-these list),
client/src/pages/SetupPage.jsx (the pattern to follow), client/src/pages/SchedulePage.jsx
(the file to fix).

PROBLEM: line 12 of SchedulePage.jsx has:
  const CAMPAIGN_ID = 'c-2026'; // one campaign per app per spec
This is a hardcoded campaign id in a component, which violates CLAUDE.md.

FIX: apply the same pattern that SetupPage.jsx uses — fetch GET /api/campaigns/current
with useLoad and a useCallback fetcher, then use campaign.id from the response for all
existing requests (generate, GET schedule, save, confirm, export, close-applications PUT).
Show loading and error (with Retry) states while the campaign is being fetched. Do not
change any other file. Do not edit docs/api/ or mock/. Do not add any dependency.

After editing, run npm run build in client/ and confirm it passes with 0 errors.
Say what you did not check. Do not claim a check you did not run.
```

## Member B — Nguyễn Hữu Tường (24127584)

### Messages to Claude, before the contract
(translated from Vietnamese)

1. I attached the `contract-check` README and script and the PA#3 rubric and wrote: "guide me through PA#3 and split the work between the two of us".
2. I attached the PA#2 `CLAUDE.md`, `brief.md` and `AI-LOG.md` and the ClubFlow final project brief.
3. I pasted the business specification and the product owners' answers (Q-01 to Q-07).
4. I asked Claude to restart the guide from the beginning, because I had not done anything yet, and to give me the steps of the first block.

Claude produced the rules file (`CLAUDE.md`), the contract README (`docs/api/README.md`) and a skeleton of `FRONTEND.md`; they are in the first commits of PA#3.

### Prompt 1 — Codex: write docs/api/01-auth.md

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
### Prompt 2 — Codex: write docs/api/02-campaigns.md
```
Read CLAUDE.md first and follow it. Then read docs/api/README.md (conventions, roles,
the endpoint table, the one error shape, the shared words), docs/api/01-auth.md (the
form of a contract file, the role values and the token) and docs/clubflow-business-spec.md
(sections 3.1, BR-01 to BR-04, BR-14). Use the campaign data of CLUBFLOW-DATA.md (name,
club, dates, positions) exactly; if it has no position called Communications, add
p-communications and tell me.

Write docs/api/02-campaigns.md only. Do not edit any other file.

For each endpoint of the table whose File column is 02-campaigns.md (GET
/api/campaigns/current, POST /api/campaigns, PUT /api/campaigns/:id, POST
/api/campaigns/:id/publish) write: who may call it; path and query; body fields (type,
required, limits); the success answer; every error answer with its status and
error.code; at least one example. Begin with "The campaign object": id, name, club,
description, instructions, opensAt, closesAt, status (draft, queued or published),
acceptingApplications (boolean, decided by the server, so the front end never compares
dates with the browser's clock), positions[] (id, department, title, quota, description,
requirements). Rules:
- GET /api/campaigns/current: anyone; answers the published, active campaign c-2026 for
  everyone. 404 NOT_FOUND if there is none.
- POST /api/campaigns: Executive only; creates a DRAFT (id c-2027). A draft only needs a
  name of 1 to 120 characters; every other field is optional and checked on publish.
- PUT /api/campaigns/:id: Executive only. A draft is replaced as a whole. A published
  campaign can only get new positions, a higher quota, a later closing date or an
  earlier closing date (closing early); removing a position that has applications is a
  409 CONFLICT that says why (BR-04). 404 for an unknown id.
- POST /api/campaigns/:id/publish: Executive only. Checks the required fields, that
  opensAt is before closesAt, at least one position and a quota that is a positive whole
  number (BR-01). A wrong request is 400 VALIDATION with one message per field, keyed
  like positions[1].quota. A valid one answers 200 with the campaign: status "queued" if
  c-2026 is active, so the current campaign does not change. 409 if the campaign is
  already published or queued.
Examples run in this order on one freshly started mock: current (200); current with no
token (still 200); a draft with only a name (201, id c-2027); publish it with missing
fields (400 with fields); PUT to complete it (200); publish it (200, "queued"); a
second publish (409); PUT on an unknown id (404); a create without a token (401); a
create as the Applicant (403); a PUT that removes a position with applications (409, on
c-2026). Use "Authorization: Bearer {{token:exec}}" and {{token:studentA}}. Use … for
ids and times the server decides. Do not add an endpoint. End with a "## Changes"
section. If something is unclear, stop and ask me.

When you finish, tell me which files you changed and which checks you ran. Do not claim
a check you did not run.

```
### Follow-up to Prompt 2
```
Keep the three positions of CLUBFLOW-DATA.md unchanged and give the four positions these ids:
p-content (Content Team Specialist, Media & Communications, quota 3),
p-events (Event Operations Coordinator, Logistics & Planning, quota 5),
p-design (Media & Visual Designer, Creative Arts, quota 2).
Take each one's description and requirements from index.html (the PA#2 page).
Add p-communications with exactly these values: title "Communications Officer",
department "Media & Communications", quota 2, description "Write announcements, run the
club's social channels and answer applicants' questions.", requirements "Clear writing,
reliable replies, basic social-media experience." The campaign has 4 positions and 12
openings. Do not invent any other value; if one is missing, stop and ask me.
```
### Prompt 3 — fix docs/api/02-campaigns.md and two places in docs/api/README.md.
```
Change only what is listed; touch nothing else, and do not change any example that is not listed.

In docs/api/02-campaigns.md:
1. In both examples of GET /api/campaigns/current, set "acceptingApplications" to true.
   Reason: step C5 (apply, also for a second position) and the applications examples of
   04-applications.md need c-2026 to accept applications. Leave false in the draft and queued examples.
2. Under the campaign object table add one sentence: "In the mock, c-2026 accepts applications
   from the start; the mock does not read the clock."
3. Make position `id` required when a position is sent, in both POST /api/campaigns and
   PUT /api/campaigns/:id (today it is optional in POST and required in PUT).
4. Remove the line under "## Changes" (nothing has changed yet; the section stays, empty).

In docs/api/README.md:
5. Endpoint table, row GET /api/campaigns/current, "What it does": replace with
   "The current campaign (c-2026), the same for every caller".
6. Shared words, "Campaign status": replace with `draft`, `queued` (published, but waiting
   while c-2026 is active), `published`.

When done, tell me each change in one line, and say whether any example had to change
besides items 1 and 3. If an instruction conflicts with the contract, stop and ask me.
```
### Prompt 4 — the mock server: skeleton, sign-in, auth and campaigns.
```
Read first: CLAUDE.md, FRONTEND.md (How to run, Demo accounts), docs/api/README.md,
docs/api/01-auth.md, docs/api/02-campaigns.md, tools/README (contract-check).
The contract is what you follow. Never edit docs/api/. If the contract and what you
build disagree, stop and tell me.

Create the mock, started with `node mock/server.mjs`. Node built-in modules only (http, fs,
url, crypto…); no npm package, no package.json needed for the mock.

1. Port from PORT (default 3001). One line in the console per request:
   method, path, status, milliseconds (this is the request log we use to check
   that the front end sends no repeated request).
2. MOCK_MODE = normal | slow | error | empty (default normal), read once at start.
   - slow: every data endpoint answers after 2000 ms.
   - error: every data endpoint answers 500 INTERNAL.
   - empty: lists and records are empty; GET /api/campaigns/current answers
     404 NOT_FOUND.
   - Sign-in (POST /api/auth/login) and GET /api/auth/me work in every mode and
     are never delayed, so a person can always sign in.
3. State is in memory, built at start; a restart gives the initial state again.
4. Structure for two people: mock/server.mjs holds the http server, the router, the
   mode handling, JSON reading, the error shape and the token check. Each contract file has
   its own module that registers its routes: mock/routes/auth.mjs, mock/routes/campaigns.mjs.
   My teammate will add mock/routes/applications.mjs, setup.mjs, schedule.mjs and
   assessments.mjs later, so make adding a route module a one-line import and keep
   the shared state in mock/state.mjs (one exported object per area).
5. Implement exactly what docs/api/01-auth.md and 02-campaigns.md say: all 6 endpoints,
   status codes, error shape, the order of checks of README, the demo accounts of
   FRONTEND.md (the mock may hold their passwords), tokens token-<user id>, the
   seed campaign c-2026 (published, acceptingApplications true, the four positions
   of the contract), POST creating c-2027, publish -> queued while c-2026 is active,
   and the 409 for removing a position that has applications (seed c-2026 with
   applications for p-content; the other applications will come from my teammate:
   keep the check in one function that reads state.applications, which is an empty
   array for now and will be filled by his module — then p-content cannot be
   removed only once it has some; tell me if this blocks the last example).
6. An unknown path under /api answers 404 NOT_FOUND in the error shape; invalid JSON
   answers 400 INVALID_JSON; never an HTML error page.
7. Run `node tools/contract-check.mjs` on a freshly started mock and tell me the result.
   Failures for endpoints whose contract file does not exist yet (03 to 06) are expected;
   list them separately and tell me about every other failure.

Change only mock/. When done, list the files you made and what you ran, and say
what you could not check.
```
### Follow-up to Prompt 4
```
Yes. There is no tools/README. Use tools/contract-check.mjs itself (and the contract-check section
of docs/api/README.md) as the guidance for the contract check. Continue with the request.
```
### Prompt 5 — React foundation in client/: Vite, router, sign-in, guard, shared states, home and login.
```
Read first: CLAUDE.md (all of it: stack, API rules, routing, sign-in, forms, semantic and
responsive rules), FRONTEND.md (Routes, Demo accounts), docs/api/README.md,
docs/api/01-auth.md, docs/api/02-campaigns.md. The contract is what you follow; call only
endpoints that are in it. Never edit docs/api/ or mock/. If you need something that the
contract does not have, stop and tell me.

The PA#2 pages and stylesheet are in this repo (outside client/). Copy the PA#2 stylesheet
to client/src/styles.css and keep its tokens; do not change the PA#2 files.

Build in client/ (Vite + React + react-router-dom, nothing else; plain CSS):
1. Project: package.json (scripts dev, build, preview), index.html, vite.config.js with the
   /api proxy to http://localhost:3001 in both server.proxy and preview.proxy, src/main.jsx.
   Do not wrap the app in StrictMode (it sends every request twice in development).
   Add client/.gitignore for node_modules (dist is committed later, not now).
2. src/api.js: one request function. Relative /api paths only; adds Authorization: Bearer
   <token> when signed in; reads the error shape of the contract into an ApiError with
   status, code, message, fields; sends JSON, and FormData without setting Content-Type;
   answers 204 with no body. No data, no URL of the mock, no password in client/src.
3. Sign-in state: src/auth/AuthContext.jsx and a useAuth hook. The token is the only thing in
   sessionStorage. On load, if there is a token, call GET /api/auth/me once (status
   "loading" while it runs; a 401 clears the token). user = {id, name, role} comes only from
   that answer or from the login answer. login(email, password) and logout(). Signing out
   clears the token and the user.
4. Guard: one component RequireRole (roles prop) written with <Navigate replace>, never
   a redirect inside useEffect. Signed out -> /login?next=<current path and search>.
   Wrong role -> the home of the user's own role (/executive, /applicant, /interviewer).
   While the session is being restored show the loading state. `next` is used after
   sign-in only if it starts with one "/" and not "//" and has no scheme; otherwise the
   home of the role.
5. Shared states in src/components: LoadingState, ErrorState (message + a Retry button
   that calls a function, no page reload), EmptyState (message). A hook useLoad(fetcher,
   deps) that sends one request per load, cancels with AbortController when the screen
   unmounts or deps change, exposes {status: loading|error|empty|ready, data, error, reload}.
6. Layout: <header> with the product name and a <nav> of <Link>s (Home; by role: the role's
   own screens listed in FRONTEND.md; Sign in or Sign out as a <button>), <main>, <footer>
   with one line of text only. Never <a href> to a page of the app.
7. Routes: every route of the table in FRONTEND.md, plus a not-found screen. Role routes
   are inside RequireRole. Except for / and /login, each screen is an empty page with its
   own <h1> (the screen name) and one sentence "This screen is built in a later step";
   a teammate and I will fill them. Keep each screen in its own file under src/pages/.
8. /login: form with visible labels (E-mail, Password), checks required fields before
   sending, one message per field tied with aria-describedby, the API's 400 field
   messages on the matching fields, one message for a wrong e-mail or password (401, the
   API's message), the submit button disabled while the request is out, what was typed
   stays after an error. After success go to `next` or the home of the role.
9. /: the Visitor's campaign view (C1) from GET /api/campaigns/current: name, club,
   description, instructions, opens and closes (formatted in Vietnam time, Asia/Ho_Chi_Minh,
   in a readable form), the positions grouped by department with quota, description and
   requirements, and counts of positions and openings computed from the data. Apply for a
   position is a <Link>: signed out -> /login?next=/applicant/apply/<position id>; signed in
   as Applicant -> /applicant/apply/<position id>; other roles do not see Apply. If
   acceptingApplications is false show the text "Applications are closed" instead of Apply;
   never compare a date with the browser's clock. Loading, error with Retry, and empty
   (404 NOT_FOUND: a message that there is no open campaign, counts 0) states.
10. CSS: mobile-first, the rules of the "Semantic and responsive rules" of CLAUDE.md (spacing
    scale on :root, 44 px targets, 360/768/1280, one h1, landmarks, no !important).

Run `npm run build` in client/ and tell me the result. Run `npx vite preview` with the mock
started and tell me what you opened. Say what you did not check. Do not claim a check you
did not run. Change only client/ and .gitignore if needed.
```
### Prompt 6 — fix a runtime error of the Prompt 5 code.
```
In the browser (npm run dev, http://localhost:5173/) the page is blank. Console:
"Uncaught ReferenceError: React is not defined at main.jsx:44:52".
Find the cause and fix it with the smallest change (for example the JSX transform in
vite.config.js, or a missing import). Do not add a dependency without telling me first;
if the fix needs one (for example @vitejs/plugin-react), stop and ask me. Change only
client/. Do not touch docs/api/ or mock/. Then run `npm run build` and tell me
what you ran; do not say that the page works unless you opened it (npm run dev) and
saw the campaign.
```
### Prompt 7 — fix the page layout at wide widths.
```
In the browser at 1900 px wide (npm run dev) the whole app is squeezed into a column about 280 px
wide at the left; the rest of the page is empty. The campaign data shows correctly.
My guess is that the PA#2 stylesheet lays out the direct children of <body> (a grid or flex
with a 280 px column) and the app now sits inside <div id="root">, which becomes one cell.
Find the real cause in client/src/styles.css and fix it in CSS (or with the smallest change in
the layout component). Keep the rules of CLAUDE.md: mobile-first (base styles for 360 px,
@media (min-width: 768px) and (min-width: 1280px)), the spacing scale, no !important, no
inline style for layout, no horizontal scroll.
Check at 360, 768 and 1280 px that the header, nav, main and footer use the full width and that
document.documentElement.scrollWidth > document.documentElement.clientWidth is false. Change only
client/. Tell me the cause you found and what you checked; do not claim a width you did not test.
```
### Prompt 9 — write docs/api/06-assessments.md.
```
Read first: CLAUDE.md, docs/api/README.md (conventions, roles, the endpoint table, the error shape, order of
checks), 01-auth.md (form of a file), 04-applications.md (application object and what each role sees),
05-schedule.md (entries, the interview id is the entry id, the end state: schedule confirmed with
e-01 = A01 / u-int-content, e-02 = A02 / u-int-comms, e-03 = A25 / u-int-content; the example of
GET /api/interviews/mine already in 05) and docs/clubflow-business-spec.md (assessments, results, notifications).
Write docs/api/06-assessments.md only. Do not edit any other file. If you think 04 or 05 must change, stop and
tell me what and why: my teammate owns them. Do not add an endpoint. Say in one sentence at the top which
state the examples start from (the end of 05-schedule.md).

Endpoints of the table whose File column is 06-assessments.md:
1. GET /api/interviews/mine - Interviewer only. Items have the fields of the example in 05-schedule.md plus
   `assessment` (null, or the assessment object). Ordered by start. Empty `{"items": []}` before the schedule is
   confirmed. Tell me that the example in 05 needs "assessment": null; write your own example for u-int-comms.
2. POST /api/interviews/:id/assessment - only the Interviewer assigned to that interview (:id is the schedule
   entry id). Body: `comment` (string, required, 1-2000 characters), `score` (integer 1-5, optional),
   `suggestion` ("pass" or "fail", optional). Decision Q-04: a simple comment form, score and suggestion are
   optional. Refused with 409 until the schedule is confirmed, and with 409 when this interview already has an
   assessment (one per interview). Another interviewer: 403. Unknown id: 404. 201 answers the assessment:
   interviewId, applicationId, comment, score, suggestion (null when not sent), submittedAt.
3. PUT /api/applications/:id/result - Executive only. Body: `result` ("pass" or "fail"). Only for a shortlisted
   application whose schedule is confirmed (409 otherwise); can be changed until results are published (409
   after). The applicant does not see it before publication. Answers the application object, Executive view.
4. POST /api/campaigns/:id/results/publish - Executive only, no body. 409 naming every shortlisted application
   without a recorded result; 409 when already published. Success 200: {"campaignId": "…", "published": <number>}.
   It creates one in-app notification for each published result (decision Q-05: in-app only, no e-mail).
5. GET /api/notifications - Applicant only: {"items": [{"id", "applicationId", "message", "createdAt"}]},
   newest first, only the caller's, empty before publication. The message names the position and the result.

Additions to the application object, for the Executive view only (write them in a section "Additions to the
application object"): `assessment` (the assessment object or null), `result` is the recorded value (null until
recorded), `resultPublished` (boolean). The Applicant sees `result` only after publication; the Interviewer never
sees `result`, `note`, e-mail or phone.

Examples, in this order, with {{token:int-content}}, {{token:int-comms}}, {{token:exec}}, {{token:studentA}}:
mine for int-comms (e-02); assessment on e-01 by int-content with comment, score and suggestion (201); the same
again (409); int-comms on e-01 (403); assessment without a comment (400, fields); unknown interview (404); with no
token (401); as studentA (403); notifications for studentA before publication (empty); publish before all results
are recorded (409 naming them); record results for A01 pass, A02 fail, A25 pass; one invalid result value (400);
a result recorded by studentA (403); publish (200); publish again (409); notifications for studentA (three items);
GET /api/applications/mine for studentA showing the results. End with an empty "## Changes".
When you finish, tell me which files you changed and which checks you ran. Do not claim a check you did not run.
```
### Prompt 10 — the Applicant screens (C5 and C6) and the handling of 401.
```
Read first: CLAUDE.md (all of it), FRONTEND.md (Routes), docs/api/README.md, docs/api/03-setup.md (GET /api/campaigns/:id/slots), docs/api/04-applications.md (POST /api/applications, GET /api/applications/mine) and the existing code of client/src (api.js, AuthContext, RequireRole, useLoad, the shared states, the home page). The contract is what you follow; call only endpoints that are in it. Never edit docs/api/ or mock/. If something is missing, stop and tell me. Change only client/.

1. /applicant/apply/:positionId (inside RequireRole "applicant"). One <h1> "Apply for <position title>". Load GET /api/campaigns/current and, with its id, GET /api/campaigns/:id/slots, in one loading state (loading, error with Retry, empty). If the position id is not in the campaign: a not-found message with a Link home. If there are no slots: an empty state "The interview slots are not published yet" and no form. The form fields, each with a visible <label>: Student ID (1-20 characters), E-mail, Phone (1-20 characters), Motivation statement (a textarea with a live word count, at most 300 words, words separated by whitespace), Availability (a <fieldset> with a <legend>, one checkbox per slot, the time formatted in Vietnam time, at least one chosen), CV (a file input, PDF only, at most 5 MB). Check before sending: required fields, 300 words, the CV is a PDF (type application/pdf or a .pdf name) and at most 5 MB. One message per field, next to the field, tied with aria-describedby, shown after the first try. Send multipart/form-data with the field names of the contract (campaignId, positionId, studentId, studentEmail, phone, statement, availability as a JSON array string such as ["s-1","s-2"], cv). The submit button is disabled while the request is out and cannot send twice. 
   - 201: go to /applicant?open=<new id> with a short confirmation message.
   - 409 with error.existingId (the same position again): go to /applicant?open=<existingId>; the page shows a message that the application already exists and highlights that row.
   - 409 without existingId (campaign closed): show the API's message on the form, keep everything the person entered (also the chosen file).
   - 400: show error.fields on the matching fields.
   Do not hide the form when acceptingApplications is false (the server decides).
2. /applicant (inside RequireRole "applicant"). One <h1> "My applications". GET /api/applications/mine (answer {items}). A table with <caption> and th scope: position, submitted (Vietnam time), status written in words (Submitted, Shortlisted, Rejected), interview (time and room once the API gives them, otherwise "Not scheduled yet"), result (Pass or Fail once the API gives it, otherwise "Not published yet"). Loading, error with Retry, empty ("You have not applied yet" with a Link to the home page). When the URL has ?open=<id>, highlight that row (a visible mark and a text such as "Opened application") and show the message from the apply screen. The table scrolls inside its own wrapper with an accessible name; the page never scrolls sideways.
3. 401 handling in api.js and the auth context: when any request answers 401 while a token exists, clear the token and the user, and the guard sends the person to /login?next=<the current path> with the message "Your session has expired. Please sign in again." on the login screen (keep that message in the auth context, remove it after the next sign-in). The redirect is done by the guard with <Navigate replace>, not inside a useEffect.
4. Keep every rule of CLAUDE.md: mobile-first CSS in client/src/styles.css, spacing scale, 44 px targets at 360 px, one <h1>, landmarks, no !important, no inline style for layout, Links not <a href>, one request per thing a screen loads (a debounce is not needed here).

Run `npm run build` in client/ and tell me the result. Open the screens against the mock (npm run dev) and say what you opened. Say what you did not check. Do not claim a check you did not run.
```
### Prompt 11 — Applicant notifications (C11)
```
Read first: CLAUDE.md, FRONTEND.md, the C11 step of the brief, docs/api/06-assessments.md (GET /api/notifications and the result field of GET /api/applications/mine), client/src/ (api.js, useLoad, the shared Loading/Error/Empty components, the /applicant screen).

Do: on /applicant, add a notifications section that loads GET /api/notifications with useLoad and shows it with the shared Loading, Error (with Retry) and Empty states. Show the notification fields exactly as the contract file gives them; where a notification belongs to an application, link to /applicant?open=<id> so the existing highlight works. Where an application's result is published (the `result` field in GET /api/applications/mine), show it in its row as the contract file says. One request per load for notifications; no polling.

Do not: change docs/api, mock, tools; add a dependency; add !important, inline style= or <a href> for in-app links; invent fields the contract does not show; touch the Executive or Interviewer routes.

Check: npm run build passes; run the mock in normal, slow, error and empty mode and show me what /applicant looks like in each; 360, 768 and 1280 px without horizontal scroll; the mock request log shows one /api/notifications request per page load.
```
### Prompt 12 — Interviewer screens (C10)
```
Read first: CLAUDE.md, FRONTEND.md (the Interviewer routes), the C10 step of the brief, docs/api/05-schedule.md (GET /api/interviews/mine), docs/api/06-assessments.md (POST /api/interviews/:id/assessment), docs/api/04-applications.md (GET /api/applications/:id and /cv for an assigned interview), client/src/ (api.js, useLoad, shared states, guard, the apply form as the style of a form).

Do: build the Interviewer screens on the routes that FRONTEND.md already lists:
- list of my interviews from GET /api/interviews/mine (loading, error with Retry, empty), showing whether an assessment was already submitted (the `assessment` field);
- for an assigned interview, the applicant's application (GET /api/applications/:id) and a link to the CV (GET /api/applications/:id/cv, opened or downloaded with the token the way api.js does it);
- the assessment form: comment 1–2000 characters, score 1–5 optional, suggestion pass/fail optional; a label on every field; one message per field; handle 201, 400 field messages, 409 (already has an assessment), 403 (not assigned) and 401 as the contract file says. After 201, show the submitted assessment read-only and block a second submit.

Do not: change docs/api, mock, tools; add a dependency; add !important, inline style= or <a href> for in-app links; touch the Executive routes; invent fields or messages that the contract does not show.

Check: npm run build passes; mock in normal, slow, error and empty mode; 360, 768 and 1280 px without horizontal scroll; one request per screen load in the mock log. Tell me every place where the contract or the brief was unclear and what you chose.
```
### Prompt 13 — Mock empty mode must follow the rubric
```
Read first: CLAUDE.md, docs/api/README.md (the MOCK_MODE part), mock/server.mjs, mock/state.mjs, every file in mock/routes/.

Rule for MOCK_MODE=empty: every list in an answer is [], including a list inside an object; a single object (one campaign, one application, the interview setup, the schedule) still answers with status 200, its lists empty and its counts 0. Sign-in and /api/auth/me are unchanged. Today GET /api/campaigns/current answers 404 in empty mode; that is wrong.

Do: go through every endpoint of the README table in empty mode and make each follow the rule (for example the campaign answers 200 with "positions": [], the interview setup with slots, rooms and interviewers [], the schedule with entries [] and summary counts 0, stats with 0, notifications with items []). Only mock/ changes. List every endpoint you changed and the answer it gave before and after.

Do not: edit docs/api, tools or client; change normal, slow or error mode; add a dependency.

Check: restart the mock with MOCK_MODE=empty and call each endpoint with the right token (token-<user id>); then restart in normal mode and run node tools/contract-check.mjs --base http://localhost:3001: it must still answer 77/77.
```
### Prompt 14 — W3C: aria-label on a div
```
Read first: CLAUDE.md and client/src/pages/ApplicantHome.jsx.

Problem: the W3C checker, run on the rendered HTML of /applicant, reports:
"The aria-label attribute must not be specified on any div element unless the element has a role value ..." for
<div class="table-wrap" aria-label="My applications table">.

Do: give that wrapper role="region" and tabIndex={0} (a labelled scrolling region that the keyboard can reach). Then search client/src/ for any other div or span that has aria-label (or aria-describedby on a non-form element) without a role, in the files of the Visitor, sign-in, Applicant and Interviewer screens and the shared components, and fix the same way; list what you found. Do not touch the Executive pages.

Do not: change any CSS or any other markup, docs/api, mock, or add a dependency.

Check: npm run build passes; at 360, 768 and 1280 px the page looks the same; Tab reaches the table wrapper.
```
### Prompt 15 — Tap targets of the navigation links
```
Read first: CLAUDE.md, client/src/styles.css, and the layout component that renders the navigation (the <nav class="app-nav"> with the links "Home" and "Applicant home").

Problem: at 360 px wide, the links of the navigation are 22 px tall; the rubric asks for at least 44 px for a link that stands on its own. Measured in the console with
[...document.querySelectorAll('a,button,input,select,textarea')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && r.height < 44 })
which listed the links "Home" and "Applicant home".

Do: in client/src/styles.css make the links of the navigation at least 44 px tall (for example min-height: 2.75rem with display: inline-flex and align-items: center) without changing how the navigation looks at 768 and 1280 px (the sidebar). Also look for any other link or button that stands alone and is under 44 px in the layout (header, footer, sign-out button) and fix it the same way; list what you changed.

Do not: use !important or inline style=; change docs/api, mock; change markup unless the CSS cannot do it; add a dependency.

Check: npm run build passes; at 360 px the measurement above prints []; 360, 768 and 1280 px have no horizontal scroll and the layout looks as before.
```
### Prompt 16 — W3C: ids built from department names on the home page
```
Read first: CLAUDE.md and the home (Visitor) page in client/src/ (route /).

Problem: the W3C checker, run on the rendered HTML of /, reports "Bad value `department-Media & Communications` for attribute `id` on element `h2`: An ID must not contain whitespace" (also for "Logistics & Planning" and "Creative Arts"). The ids are built from the department names that the API returns.

Do: build the ids from something without spaces or special characters: the index of the department in the list, or a slug of the name (lower case, every run of characters that are not letters or digits replaced by one hyphen). Keep the aria-labelledby (or htmlFor) that points to each id in step with the new id. Then search client/src/ for any other id, htmlFor, aria-labelledby or aria-describedby built from API data (template strings with a name, title or other text) and fix them the same way; list what you found.

Do not: change what the page shows, CSS, docs/api, mock; add a dependency.

Check: npm run build passes; rendered HTML of / in the W3C checker (window without extensions, from npx vite preview): 0 errors; the page looks the same at 360, 768 and 1280 px; in empty mode (no positions) it still shows the empty message.
```
### Prompt 17 — Real motivation statements in the mock data
```
Read first: CLAUDE.md, mock/data/applications.mjs, and the examples of docs/api/04-applications.md (the statement of A01 and A02).

Problem: many applications in mock/data/applications.mjs have statement: '…', so the Executive and the Interviewer see "…" instead of a motivation statement.

Do: replace every placeholder statement by a realistic motivation statement of 2–4 sentences in English (under 300 words) that fits the position and the applicant; for A01 and A02 use exactly the text shown in the contract examples. Change no other field.

Do not: edit docs/api, tools or client; change the shape of the data or any other file of mock/.

Check: restart the mock and run node tools/contract-check.mjs --base http://localhost:3001: still 77/77; open /executive/applications and a drawer: a real statement is shown.
```
### Prompt 18 — Don't send the request before sign-in (A)
```
Read CLAUDE.md first. Never edit docs/api/ or mock/. Edit only client/src/auth/AuthContext.jsx (and client/src/api.js only if unavoidable; say so if you need it).

Problem: after sign-in as studentA or int-content, the landing screen sends GET /api/applications/mine, GET /api/notifications and GET /api/interviews/mine WITHOUT Authorization (mock log shows 401), then sends them again after /api/auth/me. Cause: setTokenGetter runs in a useEffect, after the child's effect; and the [token] effect sets status to 'loading' right after login, which remounts the page.

Fix:
1. In login(), call setTokenGetter(() => answer.token) synchronously before setToken. Initialise the getter from sessionStorage at start-up too. logout() and the session-expired handler reset it.
2. After a successful login() do not call /api/auth/me again and do not set status to 'loading' (the login answer already has the user). Keep /auth/me for a page reload with a stored token.
3. No new dependency; the token stays in one context and sessionStorage only.

Done when: fresh mock; sign in as studentA and as int-content; the mock log shows exactly one GET /api/applications/mine (200) and one GET /api/notifications (200) or one GET /api/interviews/mine (200), and no 401 line. A page reload on /applicant still works. Sign-out clears the token. Do not commit. Reply with the files changed and the log lines you saw.
```
### Prompt 19 — Details buttons break inside words (C)
```
Task: in client/, on the Executive applications screen (/executive/applications), the buttons in the Details column break inside the word ("Clos / e", "Revi / ew") when the table is narrow (seen at about 360 px). Fix it in CSS only (client/src/styles.css), with the smallest change, keeping the rules of CLAUDE.md.

Requirements:
- A button label never breaks inside a word (white-space: nowrap on the buttons of the table).
- The table may scroll sideways inside its own wrapper (overflow-x: auto on the wrapper) instead of squeezing the columns; the page itself must not scroll sideways.
- Every button keeps a tap target of at least 44 px high.
- Do not change the markup, the API or the data. Do not touch docs/api or mock.
- Check at 360, 768 and 1280 px: the drawer opens next to the row, and no word is broken in the table or in the drawer.
- Tell me which rules you changed (selector and lines).
```
## Prompt 20 — Stats cards do not change after a decision (B)
```
Task: in client/, on the Executive applications screen (/executive/applications), when I shortlist an application in the drawer, the row changes its status but the stats cards (for example "Shortlisted" and the card of the old status) keep the old numbers until I reload the page. Find the cause and fix it with the smallest change.

Requirements:
- After a successful decision (the API answered 200), the stats cards show the new counts without a reload.
- Do it from one source of truth: the counts come from the same list or state that the rows use, or the screen reloads the data once after the decision. Do not keep a second copy of the counts that has to be updated by hand.
- No extra request for every render; at most one reload of the list after a decision.
- If the API answers an error, the row, the cards and the drawer stay as they were and the error message is shown as before.
- Do not change the API, docs/api or mock. Do not change the markup other than what the fix needs.
- Check: shortlist one application, reject another, and confirm the cards match the rows each time, without F5.
- Tell me which files and lines you changed.
```