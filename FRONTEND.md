# FRONTEND.md — ClubFlow front end (PA#3)

## 1. Team

| Name | Student ID |
|---|---|
| Đào Duy Long | 24127443 |
| Nguyễn Hữu Tường | 24127584 |

## 2. How to run it

```sh
# terminal 1: the mock (Node built-in modules only, no npm install)
node mock/server.mjs            # port 3001; MOCK_MODE=normal|slow|error|empty

# terminal 2
cd client
npm ci
npm run dev                     # http://localhost:5173, /api is forwarded to the mock
```

To preview the build: `npm run build`, then `npx vite preview` (it forwards `/api` too).
Contract check, on a freshly started mock: `node tools/contract-check.mjs --base http://localhost:3001`.

## 3. Demo accounts

| Name in examples | Role | E-mail | Password |
|---|---|---|---|
| `exec` | Executive | exec@clubflow.test | exec-demo |
| `studentA` | Applicant (applications A01 and A02) | studenta@clubflow.test | studenta-demo |
| `int-content` | Interviewer for Content | int-content@clubflow.test | int-content-demo |
| `int-comms` | Interviewer for Communications | int-comms@clubflow.test | int-comms-demo |

## 4. Routes

Every path below is opened on a freshly started mock; ids are the ones the mock starts with. A route with an id (`/executive/applications/A01`) opens for any id the API knows (for example `A02`); an unknown id shows a not-found message.

| Path | Role | Steps | Endpoints it calls |
|---|---|---|---|
| `/` | everyone | C1 | `GET /api/campaigns/current` |
| `/login` | everyone | C2 | `POST /api/auth/login`, `GET /api/auth/me` |
| `/applicant` | Applicant | C6, C11 | `GET /api/applications/mine`, `GET /api/notifications` |
| `/applicant/apply/p-content` | Applicant | C5 | `GET /api/campaigns/current`, `GET /api/campaigns/:id/slots`, `POST /api/applications` |
| `/executive` | Executive | C3 | `GET /api/campaigns/current` |
| `/executive/campaign` | Executive | C3 | `GET /api/campaigns/current`, `POST /api/campaigns`, `PUT /api/campaigns/:id`, `POST /api/campaigns/:id/publish` |
| `/executive/setup` | Executive | C4 | `GET /api/campaigns/:id/interview-setup`, `PUT /api/campaigns/:id/interview-setup` |
| `/executive/applications` | Executive | C7 | `GET /api/applications`, `GET /api/applications/stats`, `GET /api/applications/export` |
| `/executive/applications/A01` | Executive | C7 | `GET /api/applications/:id`, `GET /api/applications/:id/cv`, `POST /api/applications/:id/note`, `POST /api/applications/:id/decision` |
| `/executive/schedule` | Executive | C8, C9 | `GET /api/campaigns/:id/schedule`, `POST /api/campaigns/:id/schedule/generate`, `PATCH /api/schedule/entries/:id`, `POST /api/campaigns/:id/schedule/save`, `GET /api/campaigns/:id/schedule/export`, `POST /api/campaigns/:id/schedule/confirm` |
| `/executive/results` | Executive | C11 | `PUT /api/applications/:id/result`, `POST /api/campaigns/:id/results/publish` |
| `/interviewer` | Interviewer | C10 | `GET /api/interviews/mine` |
| `/interviewer/interviews/e-01` (after C9) | Interviewer | C10 | `POST /api/interviews/:id/assessment`, `GET /api/applications/:id/cv` |
| any other path | everyone | — | a not-found screen |

The interview in `/interviewer/interviews/e-01` exists only after the schedule is confirmed (C9); opened before that, it shows a message that the interview was not found, not a blank screen.
A protected path opened signed out goes to `/login?next=<path>` and comes back there after sign-in.
A role that opens another role's path goes to the home of its own role.

## 5. Product owner decisions

Posted by the product owners under *ClubFlow — questions for the product owners* (course Facebook group), posted on 2026-11-05: https://www.facebook.com/groups/wad.fit.hcmus/posts/28572271735804960

- Q-01: first-fit scheduling over Shortlisted applications, earliest submission first; no optimisation.
- Q-02: Vietnam time (UTC+7); a closing day closes at 00:00 of the next day.
- Q-03: after Published the Executive can add positions, change quotas, extend or close early; the interview date and slots lock at the first valid application; Confirmed is read-only.
- Q-04: the assessment is a simple comment form; score and Pass/Fail suggestion are optional; the Executive decides the result.
- Q-05: results reach the applicant as an in-app notification only (no e-mail).
- Q-06: an applicant editing or withdrawing an application, and an interviewer editing an assessment, are optional and are not built.
- Q-07: a CV is a PDF of at most 5 MB, visible only to its applicant, the assigned interviewer and the Executive.

## 6. Libraries

- React and React DOM, Vite: the app and its build.
- React Router (`BrowserRouter`): routes, links and the guard.
- Plain CSS in `client/src/styles.css` (carried over from PA#2): no CSS framework; no form library.

## 7. Not done

Nothing known to fail: steps C1–C11 were run end to end on a freshly started mock, and each screen was checked in the four mock modes (normal, slow, error, empty). Not built, as agreed with the product owners (Q-06): an applicant editing or withdrawing an application, and an interviewer editing an assessment.