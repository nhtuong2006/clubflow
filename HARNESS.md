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

### 5a. `npm test` suite time exceeded 5 minutes

- Discovered: 2026-12-06, at the final common-run milestone, by measuring `duration_ms` for the first time on the full suite (baseline: 556 644 ms; goal: < 150 000 ms).
- Root cause: `bcryptjs` cost 12 runs in every test. Each test spawns its own seed (5 hashes × ≈ 300 ms) and server process (1 dummy hash × ≈ 300 ms), giving ≈ 1.8 s fixed cost × 126 tests ≈ 556 s — before any request is made.
- Fix (L14 red tests, L15 code): added `BCRYPT_ROUNDS` env var. Unset → 12 for production and `npm run seed`. `config.js` validates 4..14 and throws if the value is set to anything else. `helpers.js` defaults `startApi` and `runSeed` to `"4"` when neither the caller nor `process.env` provides the key; a caller that explicitly passes `undefined` deletes the key and receives no default (used by S6 test 2 to lock the cost-12 default). Result: 190 000 ms (66 % reduction). Goal of 120 000 ms not reached: remaining floor is Node child-process startup ≈ 1.5 s × 126 tests, not bcrypt.
- Lesson: measure `duration_ms` after every new group of tests, not only at the full-suite milestone.

### 5b. `npm ci --ignore-scripts` failed on a clean machine

- Discovered: 2026-12-06, same milestone, after deleting `node_modules` and running `npm ci` as the milestone checklist requires.
- Root cause: `server/package.json` declared `multer@2.0.2` but the committed `package-lock.json` resolved `multer@2.5.0`; they were out of sync in HEAD since the multer upgrade on 2026-12-03.
- Fix: aligned `server/package.json` to `multer@2.5.0`. `npm audit` reports 0 vulnerabilities.
- Lesson: run `npm ci --ignore-scripts` on a clean machine (delete `node_modules` first) at every milestone check; do not leave the lock file out of sync with `package.json`.

## 6. Human gates

All gates are run by Đào Duy Long, before `git tag final`.

1. **Contract-check per file**: from the repository root, run
   `powershell -NoProfile -ExecutionPolicy Bypass -File checks/run-contract-perfile.ps1`.
   Verify the last output line for each file reads `0 FAIL line(s)`.
2. **B5 UI smoke test**: seed `clubflow_test`, start the server, start the client (`npm run dev`), log in as `studenta@clubflow.test`, build the full state through `node tools/contract-check.mjs --only 06-assessments.md`, refresh `/applicant`, click "Mark as read" on one notification, verify the row changes to Read without a page reload, press F5 and verify it persists.
3. **No-change check**: run `git diff --stat -- server/test docs/api` and verify the output is empty (no test file or contract file changed since the last reviewed commit).
4. **Idempotent seed check**: run `npm run seed` twice on `clubflow` with `BCRYPT_ROUNDS` unset in the environment; verify both runs exit 0 and that demo-account `password_hash` values start with `$2b$12$`.
5. **Cold-start demo**: clone the repository to a new directory, run `npm ci --ignore-scripts` at the root and in `server/`, create `clubflow` and `clubflow_test`, copy `server/.env.example` to `server/.env` and set `DATABASE_URL`, `JWT_SECRET` and `PORT`, run `npm run seed`, start the server and the client, and verify that all five demo accounts can sign in.

## 7. What we would change

On the next project, we would set up a CI job that runs `npm ci --ignore-scripts` and the tests on every push from the first commit. The multer mismatch remained in history from 3 December until CI run #1 on 6 December without being seen; early installation and test feedback would expose lock-file drift before it blocks the test job and before related work accumulates.
