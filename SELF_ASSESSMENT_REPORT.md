# Self-assessment — PA#5

Submitted by: 24127443 — Đào Duy Long
Submitted by: 24127584 — Nguyễn Hữu Tường

Total I claim: 85 / 100

| Criterion | Max | I claim | Evidence |
|---|---|---|---|
| 1. The rules file and how it changed | 15 | 12 | `CLAUDE.md` has six commits since 5 November (`bf1ae41`, `56556a9`, `e842ed0`, `4d4946c`, `2c7e1b3`, `3154d8e`), listed with their reasons in `HARNESS.md` section 4; it has the stack, the commands, the conventions and a `Never` list for the server; the last two commits trace to AI-LOG entries "T33 rules file: the three gates…" and "T34 rules file: four lines from incidents" (lock file, `.env.example`, red tests, test time). The file is longer than a two-minute read because it still carries the PA#3 client rules. |
| 2. Gates that run and can fail | 25 | 22 | Three gates with one command each from the root: `npm run format:check` (Prettier), `npm run lint` (ESLint), `npm test` (node:test); CI `.github/workflows/ci.yml` has one job each and runs the same commands on every push. CI run #1 (`cc39e39`) was red in all three jobs; green again at `839ddf7` (format), `dc65140` (lint) and `0179013` (test); the red-test commit `726b44a` is the red evidence for tests; `HARNESS.md` section 2. Two deliberate relaxations have their reason: the two `no-unused-vars` options (message of the commit "gate: let no-unused-vars ignore…") and the S2 placeholder check (AI-LOG, T27). No pre-commit hook. `checks/gates-final.txt` has the output of the three gate commands run in a fresh clone at the tag `final`, and `checks/ci-runs.png` is the Actions page with the red runs from `cc39e39` and the green runs after them. |
| 3. Self-review: what the harness caught | 25 | 23 | `HARNESS.md` section 5 (Long). Incidents with a commit: `npm ci` failing in CI because `multer` was 2.0.2 in `package.json` and 2.5.0 in the lock file (fix `0179013`, rule in `3154d8e`); the assistant leaving `format:check` failing in T32 (caught by our own gate run before the commit); `.env.example` placeholders that stop the server (tests `726b44a`, fix in T28); tests red for the wrong reason in T20 (T22). `HARNESS.md` section 5 lists the incidents, each with the check that caught it, the fix commit and the rule added. |
| 4. AI-LOG.md for the whole project | 20 | 15 | One file at the root with entries from PA#2 to PA#5, dated, in order, with Kept, Changed and Rejected naming things found in the commits; both members have entries for their parts. Weaknesses: some PA#4 entries were committed late or with placeholders and fixed by a later commit, and the gate entries of PA#5 were all written on 6 December. |
| 5. Human gates | 10 | 9 | `HARNESS.md` section 6 (Long). No secret is committed: `server/.env.example` has placeholders only for `JWT_SECRET` and `DATABASE_URL`, `.env` is ignored, and CI makes its JWT secret with `openssl rand`. Section 6 names the steps that cannot be undone with one command and who ran them, and the work we chose not to delegate with its `Tool: none` entry in `AI-LOG.md`. |
| 6. Commit history of the harness | 5 | 4 | Each gate is its own commit (`2b3872b` Prettier, `1da655e` ESLint, `cc39e39` CI, `839ddf7` format, `dc65140` lint fix) and each AI-LOG entry is its own commit. Weakness: all three gates were set up on 6 December, the last day, so their history is one evening long. |

## What I did not manage

The gates were built on the last day: before that the project had tests but no formatter, no linter and no CI, so the history of the gates is short and their red runs are the first runs. The assistant left `format:check` failing in one request, and a lock-file mismatch stayed unseen for three days because no CI ran `npm ci`. The rules file still carries the long PA#3 client rules.

## What I would do differently

Set up a CI job with `npm ci --ignore-scripts`, the formatter, the linter and the tests on the first commit of the project, and keep the incidents list as they happen, so the dossier describes a history instead of reconstructing one.
