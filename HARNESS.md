## 1. Team

Class 24KTPM1 · CSC13008

- Đào Duy Long — 24127443. Client: setup, schedule and assessments. Server: interview setup, schedule generation, editing, confirmation and export, interviewer assessments, and bcrypt-cost work.
- Nguyễn Hữu Tường — 24127584. Client: Applicant, sign-in, campaign, applications and results. Server: authentication, campaigns, applications, lists and exports, ownership and upload protections, results and notifications, schemas, seed work and associated tests.

## 2. Gates

There is no pre-commit hook. The gates run in separate CI jobs on every push and pull request.

| Gate | What it checks | Tool | Command from the repository root | Where it runs | Added in | Red evidence | Green evidence |
|---|---|---|---|---|---|---|---|
| Formatter | Formatting of JavaScript, JSX and MJS in the server source/tests, client source and tools | Prettier | `npm run format:check` | CI job `format` | `2b3872b` | CI run #1 was red at `cc39e39`. | `839ddf7` |
| Linter | Recommended JavaScript checks, Node/browser globals and JSX component usage | ESLint (flat config) | `npm run lint` | CI job `lint` | `1da655e` | CI run #1 was red at `cc39e39`. | `dc65140` |
| Tests | Server API and security tests against PostgreSQL | `node:test` | `npm test` | CI job `test` | `4d2c4a5` (test runner and helper); run in CI since `cc39e39` | The red-test commit `726b44a` added the T27 environment-start tests. CI run #1 at `cc39e39` also failed in this job at `npm ci`: `multer` was 2.0.2 in `package.json` and 2.5.0 in the lock file. | `0179013` |

## 3. How to run the gates

From a fresh copy, install dependencies without lifecycle scripts:

```sh
npm ci --ignore-scripts
cd server
npm ci --ignore-scripts
cd ..
```

Run PostgreSQL 17 with a database named `clubflow_test`. Copy `server/.env.example` to `server/.env`; set `DATABASE_URL` to that test database and set a real `JWT_SECRET`. Keep every other value from the example file. From the repository root, run:

```sh
npm run format:check
npm run lint
npm test
```

CI results are available at [GitHub Actions](https://github.com/nhtuong2006/clubflow/actions).

## 4. Rules file timeline

| Date | Commit | Line added, changed or removed | What made the change |
|---|---|---|---|
| 2026-11-05 | `bf1ae41` | Added the initial PA#2 rules file: static HTML/CSS stack, layout and semantic rules, and the first `Never` list. | team decision |
| 2026-11-27 | `56556a9` | Changed the title to PA#3 and added the React/client, API-contract and contract-check rules. | AI-LOG: “Rules file, FRONTEND.md and the contract README” (2026-11-27) |
| 2026-12-03 | `e842ed0` | Added `## Server (PA#4)`: server stack, commands, structure, test-first order and server `Never` list. | team decision |
| 2026-12-03 | `4d4946c` | Scoped PA#3 rules to `client/` and allowed requested `docs/api/` changes only with a matching `## Changes` line before test and code. | AI-LOG: “Scope the PA#3 rules of CLAUDE.md to client/” (2026-12-03) |
| 2026-12-06 | `2c7e1b3` | Changed the title to include PA#5 and added `## Gates (PA#5)`, including the rule against weakening a gate. | AI-LOG: “T33 rules file: the three gates and the rule against weakening them” (2026-12-06) |
| 2026-12-06 | `3154d8e` | Added four incident-driven server `Never` rules: lock-file alignment, real non-secret environment values, meaningful red tests and test duration. | AI-LOG: “T34 rules file: four lines from incidents” (2026-12-06) |

## 5. Self-review

Each incident: what the assistant produced, which check caught it, the commit of the fix, and the rule added afterwards (or why none was needed). The "Never" lines are the four lines added to CLAUDE.md in commit `3154d8e`.

### 5a. Red tests that failed for the wrong reason (PA#4, 2026-12-05)

- Produced: the red tests of T20 (`cad42eb`) for R8 results; their setup used an Executive token that was `undefined`, so they failed before reaching the rule.
- Caught by: the assistant, while it wrote the code of T21. It stopped instead of changing the code. We had committed the tests after seeing only that they were red, without reading each message.
- Fix: T22, test setup repaired (`5f1fe98`).
- Rule: Never line "commit a red test before you have read its first failing assertion" (`3154d8e`).

### 5b. PUT on a published campaign answered 409 to everything (PA#4, 2026-12-05)

- Produced: the R1 code of T7 (`6de0311`) refused every PUT on a published campaign; the R1 tests of T6 (`43f7ff9`) did not cover it.
- Caught by: `node tools/contract-check.mjs --only 02-campaigns.md` (the examples of PUT and publish expected 200).
- Fix: red tests T23 (`5c04c94`), code T24 (`c1aa2a6`).
- Rule: none added. The check that caught it, the contract-check run file by file, is already a step of our final run (section 3).

### 5c. R1 tests assumed a date on which the campaign is open (PA#4, 2026-12-04)

- Produced: the R1 tests of T6/T7 relied on the seeded campaign being open; after T8/T9 made R2 depend on `APP_TODAY`, the seeded campaign is closed on 2026-11-18 and the R1 tests no longer matched.
- Caught by: the assistant in T9. It stopped before writing code, because the R1 and the R2 tests contradicted each other on the same date.
- Fix, by hand (AI-LOG entry "R1 tests: APP_TODAY inside the campaign window", Tool: none): the R1 tests use an `APP_TODAY` inside the window (`d03149f`), and the examples of the contract say the same (`2ee97e5`).
- Rule: none added. `APP_TODAY` is now fixed in `server/.env.example` (`f9fad87`) and a test starts the server from that file (`726b44a`).

### 5d. `npm test` suite time exceeded 5 minutes (PA#4, 2026-12-06)

- Produced: tests that hash passwords with bcrypt cost 12 in every seed and every server start. Measured 556 644 ms on Long's laptop (L14) and 379 554 ms on Tường's laptop; the grader stops at 5 minutes.
- Caught by: reading `duration_ms` of the full suite.
- Fix: red tests L14 (`bb48a3d`), code L15 (`0454abf`): `BCRYPT_ROUNDS` (4..14, default 12 for production); the test helpers default it to 4. Result 190 000 ms locally, 1 min 48 s in CI.
- Rule: Never line "let `npm test` grow past 150 seconds on a laptop" (`3154d8e`).

### 5e. `npm ci` failed on a clean machine (final milestone, 2026-12-06)

- Produced: the server skeleton (`4d2c4a5`) left `multer` at 2.0.2 in `server/package.json` while `package-lock.json` resolved 2.5.0.
- Caught by: CI run #1 (`cc39e39`); `npm ci` stopped with EUSAGE. Local tests had passed because `node_modules` was already installed.
- Fix, by hand: `0179013`, `package.json` aligned with the lock file (AI-LOG entry "multer version in server/package.json aligned with the lock file", Tool: none).
- Rule: Never line "change a dependency without committing `server/package.json` and `server/package-lock.json` together" (`3154d8e`).

### 5f. The server did not start from `.env.example` (final milestone, 2026-12-06)

- Produced: `server/.env.example` with a placeholder (`<integer-4-14>`) as the value of `BCRYPT_ROUNDS`; the grader keeps every value of the example except PORT, DATABASE_URL and JWT_SECRET, and the server refuses a value that is not an integer from 4 to 14.
- Caught by: starting the server with the example values; then a test that does the same (red, `726b44a`).
- Fix: T28, real values for every non-secret variable (`f9fad87`).
- Rule: Never line "leave a placeholder in `server/.env.example` for a variable that is not a secret" (`3154d8e`).

## 6. Human gates

Steps that cannot be undone with one command, who ran them, and where that is recorded.

| Step | Why one command cannot undo it | Run by | Recorded in |
| --- | --- | --- | --- |
| Reset or seed a database (`npm run seed`, `TRUNCATE`) | The seed deletes the demo campaign and the demo accounts and inserts them again; data created at run time stays or is lost | The member, in their own terminal. The assistant only runs the tests, and `resetDb` in the test helpers refuses any database whose name does not end in `_test` | AI-LOG entry T23 (the refusal of `resetDb` when `DATABASE_URL` pointed to another database); the By hand lines of the contract-check entries |
| Push to `main` | Every push starts CI and becomes the history that PA#6 questions are asked from | Tường and Long, each under their own name, after reading `git diff --stat`. No commit is authored by the assistant | `git log --format=%an` prints two names; CI runs on every push (the Actions page, `checks/ci-runs.png`) |
| Confirm a schedule, publish results to applicants | The campaign and the schedule become read-only (R7); results reach the applicants | Only on test data in `clubflow_test` and on the seeded demo data, by the contract-check files 05 and 06, run file by file by Long, and by the walk of C1 to C11 by Tường | The 0 FAIL lines in the By hand part of the AI-LOG entries of Long (L16 to L19) and the self-assessment |
| Upload a real student CV | A real CV on a laptop or in the history cannot be taken back | Nobody: the tests and the seed use generated PDFs; `server/uploads` is ignored by git (`8dc5ffa`) and left out of the zip | `.gitignore`, `8dc5ffa` |
| Keep a secret out of the history | A committed secret stays in the history even when removed | Tường and Long: `.env` is never added; `server/.env.example` has placeholders only for `JWT_SECRET` and `DATABASE_URL`; CI creates `JWT_SECRET` with `openssl rand -hex 32` (the `postgres:postgres` in the workflow is the default of the CI database service, not a secret of ours) | Never line about `.env.example` (`3154d8e`); `.github/workflows/ci.yml` (`cc39e39`) |

Work we kept and did not give to the assistant, and why:

- **The multer version** (`0179013`, AI-LOG Tool: none): the error came from CI, and the cause (a lock file that resolved 2.5.0 after the upgrade of 2026-12-03) had to be understood before any rule could be written; the change is one line.
- **Prettier over the whole tree** (`839ddf7`, AI-LOG Tool: none): a formatter run is mechanical, and giving it to the assistant would mix 60 reformatted files with logic changes; we ran `npx prettier --write` and read `git diff --stat`.
- **The S1 test** (`ac0752f`, AI-LOG "S1 test: the users table is compared with itself", Tool: none): the assistant's test expected exactly five users, and the fix was a decision about what the test means.

## 7. What we would change

On the next project, we would set up a CI job that runs `npm ci --ignore-scripts` and the tests on every push from the first commit. The multer mismatch remained in history from 3 December until CI run #1 on 6 December without being seen; early installation and test feedback would expose lock-file drift before it blocks the test job and before related work accumulates.
