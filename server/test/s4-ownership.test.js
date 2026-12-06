import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';
import { signIn } from './sign-in.js';

const baseEnv = { DATABASE_URL: process.env.DATABASE_URL, JWT_SECRET: 'test-jwt-secret', APP_TODAY: '2026-11-18', CORS_ORIGIN: 'http://localhost:5173' };
const noteText = 'Strong copywriting portfolio; references confirmed.';

function textOf(response) {
  return Buffer.isBuffer(response.body) ? response.body.toString('utf8') : JSON.stringify(response.body);
}
function bodyOf(response) {
  return Buffer.isBuffer(response.body) ? JSON.parse(response.body.toString('utf8')) : response.body;
}
function assertNoNote(response) {
  assert.equal(textOf(response).includes(noteText), false, `note leaked: ${textOf(response)}`);
}

async function seededApi(t) {
  const uploadDirectory = await mkdtemp(join(tmpdir(), 'clubflow-s4-upload-'));
  const env = { ...baseEnv, UPLOAD_DIR: uploadDirectory };
  t.after(await lockDb({ env }));
  t.after(() => rm(uploadDirectory, { recursive: true, force: true }));
  await resetDb({ env });
  const seeded = await runSeed({ env });
  assert.equal(seeded.code, 0, seeded.output);
  const api = await startApi({ env });
  t.after(() => api.stop());
  return api;
}

async function token(api, email, password) {
  const response = await signIn(api, email, password);
  assert.equal(response.status, 200, `sign-in failed for ${email}: ${JSON.stringify(response.body)}`);
  return response.body.token;
}

const setup = {
  slotDuration: 20,
  slots: [
    { start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' },
    { start: '2026-11-20T09:20:00+07:00', end: '2026-11-20T09:40:00+07:00' },
    { start: '2026-11-20T09:40:00+07:00', end: '2026-11-20T10:00:00+07:00' }
  ],
  rooms: ['Room A-101', 'Room B-202'],
  interviewers: [
    { userId: 'u-int-content', positions: ['p-content', 'p-design', 'p-events'], availableSlots: ['s-1', 's-2'] },
    { userId: 'u-int-comms', positions: ['p-communications'], availableSlots: ['s-1', 's-2', 's-3'] }
  ]
};

async function confirmedSchedule(api, executive) {
  assert.equal((await api.put('/api/campaigns/c-2026/interview-setup', { token: executive, body: setup })).status, 200);
  for (const id of ['A01', 'A02']) assert.equal((await api.post(`/api/applications/${id}/decision`, { token: executive, body: { status: 'shortlisted' } })).status, 200);
  const generated = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token: executive,
    body: { date: '2026-11-20', windowStart: '09:00', windowEnd: '12:00', slotDuration: 20 }
  });
  assert.equal(generated.status, 200);
  const a02 = generated.body.entries.find((entry) => entry.applicationId === 'A02');
  assert.ok(a02);
  assert.equal((await api.patch(`/api/schedule/entries/${a02.id}`, { token: executive, body: { slotId: 's-3', room: 'Room B-202' } })).status, 200);
  assert.equal((await api.post('/api/campaigns/c-2026/schedule/confirm', { token: executive })).status, 200);
}

test('S4 studentB cannot read Student A application or CV while its owner and Executive can', async (t) => {
  const api = await seededApi(t);
  const studentA = await token(api, 'studenta@clubflow.test', 'studenta-demo');
  const studentB = await token(api, 'studentb@clubflow.test', 'studentb-demo');
  const executive = await token(api, 'exec@clubflow.test', 'exec-demo');
  for (const path of ['/api/applications/A01', '/api/applications/A01/cv']) {
    const refused = await api.get(path, { token: studentB, raw: true });
    assert.equal(refused.status, 403);
    assertNoNote(refused);
    const owner = await api.get(path, { token: studentA, raw: true });
    assert.equal(owner.status, 200);
    assertNoNote(owner);
    assert.equal((await api.get(path, { token: executive })).status, 200);
  }
});

test('S4 anonymous callers cannot read or act on A01 while the Executive can read it and its CV', async (t) => {
  const api = await seededApi(t);
  const executive = await token(api, 'exec@clubflow.test', 'exec-demo');
  for (const [method, path, body] of [
    ['get', '/api/applications/A01'],
    ['get', '/api/applications/A01/cv'],
    ['post', '/api/applications/A01/note', { note: 'x' }],
    ['post', '/api/applications/A01/decision', { status: 'rejected' }]
  ]) {
    const refused = await api[method](path, { body, raw: true });
    assert.equal(refused.status, 401);
    assertNoNote(refused);
  }
  assert.equal((await api.get('/api/applications/A01', { token: executive })).status, 200);
  assert.equal((await api.get('/api/applications/A01/cv', { token: executive })).status, 200);
});

test('S4 applicants and interviewers cannot perform Executive application or schedule actions', async (t) => {
  const api = await seededApi(t);
  const studentA = await token(api, 'studenta@clubflow.test', 'studenta-demo');
  const interviewer = await token(api, 'int-content@clubflow.test', 'int-content-demo');
  const executive = await token(api, 'exec@clubflow.test', 'exec-demo');
  const actions = [
    ['post', '/api/applications/A01/note', { note: 'x' }],
    ['post', '/api/applications/A01/decision', { status: 'shortlisted' }],
    ['get', '/api/applications'],
    ['post', '/api/campaigns/c-2026/schedule/confirm']
  ];
  for (const actor of [studentA, interviewer])
    for (const [method, path, body] of actions) {
      const refused = await api[method](path, { token: actor, body, raw: true });
      assert.equal(refused.status, 403, `${method} ${path}`);
      assertNoNote(refused);
    }
  assert.equal((await api.post('/api/applications/A01/note', { token: executive, body: { note: noteText } })).status, 200);
  assert.equal((await api.post('/api/applications/A01/decision', { token: executive, body: { status: 'shortlisted' } })).status, 200);
});

test('S4 application mine lists only the caller’s applications', async (t) => {
  const api = await seededApi(t);
  const studentA = await token(api, 'studenta@clubflow.test', 'studenta-demo');
  const studentB = await token(api, 'studentb@clubflow.test', 'studentb-demo');
  const mineA = await api.get('/api/applications/mine', { token: studentA, raw: true });
  assert.equal(mineA.status, 200);
  assertNoNote(mineA);
  const studentAItemIds = new Set(bodyOf(mineA).items.map((item) => item.id));
  assert.ok(studentAItemIds.has('A01') && studentAItemIds.has('A02'));
  const mineB = await api.get('/api/applications/mine', { token: studentB, raw: true });
  assert.equal(mineB.status, 200);
  assertNoNote(mineB);
  const studentAIds = new Set(bodyOf(mineA).items.map((item) => item.id));
  assert.ok(bodyOf(mineB).items.every((item) => !studentAIds.has(item.id)));
});

test('S4 application details hide screening fields from the applicant and assigned interviewer', async (t) => {
  const api = await seededApi(t);
  const executive = await token(api, 'exec@clubflow.test', 'exec-demo');
  const studentA = await token(api, 'studenta@clubflow.test', 'studenta-demo');
  const interviewer = await token(api, 'int-content@clubflow.test', 'int-content-demo');
  const applicant = await api.get('/api/applications/A01', { token: studentA, raw: true });
  assert.equal(applicant.status, 200);
  assertNoNote(applicant);
  assert.equal('note' in bodyOf(applicant), false);
  await confirmedSchedule(api, executive);
  const assigned = await api.get('/api/applications/A01', { token: interviewer, raw: true });
  assert.equal(assigned.status, 200);
  assertNoNote(assigned);
  for (const field of ['note', 'studentEmail', 'phone', 'availability', 'result']) assert.equal(field in bodyOf(assigned), false);
  for (const field of ['id', 'campaignId', 'positionId', 'positionTitle', 'applicantId', 'applicantName', 'studentId', 'statement', 'submittedAt', 'status', 'interview'])
    assert.equal(field in bodyOf(assigned), true);
  const executiveView = await api.get('/api/applications/A01', { token: executive });
  assert.equal(executiveView.status, 200);
  assert.equal(executiveView.body.note, noteText);
});

test('S4 seeded CVs are PDFs with the contract download header and unknown or SQL-text ids are not found', async (t) => {
  const api = await seededApi(t);
  const studentA = await token(api, 'studenta@clubflow.test', 'studenta-demo');
  const executive = await token(api, 'exec@clubflow.test', 'exec-demo');
  const cv = await api.get('/api/applications/A01/cv', { token: studentA, raw: true });
  assert.equal(cv.status, 200);
  assertNoNote(cv);
  assert.ok(cv.headers['content-type'].startsWith('application/pdf'));
  assert.ok(cv.body.subarray(0, 5).equals(Buffer.from('%PDF-')));
  assert.equal(cv.headers['content-disposition'], 'attachment; filename="cv-A01.pdf"');
  assert.equal((await api.get('/api/applications/A01/cv', { token: executive })).status, 200);
  for (const id of ['A99', encodeURIComponent("' OR '1'='1")]) {
    const missing = await api.get(`/api/applications/${id}/cv`, { token: executive });
    assert.equal(missing.status, 404);
  }
});
