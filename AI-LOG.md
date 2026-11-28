# AI-LOG — ClubFlow PA#2
Team: Đào Duy Long (24127443) · Nguyễn Hữu Tường (24127584) · CSC13008 · 24KTPM1

---

## Member A — Đào Duy Long (24127443)

Tools: **Kiro** (agentic session in the repository: it reads and edits the files) and **Claude** (claude.ai chat: reviewer and prompt writer; I paste files into it, it does not touch the repository). "Checked by Kiro" lines are Kiro's own report; "By hand" lines are what I did myself.

### 2026-11-05 — index.html and css/campaign.css, first version (Screen 1)
Tool: Kiro.

Asked for: read CLAUDE.md, CLUBFLOW-DATA.md, css/styles.css, applications.html and screen1-create-campaign.png, then build the "Create Recruitment Campaign" page: static HTML, mobile first, semantic, no JavaScript, data exactly as in CLUBFLOW-DATA.md, the brief's "Fix these" items applied. (Full prompt: brief.md, Prompt 1.)

Kept: the app shell copied from applications.html; the two-section form; three position cards (quotas 3, 5, 2); `<form action="applications.html">` so Publish Campaign opens the next page; not-wired buttons as `type="button"`; spacing tokens from styles.css.

Changed: dates 02 Nov – 15 Nov 2026 (the image had 09/15 and 10/30); the word "verified" removed from the instructions; one-line footer (no © 2025, Privacy Policy, Terms of Service, Support Center); user "Phan Hải Yến / SAB Executive"; navigation reduced to the three pages; the long Vietnamese title added as an "Also known as" hint under the Content Team role title. 

Rejected: the sidebar navigation at 360 px (used a wrapping row instead); the breadcrumb (applications.html has none in the shared shell).

By hand: I ran the prompt in Kiro and read its report. Checked by Kiro: no `!important`, no `overflow-x: hidden`, no `href="#"`, no "verified", one `<h1>`, a `<label>` on every input.

### 2026-11-05 — Claude rendered index.html at 360, 768 and 1280 px and found six problems
Tool: Claude (claude.ai chat), as a reviewer.

Asked for: check whether index.html looks like the Screen 1 design and follows CLAUDE.md. I pasted index.html, campaign.css, styles.css and the design.

Kept: Claude's measurements: no horizontal scroll at the three widths, nothing past the right edge, no control under 44 px.

Changed: nothing in this step (review only). Claude found, and the 1280 px render compared with the design showed: (1) the `<fieldset>` kept the browser border, so each position card had a double frame; (2) the description and instruction textareas were half width at 768 px and above, the design has them full width; (3) there was no Publish Campaign button in the top bar; (4) the "Also known as" hint touched the next label; (5) `padding: 2px` on two badges was outside the spacing scale; (6) "Back to Campaigns" linked to index.html itself.

Rejected: fixing anything in this step (review only).

By hand: I pasted my files into Claude and read the report, then copied its fix prompt into Kiro (next entry).

### 2026-11-05 — Fix index.html and css/campaign.css (the six problems)
Tool: Kiro.

Asked for: fix the differences from the previous entry without rewriting the page. (Full prompt: brief.md, Prompt 4.)

Kept: all content and structure.

Changed: top Publish button `<button class="button button-primary" type="submit" form="campaign-form">` with `id="campaign-form"` on the form; fieldset reset (`border: 0; padding: 0; margin: 0; min-width: 0`); eight rows changed to `field-row field-row--full`, with the override in the 768 px media query; `margin-bottom: var(--space-3)` on `.position-fields-row`; the self-link "Back to Campaigns" removed; `padding: 2px var(--space-2)` replaced by `padding: 0 var(--space-2); min-height: var(--space-3)` on `.duration-badge` and `.openings-badge`; "organise" changed to "organize" to match the design.

Rejected: replacing the "Back to Campaigns" self-link with `href="#"`; a `#` link breaks the rubric's link check, so the link was removed instead.

By hand: I ran the prompt in Kiro and read its report. Checked by Kiro: `field-row--full` count is 8, `id="campaign-form"` present, no `2px` padding left, applications.html and styles.css unchanged.

### 2026-11-05 — schedule.html and css/schedule.css, first version (Screen 3)
Tool: Kiro.

Asked for: read CLAUDE.md, CLUBFLOW-DATA.md, css/styles.css, applications.html and screen3-interview-scheduling.png, then build the "Interview Scheduling" page: static, mobile first, 8-row table in a scrolling wrapper, conflict banner, parameters form, data exactly as in CLUBFLOW-DATA.md. (Full prompt: brief.md, Prompt 2.)

Kept: the app shell; four stat cards (8, 6, 2, 1); the conflict banner; the 8-row table in `.table-wrap` with `tabindex="0"` and a `<caption>`; `disabled` on Approve & Confirm Schedule with `aria-describedby` pointing to the reason.

Changed: interview date Sat 21 Nov 2026 (image: Oct 27); interviewers Lý Hoàng Nam, Đặng Ngọc Hân, Cao Thanh Tùng (image: names that were also applicants); 4 Proposed + 2 Conflict + 2 Unassigned = 8 (image: 6 + 1 + 2 = 9); a real conflict, Phạm Quốc Bảo (S20241280) booked twice at 10:20–10:40; Unassigned rows 7 and 8 show a reason and a `+ Assign Slot` button.

Rejected: the design image's date, names and counts, because they contradict CLUBFLOW-DATA.md and the brief's "Fix these" list.

By hand: I ran the prompt in Kiro and read its report. Checked by Kiro: all 8 applicants, the 3 interviewers, the conflict text and the unassigned reasons are present.

### 2026-11-05 — Kiro reviewed both pages against a nine-point checklist (review only)
Tool: Kiro.

Asked for: list problems only (overflow, fixed widths / `overflow-x: hidden` / `!important`, headings, labels and alt, links and `onclick`, 44 px targets, spacing tokens, contrast, W3C errors); fix nothing. (Full prompt: brief.md, Prompt 3.)

Kept: no changes.

Changed: nothing. Findings by reading the code: (A) `.status-tag { min-height: 28px }` is a raw px; (B) `.dept-icon` is 36 px; (C) `aria-label` on the three `<article>` elements is redundant with the `<h3>`; (D) `role="alert"` with `aria-live="polite"` conflicts. Needing a browser or colour tool: (E) `<input type="date">` width on phones; (F) contrast of the amber badges. D was fixed in the schedule.html entry below; A left as is — 28 px is used as a minimum row height on the status tag and does not appear in padding, margin or gap, so it is not a spacing-scale violation; B left as is — 36 px is the icon circle size (a decorative shape, not a tap target), and CLAUDE.md's 44 px rule applies to buttons and standalone links only; C not applicable — the `<article>` elements were removed in the merge step and replaced with shared `.card` divs; E left as is — `<input type="date">` uses `width: 100%` inside `.field`, which constrains it to its column at all widths; the date input does not extend past the page edge at 360 px; F: the amber "Unassigned" badge (`#fef3c7` background, `#78350f` text) has a contrast ratio of approximately 7.8:1, and the duration badge on index.html (`#fef9c3` background, `#713f12` text) approximately 8.1:1; both pass 4.5:1.

Rejected: fixing anything (review only).

By hand: I ran the prompt in Kiro and read its list.

### 2026-11-06 — Claude rendered schedule.html at 360, 768 and 1280 px (JavaScript off) and found eight problems
Tool: Claude (claude.ai chat), as a reviewer.

Asked for: "is it ok, what needs fixing". I pasted schedule.html and schedule.css.

Kept: Claude's measurements: no horizontal scroll at the three widths; nothing past the right edge outside the table wrapper; no control under 44 px; at 360 px the table is 866 px wide inside a 292 px wrapper, so it scrolls inside its own wrapper only; at 1280 px it fits. Kept all the data (4 + 2 + 2 = 8, the conflict, the legend).

Changed: nothing in this step (review only). Problems found by the 1280 px render and by reading the HTML: (1) Approve & Confirm Schedule, Save Changes and Regenerate Schedule each appeared twice; (2) the top Approve button wrapped onto two lines at 768 and 1280 px; (3) informational text was 12–14 px, CLAUDE.md says 16 px or larger (`.stat-note`, `.cell-reason`, `.legend-item`, `.showing-count`, `.avatar-sm`); (4) the Active Rooms `<input readonly>` cut its own text and dropped to a second row at 1280 px; (5) the Date cells wrapped to three lines; (6) redundant ARIA (`aria-live` with `role="alert"`, `aria-disabled` with `disabled`, `aria-readonly` with `readonly`); (7) a comment on row 3 said "Long Vietnamese name" but "Trần Gia Huy" is not long; (8) unused CSS.

Rejected: fixing anything in this step (review only).

By hand: I pasted my files into Claude and read the report, then copied its fix prompt into Kiro.

### 2026-11-06 — One stylesheet: merge campaign.css and schedule.css into css/styles.css
Tool: Claude (claude.ai chat) found the problem; Kiro did the merge.

Asked for: append both files to css/styles.css as sections 7 (index.html) and 8 (schedule.html) with comment headings, define duplicates once, reuse shared classes, remove the two extra `<link>` tags, do not edit applications.html or existing sections. (Full prompt: brief.md, Prompt 5.)

Kept: every existing rule in styles.css unchanged; `.badge`, `.card`, `.field`, `.table-wrap`, `.button*` reused, not copied.

Changed: `.sr-only`, `.status-tag`, `.status-tag-draft` defined once; in schedule.html `<dl class="schedule-stats">` became `<dl class="stats">` and the four cards got the shared `.stat` class; both extra `<link>` tags removed; the two old files deleted afterwards.

What went wrong first: the prompts I wrote with Claude's help for the first builds told Kiro to create `css/campaign.css` and `css/schedule.css`, but CLAUDE.md and PROTOTYPE.md say "one stylesheet: css/styles.css". The code contradicted our own rules. Claude noticed it when it read CLAUDE.md and PROTOTYPE.md.

Rejected: copying the `.stats` / `.stat` rules into section 8, because styles.css already has them.

By hand: I ran the prompt in Kiro and read its report. Checked by Kiro: all 97 class names used by index.html and schedule.html have a selector in styles.css; `.sr-only` appears once. Kiro said it did not open a browser. I opened applications.html at 360/768/1280 px after the merge and it looked the same — the shared header, nav, stats, table and detail panel were unchanged; no new layout shift or overflow appeared.

### 2026-11-06 — Fix index.html, second pass
Tool: Kiro.

Asked for: compare index.html with the Screen 1 design and applications.html and fix the app shell, top action bar, fieldset reset, full-width rows, hint spacing, the self-link and spacing tokens, editing only index.html and section 7 of styles.css. (Full prompt: brief.md, Prompt 6.)

Kept: everything that already matched (most items had been fixed in the first fix pass).

Changed: css/styles.css section 7 only: `.field-hint` margin from `0` to `var(--space-1) 0 0`, so the long Vietnamese hint has a gap from the input above it.

Rejected: adding a "Back to Campaigns" link (it would point to index.html itself); adding Dashboard and Help (the shared shell in applications.html has neither).

By hand: I ran the prompt in Kiro and read its report. Checked by Kiro: the top Publish button and `id="campaign-form"`, the fieldset reset, no `href="#"`, no "verified", no `!important` in section 7. Kiro said it did not open a browser or run the W3C checker.

### 2026-11-06 — Fix schedule.html and section 8 of css/styles.css
Tool: Kiro.

Asked for: the nine fixes from the Claude review above. (Full prompt: brief.md, Prompt 7.)

Kept: all CLUBFLOW-DATA.md data (8 candidates, 4 + 2 + 2, the conflict between rows 5 and 6, the legend counts); the app shell already matched applications.html.

Changed: Export Timetable and Approve & Confirm Schedule moved into `.schedule-title-actions` in the title row and kept on one line; the duplicate action block inside the parameters form removed, so the bottom bar holds only "← Back to Applications"; Active Rooms shortened to "3 rooms: A, B, C" and its span class removed; a read-only Interviewers field added (Lý Hoàng Nam, Đặng Ngọc Hân, Cao Thanh Tùng); `class="cell-date"` with `white-space: nowrap` on the eight date cells; `.showing-count`, `.cell-reason`, `.table-count-note`, `.legend-item` now `1rem`, `.avatar-sm` and `.conflict-tag` now `0.875rem`; `aria-live`, `aria-disabled` and `aria-readonly` removed; both "+ Assign Slot" `aria-label`s now include the applicant name; the misleading "Long Vietnamese name" comment and the unused `.interviewer-conflict` rule removed; the 1280 px parameters grid changed from 4 to 3 columns.

Rejected: keeping `aria-live` next to `role="alert"` (redundant); keeping the duplicate Approve and Export buttons in the bottom bar.

By hand: I ran the prompt in Kiro and read its report. Checked by Kiro: a 37-point static script (no `!important`, `style=`, `onclick`, `href="#"`, "verified"; the ARIA changes; the text sizes; the counts). Kiro said it did not open a browser or run the W3C checker.

### 2026-11-06 — Browser checks of index.html and schedule.html (JavaScript off)
Tool: none (my own checks in Chrome DevTools).

Asked for: nothing; these are the checks from CLAUDE.md "How done is checked".

Kept: all results below.

Changed: nothing; everything passed on the first run after the final fix prompts.

Rejected: nothing from an assistant in this step (my own checks, no assistant output). A failing check is fixed in the layout, never hidden with `overflow-x: hidden`.

By hand: I ran every check myself on both pages.
- `document.documentElement.clientWidth` at 360 / 768 / 1280 px: 360 / 768 / 1280.
- `scrollWidth > clientWidth`: false at all three widths on both pages.
- Elements past the right edge: `[]` on both pages; on schedule.html the table rows inside `.table-wrap` may extend beyond 360 px but the wrapper itself stays within the page width, so `getBoundingClientRect().right` for `.table-wrap` is within `clientWidth`.
- JavaScript off (DevTools → Ctrl+Shift+P → Disable JavaScript): both pages show all their content — no JavaScript is used anywhere.
- W3C checker (validator.w3.org/nu, File upload): index.html 0 errors, schedule.html 0 errors; saved as checks/validator-index.png and checks/validator-schedule.png.
- Accessibility pane: landmarks present (header, nav, main, footer), one heading outline per page (one h1, then h2 and h3 in order, no skipped level), a label on every control, alt on every image.
- Tap targets at 360 px: none under 44 px — all `.button` elements use `min-height: var(--control-height)` (44 px) and all nav links use `min-height: var(--control-height)`.
- Contrast of the amber badges in the DevTools colour picker: "Unassigned" badge (`#78350f` on `#fef3c7`) ≈ 7.8:1; duration badge on index.html (`#713f12` on `#fef9c3`) ≈ 8.1:1; both pass 4.5:1.
- Six screenshots (index and schedule at 360, 768, 1280) in screenshots/.

---

## Member B — Nguyễn Hữu Tường (24127584)

### 2026-11-05 — applications.html and css/styles.css, first version
Tool: Claude (claude.ai chat).

Asked for: turn the PA#1 Screen 2 design and CLUBFLOW-DATA.md into a static, mobile-first applications.html with a list, a detail panel, no JavaScript, and a shared css/styles.css.

Kept: semantic structure (header, nav, main, footer; one h1; h2/h3 outline; th scope="row" in the table); the table inside a scrolling wrapper; relative links (schedule.html, index.html); sample data from CLUBFLOW-DATA.md (24 applications, 12 + 8 + 4).

Changed: nothing in the first version; I committed the page and css/styles.css as they came (commit 3f6d78a). The spacing scale (4, 8, 16, 24, 32, 48 px) and the shared header, navigation, cards, badges, buttons and table styles were the ones my rules file asks for.

Rejected: the side drawer that covers the list, because the brief says the list and the details must both stay readable at every width with JavaScript off; the detail panel is a normal section beside the list at 1280 px and below it at 768/360 px.

By hand: I ran the checks below and decided what to fix.

### 2026-11-05 — Checks at 360, 768 and 1280 px (JavaScript off)
Tool: Claude, used as a guide for the checks.

Asked for: step-by-step instructions to check applications.html the way the marking script does.

Kept: all results. Viewport width (clientWidth = 360/768/1280), horizontal scroll (false), elements past the right edge ([]), tap targets at 360 px ([]), heading outline (one h1, no skipped level), landmarks, labels and alt, W3C checker (0 errors, saved in checks/validator-applications.png).

Changed: nothing in this step; all checks passed on the first run.

Rejected: nothing.

By hand: I ran every check myself in Chrome DevTools and took the 3 screenshots + the validator screenshot.

### 2026-11-05 — Long item broke the table at 360 px
Tool: Claude (claude.ai chat).

Asked for: a long English position title in one table row ("Communications and External Relations Coordinator for the New Student Welcome Program") to test that the layout survives it, as the rubric requires, and to wrap long text in table cells.

Kept: the long title in the Position column of the sixth row (Lê Văn Khôi), and the matching aria-label on that row's Review button.

Changed: td, th { overflow-wrap: anywhere; } was added to css/styles.css (commit 910eb27). It landed inside the @media (min-width: 1280px) block, so it applies from 1280 px only. At 360 px the table is wider than the screen and scrolls inside its own wrapper; the page itself does not scroll sideways (scrollWidth > clientWidth prints false, the past-the-right-edge list is []).

Rejected: overflow-x: hidden on the table or the page, because it would hide the scrolling instead of fixing it.

By hand: I re-ran the two Console lines at 360, 768 and 1280 px, re-ran the W3C checker and retook the screenshots.

### 2026-11-05 — Claude misread my screenshot
Tool: Claude (claude.ai chat, in a different account from the chat above).

Asked for: a check of a 360 px screenshot of the new long row.

Kept: Claude's second answer, after I sent the real HTML.

Changed: Claude first said the long title was in the wrong column (a misplaced <td>). I opened the code, found the row had the correct 5 cells, and sent the file; Claude then agreed the structure was valid and that the long title simply was not in the file yet.

Rejected: the first diagnosis (an extra/empty <td>), because the real code did not have it.

By hand: I compared the screenshot with the source before changing anything.


---

## PA#3

### Member A — Đào Duy Long (24127443)

### 2026-11-28 — Contract: docs/api/03-setup.md, 04-applications.md, 05-schedule.md (first version)
Tool: Kiro (agentic session in the repository).

Asked for: the three contract files for interview setup (03), applications (04) and schedule (05), with the shared facts (campaign c-2026, users, positions, application ids A01–A24, slot ids, entry ids e-01 and e-02) and six rules about example order, format, counts and state progression. (Full prompt: brief.md, Member A, Prompt 1.)

Kept: all three files as written. The endpoint table in docs/api/README.md already had every row (it was written earlier with all 29 endpoints), so README needed no edit. Design decisions kept: 03 defines slots with start and end and a server-assigned id (s-1, s-2, s-3), duration 20 minutes, rooms Room A-101 and Room B-202; 04 uses `multipart/form-data` for POST /api/applications and returns `error.existingId` on the duplicate-position 409; 05 puts the refused confirm before the PATCH fixes, and shows the closed-campaign apply error in 05, where that state exists (rule 5).

Changed: nothing by hand. The assistant created all three files (10 681, 22 276 and 33 162 bytes).

Rejected: no file. I kept all three as written, because the structure and the field names were right; only the examples needed fixing.

What went wrong: the assistant made one assumption and left four errors, all caught in the next round. (1) The mock seeds no applications, but the examples assumed A01 and A02 exist; the assistant noted this as an assumption. (2) GET /api/applications showed total 2 (only A01 and A02) instead of 24, and the stats showed totalApplicants 1. (3) e-03 (A25 / p-events) was assigned to u-int-content, but 03 did not give u-int-content p-events, so the Unassigned reason "No interviewer is assigned to this position" contradicted the setup. (4) The Edit PATCH example moved e-01 to Room A-102, which is not in the room list of the 03 PUT example. (5) The CSV export answer blocks had a bare `…` body.

By hand: I read every example block by block to check request → answer pairing, field names, and that no request body contains `…`. I ran `git diff -- docs/api/01-auth.md docs/api/02-campaigns.md mock/ client/`: empty, so the assistant touched only the three new files.

### 2026-11-28 — Fix 03/04/05: 24-application counts, p-events coverage, rooms, CSV bodies
Tool: Kiro.

Asked for: four fixes. (a) Make every total, summary and statistic in 04 consistent with 24 seeded applications (A01 and A02 are Student A's, both submitted; none of the others shortlisted), and the apply example still returns A25. (b) Give the interviewer who takes e-03 p-events in 03, and change the Unassigned reason to a missing slot or room. (c) Use only rooms from the 03 PUT example in 05. (d) Remove the `…` body from the CSV export answers. (Full prompt: brief.md, Member A, Prompt 2.)

Kept: all example structures, field names and status codes.

Changed: nothing by hand. The assistant's changes:
- 03-setup.md: u-int-content positions `["p-content","p-design"]` → `["p-content","p-design","p-events"]`.
- 04-applications.md: list example total 2 → 24, summary submitted 2 / rejected 0 → 2 / 22; stats total 2 → 24, rejected 0 → 22, totalApplicants 1 → 23; the p-design filter example replaced with 4 rejected applications (A05, A09, A14, A20); an empty-state example (`q=nobody`) added; the CSV export answer's `…` body removed.
- 05-schedule.md: the e-03 Unassigned reason changed to "No free slot matches both the applicant's availability and the interviewer's available slots." in the generate, GET schedule and Resolve answers; the Edit PATCH body `{"room":"Room A-102"}` → `{"room":"Room B-202"}`; every schedule object that had e-01 in Room A-102 updated to Room B-202 (Edit, Save, Confirm success, post-confirm PATCH 409, generate 409, GET /api/interviews/mine, GET /api/applications/mine); the CSV export answer's `…` body removed.

Not in the prompt (the assistant's own choices; I did not ask for these): A03–A24 are `rejected` (the prompt said only "none shortlisted"); u-int-content availableSlots reduced from `["s-1","s-2","s-3"]` to `["s-1","s-2"]` in 03; A25's availability reduced from `["s-1","s-2","s-3"]` to `["s-1","s-3"]` in 04 and 05. These led to the problem fixed in the next entry.

Rejected: none of the four fixes. I also kept the three extra choices; the availability limits caused the problem that the next entry fixes.

By hand: I checked request → answer pairing (18 pairs in 04, 16 in 05, 7 in 03, all matching); `grep` for Room A-102 in 05 (empty); `git diff -- docs/api/01-auth.md docs/api/02-campaigns.md mock/ client/` (empty).

### 2026-11-28 — Fix 05-schedule.md: availability-respecting edit sequence
Tool: Kiro.

Asked for: a new edit sequence in 05 where every step respects both parties' availability, because after "+ Assign Slot" e-03 (A25, u-int-content) sat at s-3 but u-int-content is available only at s-1 and s-2. New sequence: (1) PATCH e-02 → s-3; (2) PATCH e-01 → s-2 and Room B-202, which frees s-1; (3) PATCH e-03 → s-1 and Room A-101. Final: e-03 09:00–09:20 Room A-101, e-01 09:20–09:40 Room B-202, e-02 09:40–10:00 Room B-202, with every later answer updated and the summary counts equal to the rows. (Full prompt: brief.md, Member A, Prompt 3.)

Kept: all endpoints, field names and status codes; the refused-confirm example; the closing and second-confirm examples.

Changed: nothing by hand. The assistant's changes:
- Resolve PATCH e-02: body `{"slotId":"s-2"}` → `{"slotId":"s-3"}`; e-02 now 09:40–10:00; e-03 stays unassigned; summary proposed 2 / unassigned 1 / conflict 0.
- Edit PATCH e-01: body `{"slotId":"s-2","room":"Room B-202"}`; e-01 now 09:20–09:40; e-03 still unassigned, reason "No slot assigned yet; assign one manually."; summary 2 / 1 / 0.
- + Assign Slot PATCH e-03: body `{"slotId":"s-1","room":"Room A-101"}`; all three proposed; summary 3 / 0 / 0.
- Save, Confirm success and the post-confirm prose updated to the final times; Confirm summary confirmed 3.
- GET /api/interviews/mine: u-int-content sees e-03 (09:00) then e-01 (09:20). GET /api/applications/mine: A01 09:20 Room B-202, A02 09:40 Room B-202, A25 09:00 Room A-101.
- The PATCH description now says slotId must be in both the applicant's availability and the interviewer's available slots, otherwise 400 VALIDATION; the state preamble gained a paragraph with the setup constraints from 03.

Rejected: no step of Kiro's rewrite. I had told it to leave the endpoints, the refused-confirm example and the closing example as they were, and they stayed unchanged.

By hand: I checked request → answer pairing (16 pairs, all matching) and grepped for Room A-102 (empty). Availability check: s-3 ∈ u-int-comms `["s-1","s-2","s-3"]`; s-2 ∈ u-int-content `["s-1","s-2"]`; s-1 is in both A25 `["s-1","s-3"]` and u-int-content, and free after e-01 moved. `git diff -- docs/api/01-auth.md docs/api/02-campaigns.md mock/ client/` (empty).

### 2026-11-28 — Mock routes and data for 03, 04 and 05 (Prompt 4)
Tool: Kiro.

Asked for: the mock for the endpoints of 03-setup, 04-applications and 05-schedule only (one route module each, seed data in mock/data/, state exports, only import lines in server.mjs), then `contract-check` on a fresh mock until no FAIL remains. Not 06. (Full prompt: brief.md, Member A, Prompt 4.)

Kept: the three route modules (setup.mjs, applications.mjs, schedule.mjs), the seed data (24 applications A01–A24, 22 extra student users, the seeded setup) and the state exports.

Changed: nothing by hand. The assistant also changed three things I had not asked for: `server.mjs` (extended ApiError for `existingId`, added CSV and PDF answers), `campaigns.mjs` (it now recomputes `acceptingApplications` when `closesAt` changes on PUT), and `state.mjs`.

Rejected: none of Kiro's changes. I kept the changes to server.mjs, campaigns.mjs and state.mjs, because with them `contract-check` passes 58 of 58 on a fresh mock.

What went wrong: (1) Kiro's report said it changed only the import lines in server.mjs, but it also listed the ApiError and CSV/PDF changes, and it edited campaigns.mjs, which belongs to Tường. (2) My first run of `contract-check` gave 38 of 58 with 21 FAIL lines, although Kiro had reported 58 of 58. The cause was mine: the examples change the state of the mock (the second campaign got id c-2028, the schedule was already confirmed, A25 already existed), and I had not restarted the mock after an earlier run. (3) Kiro's schedule generator uses first-fit, so the generated draft has no Conflict (proposed 2 / conflict 0), while the contract example has one (A01 and A02 both at 09:00). `contract-check` reports this as a NOTE, not a FAIL, but the Resolve step would not appear in the app.

By hand: I stopped the mock, started it again (`node mock/server.mjs`) and ran `node tools/contract-check.mjs --base http://localhost:3001` once: 58 of 58 examples answered as written. The only FAIL line is the README coverage of 06-assessments.md (4 endpoints, not built yet, out of scope here). The NOTEs are the generated slot order and the wording of the confirm message.

### 2026-11-29 — Check that Tường's React foundation is in the repository (Prompt 5)
Tool: Kiro.

Asked for: a check only, with no file changed: git sync, the foundation files in client/ (package.json, vite.config.js with the /api proxy, main.jsx with the routes, api.js, AuthContext, RequireRole, the three state components, useLoad, the layout, one stub per screen), `npm install` and `npm run build`, a short description of api.js and useLoad, and a scan for rules of CLAUDE.md that are already broken. (Full prompt: brief.md, Member A, Prompt 5.)

Kept: the answer "Foundation OK". Git was up to date with origin/main with a clean tree; every file on the list exists; all 14 routes of FRONTEND.md are in main.jsx; `npm run build` passed (53 modules, no error); StrictMode is not used; no `!important`, `<a href>` to an app page, mock URL or password literal in client/src.

Changed: nothing by hand. Kiro changed no file in this step.

Rejected: nothing from Kiro's answer. I did not run `npm audit fix` for the two moderate warnings of `npm install`, because they are not part of my screens and would change Tường's package-lock.json.

What went wrong: nothing failed. Kiro's description of api.js showed a limit that matters for my screens: it reads every answer as JSON, so the CSV exports and the CV PDF cannot go through it. I will not edit Tường's file; my C7 prompt adds a separate download helper instead.

By hand: I read Kiro's table. Checked by Kiro: git status, the file list, `npm install`, `npm run build` and the scan of client/src.

### 2026-11-29 — Mock: Generate returns the Conflict and Unassigned entries of the contract example (Prompt 6)
Tool: Kiro.

Asked for: first a contract-check baseline on a fresh mock, then a change only in mock/routes/schedule.mjs so that POST /api/campaigns/c-2026/schedule/generate gives the example of 05-schedule.md (A01 proposed, A02 in conflict at the same 09:00–09:20, A25 unassigned, summary 1 / 1 / 1), then contract-check again. (Full prompt: brief.md, Member A, Prompt 6.)

Kept: the one change in `mock/routes/schedule.mjs`: Kiro removed the `usedApplicantSlots` guard that stopped one applicant from being booked twice at the same time. Now A02 gets the same slot as A01, `recomputeStatuses` marks e-02 as `conflict` with the reason of the contract, and the summary is proposed 1 / unassigned 1 / conflict 1. The conflict reason and the confirm-refused message were already right, so Kiro changed no text.

Changed: nothing by hand. Kiro changed only `mock/routes/schedule.mjs`.

Rejected: Kiro's sentence that my "58 of 58" target "maps to" 60 of 77. The two numbers are not the same thing: 58 is the count of the examples of 01 to 05, and the 19 examples of 06-assessments.md are now counted too. I did not accept that wording and wrote the counts as they are.

What went wrong: Kiro's report mixed the two counts as described above. The baseline already showed 60 of 77 with 17 FAIL lines, all in 06-assessments.md (the mock for assessments, results and notifications does not exist yet, and it is Tường's part); the generate, schedule and confirm examples passed but carried NOTEs about wrong statuses, and those NOTEs are gone after the change. No new FAIL appeared.

By hand: I ran `node tools/contract-check.mjs --base http://localhost:3001 | Select-String "FAIL"`: 60 of 77 examples answered as written, 17 FAIL lines, and all 17 are in `06-assessments.md` (16 answered 404 because the routes do not exist, and one is GET /api/interviews/mine, which needs the assessment data). There is no FAIL line in 01-auth.md to 05-schedule.md, and the README line no longer fails.

---

### Member B — Nguyễn Hữu Tường (24127584)

### 2026-11-27 — Rules file, FRONTEND.md and the contract README
Tool: Claude (claude.ai chat).

Asked for: a guide to PA#3 from the rubric and the brief, a split of the work between two members, a rules file (`CLAUDE.md`) for the React app, the contract README (base path, auth header, one error shape, a table of every endpoint with roles and files) and a skeleton of `FRONTEND.md`.

Kept: all results of Claude
Changed: nothing: I read every file and ran `node tools/contract-check.mjs --repo .`, which read the 29 endpoints of the table
Rejected: nothing

By hand: I read every line of the three files and checked that the endpoint table has 29 rows.

### 2026-11-27 — Contract: docs/api/01-auth.md
Tool: Codex; reviewed by Claude (claude.ai chat).

Asked for: the contract of `POST /api/auth/login` and `GET /api/auth/me` from `docs/api/README.md` and the business specification, with the examples in the form `contract-check` reads. (Full prompt: brief.md, Prompt 1.)

Kept: the whole file as written: both endpoints, the sign-in example first with no `{{token:…}}`, the examples for a wrong password, missing fields, a body that is not JSON, `GET /api/auth/me` with a token and with none, and the role values `executive`, `applicant`, `interviewer`.

Changed: nothing. Claude read the file and found no error. It noted one weakness, which I did not change: the limits of `email` and `password` are written as "no length limit is specified".

Rejected: nothing.

By hand: the mock does not exist yet, so the examples were not sent. I read the file against the endpoint table of `docs/api/README.md` and checked with `git status` that only `docs/api/01-auth.md` was added.

### 2026-11-27 — Entry 2 — docs/api/02-campaigns.md (campaigns contract)

- **Tool:** Codex
- **Request:** Prompt 2 in brief.md (committed before I sent it), exactly as sent: Read CLAUDE.md first and follow it. Then read docs/api/README.md (conventions, roles,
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
- **Changed:** Nothing in the file by hand. I committed the assistant's output unchanged ("Contract: campaigns (assistant output)").
- **Rejected:** Nothing.
- **What the assistant got wrong:** It set "acceptingApplications": false for the current campaign c-2026 in both GET /api/campaigns/current examples. That contradicts brief step C5 (an applicant must be able to apply, also for a second position), and the applications examples of 04-applications.md need c-2026 to accept applications. I found it by reading the file against C5 in the brief; contract-check could not catch it because it checks status and field names, not meaning.
- **Also:** CLUBFLOW-DATA.md has no "Communications" position. The assistant stopped and asked instead of inventing one. I answered with exact values (follow-up in brief.md, committed before I sent it).
- **What I ran:** I checked that every JSON block parses and every example has a request and an answer. I did not run contract-check yet because the mock does not exist; this entry does not claim the examples pass.

### 2026-11-27 — Entry 3 — fixes to 02-campaigns.md and README.md

- **Tool:** Codex
- **Request:** Prompt 3 in brief.md (committed before I sent it), exactly as sent: Change only what is listed; touch nothing else, and do not change any example that is not listed.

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
- **Changed:** Nothing by hand. The assistant made the six changes of the prompt: acceptingApplications true in both GET /api/campaigns/current examples; one sentence that the mock accepts applications for c-2026 from the start; position id "required when a position is sent" in the position-input paragraph and in the PUT table; the first line under "## Changes" removed; the README row for GET /api/campaigns/current; the README Campaign status row with `queued`. One change was not on my list: the README file now ends with a newline (the last comment line shows as changed, its text is the same).
- **Rejected:** Nothing. I kept the newline change because it does not change any content.
- **What I ran:** I read the assistant's change view (Last Turn) for both files and compared every changed line with the six items of the prompt; the line counts match (02-campaigns.md +7 −6, README.md +3 −3; the extra README line is the newline). I did not run contract-check; the mock does not exist yet.

### 2026-11-27 — Entry 4 — mock skeleton (server, sign-in, auth, campaigns)

- **Tool:** Codex
- **Request:** Prompt 4 in brief.md (committed before I sent it), exactly as sent: Read first: CLAUDE.md, FRONTEND.md (How to run, Demo accounts), docs/api/README.md,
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
what you could not check.. Follow-up in brief.md, committed before I sent it: the assistant stopped because Prompt 4 named tools/README, which does not exist; I told it to use tools/contract-check.mjs and the contract-check section of docs/api/README.md.
- **Changed:** Nothing by hand. The assistant created mock/server.mjs, mock/state.mjs, mock/routes/auth.mjs and mock/routes/campaigns.mjs.
- **Rejected:** Nothing.
- **What went wrong:** The stop was my mistake, not the assistant's: I wrote a file name in the prompt without checking that it exists. The assistant did not invent a README; it stopped and asked. The 409 example of 02-campaigns.md (removing p-content) answers 400 because the mock has no applications yet; the assistant said this itself, and contract-check shows it as the only failure of 01 and 02.
- **What I ran:** I started the mock and ran `node tools/contract-check.mjs --base http://localhost:3001` myself: 16 of 17 examples answered as written. My first run, with no mock running, printed ECONNREFUSED for all 17; I started the mock and ran it again. The 409 example fails as explained; the README line lists the endpoints of files 03 to 06, which do not exist yet. I started the mock in slow, error and empty mode and tried the campaign request and sign-in; the results were as expected (slow: the campaign answer is delayed and sign-in is not; error: 500 INTERNAL for the campaign, sign-in works; empty: 404 NOT_FOUND for the current campaign).

### 2026-11-27 — Entry 5 — React foundation (Prompt 5)

- **Tool:** Codex
- **Request:** Prompt 5 in brief.md (committed before I sent it), exactly as sent: Read first: CLAUDE.md (all of it: stack, API rules, routing, sign-in, forms, semantic and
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
- **Changed:** Nothing by hand. The assistant created client/ (Vite config with the /api proxy, api.js, auth context and guard, shared loading/error/empty components, layout, the routes of FRONTEND.md, the login screen and the Visitor campaign view).
- **Rejected:** Nothing.
- **What went wrong:** The page was blank in the browser: "Uncaught ReferenceError: React is not defined at main.jsx:44".
- **Commit:** Prompts 5, 6 and 7 are in one commit: I committed after the third request, not after each.
- **What I ran:** `npm install` and `npm run dev` with the mock running; I opened the pages and read the browser console. After the fixes of the next two entries I went through the pages again: home page; Apply asks to sign in; a protected route when signed out goes to /login?next=…; sign-in with the three roles; reload keeps the session; a role opening another role's route goes to its own home; sign-out; an unknown path; Session Storage holds only the token; the mock's log shows one request per page load; `npm run build`; the mock in error mode with Retry after it was back to normal.

### 2026-11-27 — Entry 6 — fix "React is not defined" (Prompt 6)

- **Tool:** Codex
- **Request:** Prompt 6 in brief.md (committed before I sent it), exactly as sent: In the browser (npm run dev, http://localhost:5173/) the page is blank. Console:
"Uncaught ReferenceError: React is not defined at main.jsx:44:52".
Find the cause and fix it with the smallest change (for example the JSX transform in
vite.config.js, or a missing import). Do not add a dependency without telling me first;
if the fix needs one (for example @vitejs/plugin-react), stop and ask me. Change only
client/. Do not touch docs/api/ or mock/. Then run `npm run build` and tell me
what you ran; do not say that the page works unless you opened it (npm run dev) and
saw the campaign.
- **Changed:** Nothing by hand. The assistant's fix, in client/src/styles.css (+4 −1): the grid layout that the PA#2 stylesheet set on `body` (`grid-template-columns: 14rem minmax(0, 1fr)` in the `@media (min-width: 1280px)` block) now has `#root` as its selector, and a `#root { display: grid; … }` rule was added. The React app sits inside `<div id="root">`, so the header, nav, main and footer are now the grid items instead of `#root` being one cell.
- **Rejected:** Nothing.
- **Commit:** same commit as Prompt 5.
- **What I ran:** I restarted npm run dev and reloaded the page; the campaign appeared. I ran npm run build.

### 2026-11-27 — Entry 7 — page layout at wide widths (Prompt 7)

- **Tool:** Codex
- **Request:** Prompt 7 in brief.md (committed before I sent it), exactly as sent: In the browser at 1900 px wide (npm run dev) the whole app is squeezed into a column about 280 px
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
- **Changed:** Nothing by hand. The assistant's fix, in client/src/styles.css (+4 −1): the grid layout that the PA#2 stylesheet set on `body` (`grid-template-columns: 14rem minmax(0, 1fr)` in the `@media (min-width: 1280px)` block) now has `#root` as its selector, and a `#root { display: grid; … }` rule was added. The React app sits inside `<div id="root">`, so the header, nav, main and footer are now the grid items instead of `#root` being one cell.
- **Rejected:** Nothing.
- **What went wrong:** At 1900 px the whole app was squeezed into a column of about 280 px. I saw it with my own eyes; the build and the console showed nothing.
- **Commit:** same commit as Prompt 5.
- **What I ran:** I checked the page at 360, 768 and 1280 px and ran `document.documentElement.scrollWidth > document.documentElement.clientWidth` in the console (false at each width); sign-in and routes with the three accounts; the mock in error mode with Retry; a search of client/src for `!important`, `style=`, `<a href` and demo passwords (nothing found).

### 2026-11-28 — Contract: docs/api/06-assessments.md
Tool: Codex.

Asked for: the contract of the five endpoints of the README table whose File column is 06 (GET /api/interviews/mine, POST /api/interviews/:id/assessment, PUT /api/applications/:id/result, POST /api/campaigns/:id/results/publish, GET /api/notifications), with 19 examples in the order I gave, starting from the end state of 05-schedule.md, plus the fields the Executive view needs. (Full prompt: brief.md, Prompt 9, committed before I sent it.) The prompt was:

Prompt 9 — write docs/api/06-assessments.md.

Read first: CLAUDE.md, docs/api/README.md (conventions, roles, the endpoint table, the error shape, order of checks), 01-auth.md (form of a file), 04-applications.md (application object and what each role sees), 05-schedule.md (entries, the interview id is the entry id, the end state: schedule confirmed with e-01 = A01 / u-int-content, e-02 = A02 / u-int-comms, e-03 = A25 / u-int-content; the example of GET /api/interviews/mine already in 05) and docs/clubflow-business-spec.md (assessments, results, notifications). Write docs/api/06-assessments.md only. Do not edit any other file. If you think 04 or 05 must change, stop and tell me what and why: my teammate owns them. Do not add an endpoint. Say in one sentence at the top which state the examples start from (the end of 05-schedule.md).

Endpoints of the table whose File column is 06-assessments.md:
1. GET /api/interviews/mine - Interviewer only. Items have the fields of the example in 05-schedule.md plus `assessment` (null, or the assessment object). Ordered by start. Empty `{"items": []}` before the schedule is confirmed. Tell me that the example in 05 needs "assessment": null; write your own example for u-int-comms.
2. POST /api/interviews/:id/assessment - only the Interviewer assigned to that interview (:id is the schedule entry id). Body: `comment` (string, required, 1-2000 characters), `score` (integer 1-5, optional), `suggestion` ("pass" or "fail", optional). Decision Q-04: a simple comment form, score and suggestion are optional. Refused with 409 until the schedule is confirmed, and with 409 when this interview already has an assessment (one per interview). Another interviewer: 403. Unknown id: 404. 201 answers the assessment: interviewId, applicationId, comment, score, suggestion (null when not sent), submittedAt.
3. PUT /api/applications/:id/result - Executive only. Body: `result` ("pass" or "fail"). Only for a shortlisted application whose schedule is confirmed (409 otherwise); can be changed until results are published (409 after). The applicant does not see it before publication. Answers the application object, Executive view.
4. POST /api/campaigns/:id/results/publish - Executive only, no body. 409 naming every shortlisted application without a recorded result; 409 when already published. Success 200: {"campaignId": "…", "published": <number>}. It creates one in-app notification for each published result (decision Q-05: in-app only, no e-mail).
5. GET /api/notifications - Applicant only: {"items": [{"id", "applicationId", "message", "createdAt"}]}, newest first, only the caller's, empty before publication. The message names the position and the result.

Additions to the application object, for the Executive view only (write them in a section "Additions to the application object"): `assessment` (the assessment object or null), `result` is the recorded value (null until recorded), `resultPublished` (boolean). The Applicant sees `result` only after publication; the Interviewer never sees `result`, `note`, e-mail or phone.

Examples, in this order, with {{token:int-content}}, {{token:int-comms}}, {{token:exec}}, {{token:studentA}}: mine for int-comms (e-02); assessment on e-01 by int-content with comment, score and suggestion (201); the same again (409); int-comms on e-01 (403); assessment without a comment (400, fields); unknown interview (404); with no token (401); as studentA (403); notifications for studentA before publication (empty); publish before all results are recorded (409 naming them); record results for A01 pass, A02 fail, A25 pass; one invalid result value (400); a result recorded by studentA (403); publish (200); publish again (409); notifications for studentA (three items); GET /api/applications/mine for studentA showing the results. End with an empty "## Changes". When you finish, tell me which files you changed and which checks you ran. Do not claim a check you did not run.

Kept: the whole file: the assessment object, the five endpoints, the additions to the application object (`assessment`, `result`, `resultPublished`, Executive view only), the 19 examples in the order I asked.

Changed: nothing by hand.

Rejected: nothing.

What went wrong: nothing that I could find in the file. Two points that are not mistakes of the assistant, found when I reviewed the file with Claude: the Executive list in 04-applications.md has no `result` or `resultPublished`, so the Results screen would need one request per application; the `GET /api/interviews/mine` example in 05-schedule.md has no `"assessment": null` (06 says so itself). I will ask Long to decide on both.

By hand: I counted the ```http blocks in the file with Select-String: 38, which is 19 request/answer pairs. I pasted the file into Claude and read it against my checklist: five endpoints and no other, the limits of comment, score and suggestion, the 403 and 409 rules, what each role sees, the order of the examples.

### 2026-11-28 — Applicant C5/C6 and expired-session handling
Tool: Codex.

Asked for: build the Applicant application form at `/applicant/apply/:positionId`
(C5), the My applications page at `/applicant` (C6), and shared handling of a
401 response while a token exists. The task was limited to `client/`; the API
contract and mock were read but not edited.

Kept: the existing Vite/React/React Router structure, `request` helper,
`AuthContext`, `RequireRole`, `useLoad`, shared loading/error/empty states, and
the stylesheet's existing tokens and responsive breakpoints. The guard remains
the place that redirects signed-out users with `<Navigate replace>`.

Changed: Codex replaced the two placeholder Applicant pages. The apply page
loads the current campaign and its slots, has labelled fields, per-field client
and API errors, a live statement word count, an availability fieldset, PDF/5 MB
CV validation, multipart submission, and 201/400/409 handling. The list page
loads `GET /api/applications/mine`, has a captioned table with status/interview/
result text, an empty-state link, and highlights the application named by
`?open=`. In `api.js` and `AuthContext.jsx`, a 401 received with a token clears
the session and saves “Your session has expired. Please sign in again.” for the
login page; it is cleared by the next successful sign-in. CSS was added only
for the application form, availability choices, and opened-row mark.

Rejected: nothing. I did not ask Codex to add an endpoint, dependency, API
documentation change, or mock change.

What went wrong: browser automation was unavailable in the Codex chat, so it
could not visually inspect a protected Applicant page, submit the form in a
browser, or observe the 401 redirect and message end to end. Codex reported
that limitation rather than claiming those checks.

By hand: I still need to open `/applicant` and `/applicant/apply/p-content`
after signing in as `studentA`, verify the form's success/duplicate/closed
campaign paths, and force an expired-token response to check the redirect and
login message.

What Codex ran: `npm run build` in `client/` (passed); `git diff --check`
(passed); `git diff -- docs/api mock` (no changes); started the mock and Vite
dev server; requested `/applicant` and `/applicant/apply/p-content` from the
dev server (both HTTP 200); and read the current campaign, its slots, and
Student A's applications from the mock without changing data.
