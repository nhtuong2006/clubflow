import assert from 'node:assert/strict';
import test from 'node:test';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';

const baseEnvironment = {
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: 'test-jwt-secret',
  CORS_ORIGIN: 'http://localhost:5173',
};

const accounts = {
  executive: { email: 'exec@clubflow.test', password: 'exec-demo' },
  student: { email: 'studenta@clubflow.test', password: 'studenta-demo' },
  interviewer: { email: 'int-content@clubflow.test', password: 'int-content-demo' },
};

async function seededApi(t, today = '2026-11-10') {
  const env = { ...baseEnvironment, APP_TODAY: today };
  t.after(await lockDb({ env }));
  await resetDb({ env });
  const seeded = await runSeed({ env });
  assert.equal(seeded.code, 0, seeded.output);
  const api = await startApi({ env });
  t.after(() => api.stop());
  return { api, env };
}

async function tokenFor(api, account) {
  const signedIn = await api.post('/api/auth/login', { body: account });
  assert.equal(signedIn.status, 200);
  return signedIn.body.token;
}

function pdf(bytes = 1024 * 1024) {
  const contents = new Uint8Array(bytes);
  contents.set(new TextEncoder().encode('%PDF-1.7\n'));
  return contents;
}

function fields(overrides = {}) {
  return {
    campaignId: 'c-2026',
    positionId: 'p-events',
    studentId: '24127000',
    studentEmail: 'studenta@clubflow.test',
    phone: '0901234567',
    statement: 'I am passionate about event operations and would love to contribute to campus life logistics.',
    availability: '["s-1","s-3"]',
    ...overrides,
  };
}

async function apply(api, token, overrides = {}, bytes) {
  return api.upload('/api/applications', {
    token,
    fields: fields(overrides),
    file: { name: 'cv.pdf', type: 'application/pdf', bytes: pdf(bytes) },
  });
}

async function stats(api, token) {
  const response = await api.get('/api/applications/stats', { token });
  assert.equal(response.status, 200);
  return response.body;
}

test('R2 an Applicant creates A25, sees it in mine, and increments Executive stats', async (t) => {
  const { api } = await seededApi(t);
  const student = await tokenFor(api, accounts.student);
  const executive = await tokenFor(api, accounts.executive);

  const created = await apply(api, student);
  assert.equal(created.status, 201);
  assert.equal(created.body.id, 'A25');
  assert.equal(created.body.status, 'submitted');
  assert.deepEqual(created.body.availability, ['s-1', 's-3']);
  assert.equal('note' in created.body, false);

  const mine = await api.get('/api/applications/mine', { token: student });
  assert.equal(mine.status, 200);
  assert.ok(mine.body.items.some((application) => application.id === 'A25'));
  assert.equal((await stats(api, executive)).total, 25);
});

test('R2 invalid application fields return validation errors and leave stats unchanged', async (t) => {
  const { api } = await seededApi(t);
  const student = await tokenFor(api, accounts.student);
  const executive = await tokenFor(api, accounts.executive);
  const invalidCases = [
    ['studentId', { studentId: '' }],
    ['studentId', { studentId: 'x'.repeat(21) }],
    ['studentEmail', { studentEmail: 'not-an-email' }],
    ['phone', { phone: '' }],
    ['phone', { phone: 'x'.repeat(21) }],
    ['statement', { statement: Array(301).fill('word').join(' ') }],
    ['availability', { availability: 'not-json' }],
    ['availability', { availability: '[]' }],
    ['availability', { availability: '["s-unknown"]' }],
    ['positionId', { positionId: 'p-unknown' }],
    ['campaignId', { campaignId: 'c-unknown' }],
  ];

  for (const [field, overrides] of invalidCases) {
    const refused = await apply(api, student, overrides);
    assert.equal(refused.status, 400);
    assert.equal(refused.body.error.code, 'VALIDATION');
    assert.equal(typeof refused.body.error.fields[field], 'string');
    assert.equal((await stats(api, executive)).total, 24);
  }

  const accepted = await apply(api, student, { statement: Array(300).fill('word').join(' ') });
  assert.equal(accepted.status, 201);
  assert.equal(accepted.body.id, 'A25');
});

test('R2 rejects an oversized PDF without storing it and accepts a one-megabyte PDF', async (t) => {
  const { api } = await seededApi(t);
  const student = await tokenFor(api, accounts.student);
  const executive = await tokenFor(api, accounts.executive);

  const refused = await apply(api, student, {}, (5 * 1024 * 1024) + 1);
  assert.equal(refused.status, 400);
  assert.equal(refused.body.error.code, 'VALIDATION');
  assert.equal(typeof refused.body.error.fields.cv, 'string');
  assert.equal((await stats(api, executive)).total, 24);

  const accepted = await apply(api, student, {}, 1024 * 1024);
  assert.equal(accepted.status, 201);
  assert.equal(accepted.body.id, 'A25');
});

test('R2 a closed campaign refuses applications while the same request succeeds when open', async (t) => {
  const { api: closedApi, env } = await seededApi(t, '2026-11-18');
  const closedStudent = await tokenFor(closedApi, accounts.student);
  const executive = await tokenFor(closedApi, accounts.executive);
  const refused = await apply(closedApi, closedStudent);
  assert.equal(refused.status, 409);
  assert.equal(refused.body.error.code, 'CONFLICT');
  assert.equal(refused.body.error.message, 'This campaign is no longer accepting applications.');
  assert.equal((await stats(closedApi, executive)).total, 24);
  await closedApi.stop();

  const openApi = await startApi({ env: { ...env, APP_TODAY: '2026-11-10' } });
  t.after(() => openApi.stop());
  const openStudent = await tokenFor(openApi, accounts.student);
  const accepted = await apply(openApi, openStudent);
  assert.equal(accepted.status, 201);
  assert.equal(accepted.body.id, 'A25');
});

test('R2 only an Applicant may apply', async (t) => {
  const { api } = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  const interviewer = await tokenFor(api, accounts.interviewer);
  const student = await tokenFor(api, accounts.student);

  for (const token of [executive, interviewer, undefined]) {
    const refused = await apply(api, token);
    assert.equal(refused.status, token ? 403 : 401);
    assert.equal((await stats(api, executive)).total, 24);
  }

  const accepted = await apply(api, student);
  assert.equal(accepted.status, 201);
  assert.equal(accepted.body.id, 'A25');
});
