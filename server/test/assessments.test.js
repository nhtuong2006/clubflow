import assert from 'node:assert/strict';
import test from 'node:test';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';
import { signIn } from './sign-in.js';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const secret = 'test-jwt-secret';

// The seeded campaign c-2026 closes 2026-11-15. APP_TODAY=2026-11-10 means
// it is open (acceptingApplications true); APP_TODAY=2026-11-18 means it is
// closed (acceptingApplications false), which confirmation requires.
const openEnv = {
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: secret,
  APP_TODAY: '2026-11-10',
  CORS_ORIGIN: 'http://localhost:5173',
};
const closedEnv = {
  ...openEnv,
  APP_TODAY: '2026-11-18',
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function seededApi(t, env = closedEnv) {
  const uploadDir = await mkdtemp(join(tmpdir(), 'clubflow-cv-'));
  t.after(() => rm(uploadDir, { recursive: true, force: true }));
  const withUploads = { ...env, UPLOAD_DIR: uploadDir };
  t.after(await lockDb({ env: withUploads }));
  await resetDb({ env: withUploads });
  const seeded = await runSeed({ env: withUploads });
  assert.equal(seeded.code, 0, seeded.output);
  const api = await startApi({ env: withUploads });
  t.after(() => api.stop());
  return api;
}

async function tok(api, email, password) {
  const res = await signIn(api, email, password);
  assert.equal(res.status, 200, `sign-in failed for ${email}: ${JSON.stringify(res.body)}`);
  return res.body.token;
}

const setupBody = {
  slotDuration: 20,
  slots: [
    { start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' },
    { start: '2026-11-20T09:20:00+07:00', end: '2026-11-20T09:40:00+07:00' },
    { start: '2026-11-20T09:40:00+07:00', end: '2026-11-20T10:00:00+07:00' },
  ],
  rooms: ['Room A-101', 'Room B-202'],
  interviewers: [
    {
      userId: 'u-int-content',
      positions: ['p-content', 'p-design', 'p-events'],
      availableSlots: ['s-1', 's-2'],
    },
    {
      userId: 'u-int-comms',
      positions: ['p-communications'],
      availableSlots: ['s-1', 's-2', 's-3'],
    },
  ],
};

// PUT setup, shortlist A01 + A02, generate, resolve the conflict in A02 to
// s-3 / Room B-202, then confirm. Returns the confirmed schedule body.
// The api must have been started with closedEnv (or any env where
// acceptingApplications is false) so confirm does not fail on open campaign.
async function buildConfirmedSchedule(api, execTok) {
  // Setup
  const setup = await api.put('/api/campaigns/c-2026/interview-setup', {
    token: execTok,
    body: setupBody,
  });
  assert.equal(setup.status, 200, `setup failed: ${JSON.stringify(setup.body)}`);

  // Shortlist
  for (const id of ['A01', 'A02']) {
    const d = await api.post(`/api/applications/${id}/decision`, {
      token: execTok,
      body: { status: 'shortlisted' },
    });
    assert.equal(d.status, 200, `shortlist ${id} failed: ${JSON.stringify(d.body)}`);
  }

  // Generate draft
  const gen = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token: execTok,
    body: { date: '2026-11-20', windowStart: '09:00', windowEnd: '12:00', slotDuration: 20 },
  });
  assert.equal(gen.status, 200, `generate failed: ${JSON.stringify(gen.body)}`);
  const draft = gen.body;

  // Find the conflicting / unassigned A02 entry and resolve it to s-3
  const a02Entry = draft.entries.find((e) => e.applicationId === 'A02');
  assert.ok(a02Entry, 'no A02 entry in draft');
  const patch = await api.patch(`/api/schedule/entries/${a02Entry.id}`, {
    token: execTok,
    body: { slotId: 's-3', room: 'Room B-202' },
  });
  assert.equal(patch.status, 200, `patch A02 entry failed: ${JSON.stringify(patch.body)}`);

  // Confirm
  const confirm = await api.post('/api/campaigns/c-2026/schedule/confirm', {
    token: execTok,
  });
  assert.equal(confirm.status, 200, `confirm failed: ${JSON.stringify(confirm.body)}`);
  return confirm.body;
}

// ---------------------------------------------------------------------------
// R8 tests
// ---------------------------------------------------------------------------

test('R8 the assigned interviewer submits an assessment (201) and it shows in GET /api/interviews/mine with assessment non-null', async (t) => {
  const api = await seededApi(t);
  const execT = await tok(api, 'exec@clubflow.test', 'exec-demo');
  const intContentT = await tok(api, 'int-content@clubflow.test', 'int-content-demo');

  await buildConfirmedSchedule(api, execT);

  // int-content is assigned to e-01 (A01, p-content)
  const submit = await api.post('/api/interviews/e-01/assessment', {
    token: intContentT,
    body: {
      comment: 'Clear examples, thoughtful answers, and strong copywriting skills.',
      score: 5,
      suggestion: 'pass',
    },
  });
  assert.equal(submit.status, 201, `submit assessment: ${JSON.stringify(submit.body)}`);
  assert.equal(submit.body.interviewId, 'e-01');
  assert.equal(submit.body.applicationId, 'A01');
  assert.ok(submit.body.comment);
  assert.equal(submit.body.score, 5);
  assert.equal(submit.body.suggestion, 'pass');
  assert.ok(submit.body.submittedAt);

  // GET /api/interviews/mine must now show assessment non-null
  const mine = await api.get('/api/interviews/mine', { token: intContentT });
  assert.equal(mine.status, 200, `GET mine: ${JSON.stringify(mine.body)}`);
  const item = mine.body.items.find((i) => i.id === 'e-01');
  assert.ok(item, 'e-01 not found in /api/interviews/mine');
  assert.notEqual(item.assessment, null, 'assessment should be non-null after submission');
  assert.equal(item.assessment.interviewId, 'e-01');
});

test('R8 a second assessment for the same interview is refused with 409', async (t) => {
  const api = await seededApi(t);
  const execT = await tok(api, 'exec@clubflow.test', 'exec-demo');
  const intContentT = await tok(api, 'int-content@clubflow.test', 'int-content-demo');

  await buildConfirmedSchedule(api, execT);

  // First submission succeeds
  const first = await api.post('/api/interviews/e-01/assessment', {
    token: intContentT,
    body: { comment: 'First submission.' },
  });
  assert.equal(first.status, 201, `first submission: ${JSON.stringify(first.body)}`);

  // Second submission must be refused
  const second = await api.post('/api/interviews/e-01/assessment', {
    token: intContentT,
    body: { comment: 'A second assessment must not replace the first.' },
  });
  assert.equal(second.status, 409, `second submission: ${JSON.stringify(second.body)}`);
  assert.equal(second.body.error.code, 'CONFLICT');
});

test('R8 an assessment submitted while the schedule is still a draft is refused with 409; the same assessment after confirm succeeds', async (t) => {
  // Start with an open env to allow applications, then start another server
  // instance with closedEnv once we confirm.
  t.after(await lockDb({ env: openEnv }));
  await resetDb({ env: openEnv });
  const seeded = await runSeed({ env: openEnv });
  assert.equal(seeded.code, 0, seeded.output);

  const draftApi = await startApi({ env: openEnv });
  t.after(() => draftApi.stop());

  const execT = await tok(draftApi, 'exec@clubflow.test', 'exec-demo');
  const intContentT = await tok(draftApi, 'int-content@clubflow.test', 'int-content-demo');

  // Build a draft (not confirmed) with openEnv
  const setup = await draftApi.put('/api/campaigns/c-2026/interview-setup', {
    token: execT,
    body: setupBody,
  });
  assert.equal(setup.status, 200, `setup: ${JSON.stringify(setup.body)}`);

  for (const id of ['A01', 'A02']) {
    const d = await draftApi.post(`/api/applications/${id}/decision`, {
      token: execT,
      body: { status: 'shortlisted' },
    });
    assert.equal(d.status, 200, `shortlist ${id}: ${JSON.stringify(d.body)}`);
  }

  const gen = await draftApi.post('/api/campaigns/c-2026/schedule/generate', {
    token: execT,
    body: { date: '2026-11-20', windowStart: '09:00', windowEnd: '12:00', slotDuration: 20 },
  });
  assert.equal(gen.status, 200, `generate: ${JSON.stringify(gen.body)}`);
  assert.equal(gen.body.state, 'draft');

  // Attempt assessment while draft — must be refused
  const refused = await draftApi.post('/api/interviews/e-01/assessment', {
    token: intContentT,
    body: { comment: 'Draft schedule, should not work.' },
  });
  assert.equal(refused.status, 409, `assessment on draft: ${JSON.stringify(refused.body)}`);
  assert.equal(refused.body.error.code, 'CONFLICT');

  // Now confirm (need closedEnv so the campaign is closed)
  await draftApi.stop();
  const confirmedApi = await startApi({ env: closedEnv });
  t.after(() => confirmedApi.stop());

  // Re-sign-in with the new server instance
  const execT2 = await tok(confirmedApi, 'exec@clubflow.test', 'exec-demo');
  const intContentT2 = await tok(confirmedApi, 'int-content@clubflow.test', 'int-content-demo');

  // Resolve the conflict in A02 before confirming
  const a02Draft = gen.body.entries.find((e) => e.applicationId === 'A02');
  assert.ok(a02Draft, 'no A02 entry in draft');
  const patch = await confirmedApi.patch(`/api/schedule/entries/${a02Draft.id}`, {
    token: execT2,
    body: { slotId: 's-3', room: 'Room B-202' },
  });
  assert.equal(patch.status, 200, `patch A02: ${JSON.stringify(patch.body)}`);

  const confirm = await confirmedApi.post('/api/campaigns/c-2026/schedule/confirm', {
    token: execT2,
  });
  assert.equal(confirm.status, 200, `confirm: ${JSON.stringify(confirm.body)}`);

  // The same assessment after confirm must succeed
  const success = await confirmedApi.post('/api/interviews/e-01/assessment', {
    token: intContentT2,
    body: { comment: 'Draft schedule, should not work.' },
  });
  assert.equal(success.status, 201, `assessment after confirm: ${JSON.stringify(success.body)}`);
});

test('R8 comment, score and suggestion are validated with 400 and a message per field', async (t) => {
  const api = await seededApi(t);
  const execT = await tok(api, 'exec@clubflow.test', 'exec-demo');
  const intCommsT = await tok(api, 'int-comms@clubflow.test', 'int-comms-demo');

  await buildConfirmedSchedule(api, execT);

  // int-comms is assigned to e-02 (A02, p-communications)
  async function tryAssessment(body) {
    return api.post('/api/interviews/e-02/assessment', {
      token: intCommsT,
      body,
    });
  }

  // Missing comment
  const noComment = await tryAssessment({ score: 3 });
  assert.equal(noComment.status, 400, `missing comment: ${JSON.stringify(noComment.body)}`);
  assert.equal(noComment.body.error.code, 'VALIDATION');
  assert.ok(noComment.body.error.fields?.comment, 'missing fields.comment');

  // Comment is empty string
  const emptyComment = await tryAssessment({ comment: '', score: 3 });
  assert.equal(emptyComment.status, 400, `empty comment: ${JSON.stringify(emptyComment.body)}`);
  assert.equal(emptyComment.body.error.code, 'VALIDATION');
  assert.ok(emptyComment.body.error.fields?.comment, 'missing fields.comment for empty string');

  // Score 0 (below range 1–5)
  const scoreZero = await tryAssessment({ comment: 'Good candidate.', score: 0 });
  assert.equal(scoreZero.status, 400, `score 0: ${JSON.stringify(scoreZero.body)}`);
  assert.equal(scoreZero.body.error.code, 'VALIDATION');
  assert.ok(scoreZero.body.error.fields?.score, 'missing fields.score for score 0');

  // Score 6 (above range 1–5)
  const scoreSix = await tryAssessment({ comment: 'Good candidate.', score: 6 });
  assert.equal(scoreSix.status, 400, `score 6: ${JSON.stringify(scoreSix.body)}`);
  assert.equal(scoreSix.body.error.code, 'VALIDATION');
  assert.ok(scoreSix.body.error.fields?.score, 'missing fields.score for score 6');

  // Suggestion "maybe" (not "pass" or "fail")
  const badSuggestion = await tryAssessment({ comment: 'Good candidate.', suggestion: 'maybe' });
  assert.equal(badSuggestion.status, 400, `suggestion maybe: ${JSON.stringify(badSuggestion.body)}`);
  assert.equal(badSuggestion.body.error.code, 'VALIDATION');
  assert.ok(badSuggestion.body.error.fields?.suggestion, 'missing fields.suggestion for maybe');

  // The request that must succeed
  const success = await tryAssessment({
    comment: 'Communicates clearly and answers well.',
    score: 4,
    suggestion: 'pass',
  });
  assert.equal(success.status, 201, `valid assessment: ${JSON.stringify(success.body)}`);
});

test('R8 an interviewer not assigned to the interview gets 403; the assigned interviewer succeeds (201)', async (t) => {
  const api = await seededApi(t);
  const execT = await tok(api, 'exec@clubflow.test', 'exec-demo');
  const intContentT = await tok(api, 'int-content@clubflow.test', 'int-content-demo');
  const intCommsT = await tok(api, 'int-comms@clubflow.test', 'int-comms-demo');

  await buildConfirmedSchedule(api, execT);

  // int-comms is NOT assigned to e-01 (that is int-content's interview)
  const forbidden = await api.post('/api/interviews/e-01/assessment', {
    token: intCommsT,
    body: { comment: 'This interviewer is not assigned to this interview.' },
  });
  assert.equal(forbidden.status, 403, `wrong interviewer: ${JSON.stringify(forbidden.body)}`);
  assert.equal(forbidden.body.error.code, 'FORBIDDEN');

  // The assigned interviewer (int-content) succeeds
  const success = await api.post('/api/interviews/e-01/assessment', {
    token: intContentT,
    body: { comment: 'The assigned interviewer submits.' },
  });
  assert.equal(success.status, 201, `assigned interviewer: ${JSON.stringify(success.body)}`);
});

test('R8 an unknown interview id is 404; the valid one succeeds first', async (t) => {
  const api = await seededApi(t);
  const execT = await tok(api, 'exec@clubflow.test', 'exec-demo');
  const intContentT = await tok(api, 'int-content@clubflow.test', 'int-content-demo');

  await buildConfirmedSchedule(api, execT);

  // Valid interview succeeds first
  const success = await api.post('/api/interviews/e-01/assessment', {
    token: intContentT,
    body: { comment: 'Valid assessment.' },
  });
  assert.equal(success.status, 201, `valid: ${JSON.stringify(success.body)}`);

  // Unknown interview id
  const notFound = await api.post('/api/interviews/e-99/assessment', {
    token: intContentT,
    body: { comment: 'This interview does not exist.' },
  });
  assert.equal(notFound.status, 404, `unknown id: ${JSON.stringify(notFound.body)}`);
  assert.equal(notFound.body.error.code, 'NOT_FOUND');
});

// ---------------------------------------------------------------------------
// S4 tests
// ---------------------------------------------------------------------------

test('S4 as int-comms: reading A01, opening its CV and submitting A01 assessment each return 403 or 404; as int-content the same requests succeed', async (t) => {
  const api = await seededApi(t);
  const execT = await tok(api, 'exec@clubflow.test', 'exec-demo');
  const intContentT = await tok(api, 'int-content@clubflow.test', 'int-content-demo');
  const intCommsT = await tok(api, 'int-comms@clubflow.test', 'int-comms-demo');

  await buildConfirmedSchedule(api, execT);

  // --- int-comms may not access A01 ---

  // GET /api/applications/A01 — int-comms is assigned to A02 (p-communications), not A01
  const readA01AsComms = await api.get('/api/applications/A01', { token: intCommsT });
  assert.ok(
    readA01AsComms.status === 403 || readA01AsComms.status === 404,
    `int-comms GET A01: expected 403 or 404, got ${readA01AsComms.status}: ${JSON.stringify(readA01AsComms.body)}`
  );

  // GET /api/applications/A01/cv — int-comms is not the assigned interviewer
  const cvA01AsComms = await api.get('/api/applications/A01/cv', { token: intCommsT });
  assert.ok(
    cvA01AsComms.status === 403 || cvA01AsComms.status === 404,
    `int-comms GET A01/cv: expected 403 or 404, got ${cvA01AsComms.status}`
  );

  // POST /api/interviews/e-01/assessment — int-comms is not assigned to e-01
  const assessA01AsComms = await api.post('/api/interviews/e-01/assessment', {
    token: intCommsT,
    body: { comment: 'int-comms should not assess e-01.' },
  });
  assert.ok(
    assessA01AsComms.status === 403 || assessA01AsComms.status === 404,
    `int-comms POST e-01/assessment: expected 403 or 404, got ${assessA01AsComms.status}: ${JSON.stringify(assessA01AsComms.body)}`
  );

  // --- int-content may access A01 ---

  // GET /api/applications/A01 — int-content is assigned to e-01 (A01)
  const readA01AsContent = await api.get('/api/applications/A01', { token: intContentT });
  assert.equal(
    readA01AsContent.status, 200,
    `int-content GET A01: ${JSON.stringify(readA01AsContent.body)}`
  );

  // GET /api/applications/A01/cv — int-content is assigned to e-01 (A01)
  const cvA01AsContent = await api.get('/api/applications/A01/cv', { token: intContentT });
  assert.equal(
    cvA01AsContent.status, 200,
    `int-content GET A01/cv: ${cvA01AsContent.status}`
  );

  // POST /api/interviews/e-01/assessment — int-content is assigned to e-01
  const assessA01AsContent = await api.post('/api/interviews/e-01/assessment', {
    token: intContentT,
    body: { comment: 'int-content assesses their own interview.' },
  });
  assert.equal(
    assessA01AsContent.status, 201,
    `int-content POST e-01/assessment: ${JSON.stringify(assessA01AsContent.body)}`
  );
});

test('S4 GET /api/interviews/mine returns only the caller\'s interviews', async (t) => {
  const api = await seededApi(t);
  const execT = await tok(api, 'exec@clubflow.test', 'exec-demo');
  const intContentT = await tok(api, 'int-content@clubflow.test', 'int-content-demo');
  const intCommsT = await tok(api, 'int-comms@clubflow.test', 'int-comms-demo');

  await buildConfirmedSchedule(api, execT);

  // int-content should see only e-01 (A01)
  const contentMine = await api.get('/api/interviews/mine', { token: intContentT });
  assert.equal(contentMine.status, 200, `int-content mine: ${JSON.stringify(contentMine.body)}`);
  const contentIds = contentMine.body.items.map((i) => i.id);
  assert.ok(contentIds.includes('e-01'), `int-content does not see e-01: ${contentIds}`);
  assert.ok(!contentIds.includes('e-02'), `int-content sees int-comms's e-02: ${contentIds}`);

  // int-comms should see only e-02 (A02)
  const commsMine = await api.get('/api/interviews/mine', { token: intCommsT });
  assert.equal(commsMine.status, 200, `int-comms mine: ${JSON.stringify(commsMine.body)}`);
  const commsIds = commsMine.body.items.map((i) => i.id);
  assert.ok(commsIds.includes('e-02'), `int-comms does not see e-02: ${commsIds}`);
  assert.ok(!commsIds.includes('e-01'), `int-comms sees int-content's e-01: ${commsIds}`);
});

test('S4 the internal screening note on A01 appears in no answer to studentA, int-content or int-comms', async (t) => {
  // The note text, as seeded and shown in 04-applications.md.
  const noteText = 'Strong copywriting portfolio; references confirmed.';

  const api = await seededApi(t);
  const execT = await tok(api, 'exec@clubflow.test', 'exec-demo');
  const studentAT = await tok(api, 'studenta@clubflow.test', 'studenta-demo');
  const intContentT = await tok(api, 'int-content@clubflow.test', 'int-content-demo');
  const intCommsT = await tok(api, 'int-comms@clubflow.test', 'int-comms-demo');

  // ── Before confirm ──────────────────────────────────────────────────────

  // studentA: GET /api/applications/mine (before confirm)
  const studentMineBefore = await api.get('/api/applications/mine', { token: studentAT });
  assert.equal(studentMineBefore.status, 200);
  assert.ok(
    !JSON.stringify(studentMineBefore.body).includes(noteText),
    `note leaked to studentA in GET /api/applications/mine (before confirm)`
  );

  // studentA: GET /api/applications/A01 (before confirm)
  const studentA01Before = await api.get('/api/applications/A01', { token: studentAT });
  assert.equal(studentA01Before.status, 200);
  assert.ok(
    !JSON.stringify(studentA01Before.body).includes(noteText),
    `note leaked to studentA in GET /api/applications/A01 (before confirm)`
  );

  // Build the confirmed schedule so the interviewer can access the application
  await buildConfirmedSchedule(api, execT);

  // ── After confirm, before assessment ────────────────────────────────────

  // studentA: GET /api/applications/mine (after confirm)
  const studentMineAfter = await api.get('/api/applications/mine', { token: studentAT });
  assert.equal(studentMineAfter.status, 200);
  assert.ok(
    !JSON.stringify(studentMineAfter.body).includes(noteText),
    `note leaked to studentA in GET /api/applications/mine (after confirm)`
  );

  // studentA: GET /api/applications/A01 (after confirm)
  const studentA01After = await api.get('/api/applications/A01', { token: studentAT });
  assert.equal(studentA01After.status, 200);
  assert.ok(
    !JSON.stringify(studentA01After.body).includes(noteText),
    `note leaked to studentA in GET /api/applications/A01 (after confirm)`
  );

  // int-content: GET /api/applications/A01 (assigned interviewer, after confirm)
  const intContentA01 = await api.get('/api/applications/A01', { token: intContentT });
  assert.equal(intContentA01.status, 200);
  assert.ok(
    !JSON.stringify(intContentA01.body).includes(noteText),
    `note leaked to int-content in GET /api/applications/A01`
  );

  // int-comms cannot access A01, but verify no leak if it somehow responds
  const intCommsA01 = await api.get('/api/applications/A01', { token: intCommsT });
  if (intCommsA01.status === 200) {
    assert.ok(
      !JSON.stringify(intCommsA01.body).includes(noteText),
      `note leaked to int-comms in GET /api/applications/A01`
    );
  }

  // int-content: GET /api/interviews/mine (after confirm)
  const intContentMine = await api.get('/api/interviews/mine', { token: intContentT });
  assert.equal(intContentMine.status, 200);
  assert.ok(
    !JSON.stringify(intContentMine.body).includes(noteText),
    `note leaked to int-content in GET /api/interviews/mine`
  );

  // int-comms: GET /api/interviews/mine (after confirm)
  const intCommsMine = await api.get('/api/interviews/mine', { token: intCommsT });
  assert.equal(intCommsMine.status, 200);
  assert.ok(
    !JSON.stringify(intCommsMine.body).includes(noteText),
    `note leaked to int-comms in GET /api/interviews/mine`
  );

  // ── After assessment ────────────────────────────────────────────────────

  // Submit an assessment so the application object gains an assessment field
  const assessT = await tok(api, 'int-content@clubflow.test', 'int-content-demo');
  const assessed = await api.post('/api/interviews/e-01/assessment', {
    token: assessT,
    body: { comment: 'Good candidate.', score: 4, suggestion: 'pass' },
  });
  assert.equal(assessed.status, 201, `assessment: ${JSON.stringify(assessed.body)}`);

  // studentA: GET /api/applications/A01 (after assessment)
  const studentA01PostAssess = await api.get('/api/applications/A01', { token: studentAT });
  assert.equal(studentA01PostAssess.status, 200);
  assert.ok(
    !JSON.stringify(studentA01PostAssess.body).includes(noteText),
    `note leaked to studentA in GET /api/applications/A01 (after assessment)`
  );

  // int-content: GET /api/applications/A01 (after assessment)
  const intContentA01PostAssess = await api.get('/api/applications/A01', { token: intContentT });
  assert.equal(intContentA01PostAssess.status, 200);
  assert.ok(
    !JSON.stringify(intContentA01PostAssess.body).includes(noteText),
    `note leaked to int-content in GET /api/applications/A01 (after assessment)`
  );

  // int-content: GET /api/interviews/mine (after assessment)
  const intContentMinePostAssess = await api.get('/api/interviews/mine', { token: intContentT });
  assert.equal(intContentMinePostAssess.status, 200);
  assert.ok(
    !JSON.stringify(intContentMinePostAssess.body).includes(noteText),
    `note leaked to int-content in GET /api/interviews/mine (after assessment)`
  );
});

test('S4 no token: opening a CV is 401', async (t) => {
  const api = await seededApi(t);
  const execT = await tok(api, 'exec@clubflow.test', 'exec-demo');

  await buildConfirmedSchedule(api, execT);

  const noToken = await api.get('/api/applications/A01/cv');
  assert.equal(noToken.status, 401, `no token GET cv: ${noToken.status}`);
  assert.equal(noToken.body.error?.code, 'UNAUTHENTICATED');
});
