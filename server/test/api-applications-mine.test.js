import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';
import { signIn } from './sign-in.js';

const secret = 'test-jwt-secret';

// APP_TODAY 2026-11-10 → campaign open (acceptingApplications true)
// APP_TODAY 2026-11-18 → campaign closed (acceptingApplications false), needed for confirm
const openEnv = {
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: secret,
  APP_TODAY: '2026-11-10',
  CORS_ORIGIN: 'http://localhost:5173',
};
const closedEnv = { ...openEnv, APP_TODAY: '2026-11-18' };

// ---------------------------------------------------------------------------
// Setup helpers
// ---------------------------------------------------------------------------

async function seededApi(t, env = openEnv) {
  const uploadDir = await mkdtemp(join(tmpdir(), 'clubflow-mine-'));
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

// The exact set of keys the contract defines for a GET /api/applications/mine item.
// Source: 04-applications.md, section "GET /api/applications/mine":
//   "Each item includes id, campaignId, positionId, positionTitle, submittedAt,
//    status, interview (populated once the schedule is confirmed), and result
//    (populated once results are published)."
// The example in that section confirms exactly these eight keys.
const CONTRACT_ITEM_KEYS = ['campaignId', 'id', 'interview', 'positionId', 'positionTitle', 'result', 'status', 'submittedAt'];

function sortedKeys(obj) {
  return Object.keys(obj).sort();
}

// ---------------------------------------------------------------------------
// Test 1 — seed state: Student A gets 200 with A01 and A02 only; item shape
//           matches the contract exactly; A01 values match the seed.
// ---------------------------------------------------------------------------

test('API on the seed Student A gets 200 with items A01 and A02, each item has exactly the contract keys, and A01 seed values are correct', async (t) => {
  const api = await seededApi(t, openEnv);
  const studentAT = await tok(api, 'studenta@clubflow.test', 'studenta-demo');

  const res = await api.get('/api/applications/mine', { token: studentAT });
  assert.equal(res.status, 200, `GET /api/applications/mine: ${JSON.stringify(res.body)}`);

  // Top-level shape must be { "items": [...] }
  assert.ok(res.body && typeof res.body === 'object', 'body must be an object');
  assert.ok(Array.isArray(res.body.items), 'body.items must be an array');

  // Exactly A01 and A02 — no more, no fewer
  const ids = res.body.items.map((i) => i.id).sort();
  assert.deepEqual(ids, ['A01', 'A02'], `expected exactly A01 and A02, got ${JSON.stringify(ids)}`);

  // Each item has exactly the contract keys
  for (const item of res.body.items) {
    assert.deepEqual(
      sortedKeys(item),
      CONTRACT_ITEM_KEYS,
      `item ${item.id} keys mismatch: got ${JSON.stringify(sortedKeys(item))}, want ${JSON.stringify(CONTRACT_ITEM_KEYS)}`,
    );
  }

  // A01 seed values: positionId p-content, status submitted,
  // submittedAt 2026-11-10T08:00:00+07:00, interview null, result null
  const a01 = res.body.items.find((i) => i.id === 'A01');
  assert.ok(a01, 'A01 not found in items');
  assert.equal(a01.campaignId, 'c-2026', 'A01.campaignId');
  assert.equal(a01.positionId, 'p-content', 'A01.positionId');
  assert.equal(a01.positionTitle, 'Content Team Specialist', 'A01.positionTitle');
  assert.equal(a01.submittedAt, '2026-11-10T08:00:00+07:00', 'A01.submittedAt');
  assert.equal(a01.status, 'submitted', 'A01.status');
  assert.equal(a01.interview, null, 'A01.interview must be null before confirmation');
  assert.equal(a01.result, null, 'A01.result must be null before publication');
});

// ---------------------------------------------------------------------------
// Test 2 — once the schedule is confirmed, interview is an object with
//           exactly { start, end, room }, result is null, item keys unchanged.
// ---------------------------------------------------------------------------

test('API once the schedule is confirmed each item has interview with exactly start end room, result null, and item keys are still exactly the contract keys', async (t) => {
  const api = await seededApi(t, closedEnv);
  const execT = await tok(api, 'exec@clubflow.test', 'exec-demo');
  const studentAT = await tok(api, 'studenta@clubflow.test', 'studenta-demo');

  // Build a confirmed schedule: setup → shortlist A01 + A02 → generate → patch A02 → confirm
  const setup = await api.put('/api/campaigns/c-2026/interview-setup', {
    token: execT,
    body: setupBody,
  });
  assert.equal(setup.status, 200, `setup: ${JSON.stringify(setup.body)}`);

  for (const id of ['A01', 'A02']) {
    const d = await api.post(`/api/applications/${id}/decision`, {
      token: execT,
      body: { status: 'shortlisted' },
    });
    assert.equal(d.status, 200, `shortlist ${id}: ${JSON.stringify(d.body)}`);
  }

  const gen = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token: execT,
    body: { date: '2026-11-20', windowStart: '09:00', windowEnd: '12:00', slotDuration: 20 },
  });
  assert.equal(gen.status, 200, `generate: ${JSON.stringify(gen.body)}`);

  // Resolve the conflict in A02 to s-3 / Room B-202 (same as assessments.test.js)
  const a02Entry = gen.body.entries.find((e) => e.applicationId === 'A02');
  assert.ok(a02Entry, 'no A02 entry in draft');
  const patch = await api.patch(`/api/schedule/entries/${a02Entry.id}`, {
    token: execT,
    body: { slotId: 's-3', room: 'Room B-202' },
  });
  assert.equal(patch.status, 200, `patch A02 entry: ${JSON.stringify(patch.body)}`);

  const confirm = await api.post('/api/campaigns/c-2026/schedule/confirm', {
    token: execT,
  });
  assert.equal(confirm.status, 200, `confirm: ${JSON.stringify(confirm.body)}`);

  // Now check Student A's mine list
  const res = await api.get('/api/applications/mine', { token: studentAT });
  assert.equal(res.status, 200, `GET mine after confirm: ${JSON.stringify(res.body)}`);
  assert.ok(Array.isArray(res.body.items), 'body.items must be an array');

  const ids = res.body.items.map((i) => i.id).sort();
  assert.deepEqual(ids, ['A01', 'A02'], `expected A01 and A02 after confirm, got ${JSON.stringify(ids)}`);

  for (const item of res.body.items) {
    // Item keys must still be exactly the contract set
    assert.deepEqual(
      sortedKeys(item),
      CONTRACT_ITEM_KEYS,
      `item ${item.id} keys after confirm: got ${JSON.stringify(sortedKeys(item))}, want ${JSON.stringify(CONTRACT_ITEM_KEYS)}`,
    );

    // interview must be an object with exactly { start, end, room }
    assert.ok(item.interview !== null, `item ${item.id} interview must not be null after confirm`);
    assert.ok(typeof item.interview === 'object', `item ${item.id} interview must be an object`);
    assert.deepEqual(
      sortedKeys(item.interview),
      ['end', 'room', 'start'],
      `item ${item.id} interview keys: got ${JSON.stringify(sortedKeys(item.interview))}, want ["end","room","start"]`,
    );
    assert.ok(typeof item.interview.start === 'string', `item ${item.id} interview.start must be a string`);
    assert.ok(typeof item.interview.end === 'string', `item ${item.id} interview.end must be a string`);
    assert.ok(typeof item.interview.room === 'string', `item ${item.id} interview.room must be a string`);

    // result is null until publication
    assert.equal(item.result, null, `item ${item.id} result must be null before publication`);
  }
});

// ---------------------------------------------------------------------------
// Test 3 — once results are published, result is pass or fail as recorded,
//           item keys are still exactly the contract keys.
// ---------------------------------------------------------------------------

test('API once results are published each item has result pass or fail and item keys are still exactly the contract keys', async (t) => {
  const api = await seededApi(t, closedEnv);
  const execT = await tok(api, 'exec@clubflow.test', 'exec-demo');
  const studentAT = await tok(api, 'studenta@clubflow.test', 'studenta-demo');

  // Build a confirmed schedule
  const setup = await api.put('/api/campaigns/c-2026/interview-setup', {
    token: execT,
    body: setupBody,
  });
  assert.equal(setup.status, 200, `setup: ${JSON.stringify(setup.body)}`);

  for (const id of ['A01', 'A02']) {
    const d = await api.post(`/api/applications/${id}/decision`, {
      token: execT,
      body: { status: 'shortlisted' },
    });
    assert.equal(d.status, 200, `shortlist ${id}: ${JSON.stringify(d.body)}`);
  }

  const gen = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token: execT,
    body: { date: '2026-11-20', windowStart: '09:00', windowEnd: '12:00', slotDuration: 20 },
  });
  assert.equal(gen.status, 200, `generate: ${JSON.stringify(gen.body)}`);

  const a02Entry = gen.body.entries.find((e) => e.applicationId === 'A02');
  assert.ok(a02Entry, 'no A02 entry in draft');
  const patch = await api.patch(`/api/schedule/entries/${a02Entry.id}`, {
    token: execT,
    body: { slotId: 's-3', room: 'Room B-202' },
  });
  assert.equal(patch.status, 200, `patch A02 entry: ${JSON.stringify(patch.body)}`);

  const confirm = await api.post('/api/campaigns/c-2026/schedule/confirm', {
    token: execT,
  });
  assert.equal(confirm.status, 200, `confirm: ${JSON.stringify(confirm.body)}`);

  // Record results: A01 pass, A02 fail
  const r01 = await api.put('/api/applications/A01/result', {
    token: execT,
    body: { result: 'pass' },
  });
  assert.equal(r01.status, 200, `record A01 result: ${JSON.stringify(r01.body)}`);

  const r02 = await api.put('/api/applications/A02/result', {
    token: execT,
    body: { result: 'fail' },
  });
  assert.equal(r02.status, 200, `record A02 result: ${JSON.stringify(r02.body)}`);

  // Publish
  const publish = await api.post('/api/campaigns/c-2026/results/publish', { token: execT });
  assert.equal(publish.status, 200, `publish: ${JSON.stringify(publish.body)}`);

  // Now check Student A's mine list
  const res = await api.get('/api/applications/mine', { token: studentAT });
  assert.equal(res.status, 200, `GET mine after publish: ${JSON.stringify(res.body)}`);
  assert.ok(Array.isArray(res.body.items), 'body.items must be an array');

  const ids = res.body.items.map((i) => i.id).sort();
  assert.deepEqual(ids, ['A01', 'A02'], `expected A01 and A02 after publish, got ${JSON.stringify(ids)}`);

  for (const item of res.body.items) {
    // Item keys must still be exactly the contract set
    assert.deepEqual(
      sortedKeys(item),
      CONTRACT_ITEM_KEYS,
      `item ${item.id} keys after publish: got ${JSON.stringify(sortedKeys(item))}, want ${JSON.stringify(CONTRACT_ITEM_KEYS)}`,
    );

    // result must be pass or fail (not null)
    assert.ok(
      item.result === 'pass' || item.result === 'fail',
      `item ${item.id} result must be 'pass' or 'fail' after publication, got ${JSON.stringify(item.result)}`,
    );
  }

  // A01 → pass, A02 → fail (as recorded above)
  const a01 = res.body.items.find((i) => i.id === 'A01');
  const a02 = res.body.items.find((i) => i.id === 'A02');
  assert.ok(a01, 'A01 not found');
  assert.ok(a02, 'A02 not found');
  assert.equal(a01.result, 'pass', 'A01.result must be pass');
  assert.equal(a02.result, 'fail', 'A02.result must be fail');
});

// ---------------------------------------------------------------------------
// Test 4 — only an Applicant may list: Executive and Interviewer get 403,
//           no token 401; Student A gets 200; Student B's list has none of
//           Student A's ids.
// ---------------------------------------------------------------------------

test('API only an Applicant lists: Executive gets 403, Interviewer gets 403, no token gets 401, Student A gets 200, Student B list has none of Student A ids', async (t) => {
  const api = await seededApi(t, openEnv);
  const execT = await tok(api, 'exec@clubflow.test', 'exec-demo');
  const intContentT = await tok(api, 'int-content@clubflow.test', 'int-content-demo');
  const studentAT = await tok(api, 'studenta@clubflow.test', 'studenta-demo');
  const studentBT = await tok(api, 'studentb@clubflow.test', 'studentb-demo');

  // No token → 401
  const noToken = await api.get('/api/applications/mine');
  assert.equal(noToken.status, 401, `no token: expected 401, got ${noToken.status}`);
  assert.equal(noToken.body.error?.code, 'UNAUTHENTICATED', `no token error code: ${JSON.stringify(noToken.body)}`);

  // Executive → 403
  const execRes = await api.get('/api/applications/mine', { token: execT });
  assert.equal(execRes.status, 403, `exec: expected 403, got ${execRes.status}`);
  assert.equal(execRes.body.error?.code, 'FORBIDDEN', `exec error code: ${JSON.stringify(execRes.body)}`);

  // Interviewer → 403
  const intRes = await api.get('/api/applications/mine', { token: intContentT });
  assert.equal(intRes.status, 403, `int-content: expected 403, got ${intRes.status}`);
  assert.equal(intRes.body.error?.code, 'FORBIDDEN', `int-content error code: ${JSON.stringify(intRes.body)}`);

  // Student A → 200
  const studentARes = await api.get('/api/applications/mine', { token: studentAT });
  assert.equal(studentARes.status, 200, `studentA: ${JSON.stringify(studentARes.body)}`);
  assert.ok(Array.isArray(studentARes.body.items), 'studentA body.items must be an array');

  // Student B's list has none of Student A's ids
  const studentBRes = await api.get('/api/applications/mine', { token: studentBT });
  assert.equal(studentBRes.status, 200, `studentB: ${JSON.stringify(studentBRes.body)}`);
  assert.ok(Array.isArray(studentBRes.body.items), 'studentB body.items must be an array');

  const studentAIds = new Set(studentARes.body.items.map((i) => i.id));
  for (const item of studentBRes.body.items) {
    assert.ok(
      !studentAIds.has(item.id),
      `Student B's list contains Student A's application id ${item.id}`,
    );
  }
});
