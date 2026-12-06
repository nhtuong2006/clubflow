import assert from 'node:assert/strict';
import test from 'node:test';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';

const environment = {
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: 'test-jwt-secret',
  APP_TODAY: '2026-11-10',
  CORS_ORIGIN: 'http://localhost:5173'
};

const accounts = {
  executive: { email: 'exec@clubflow.test', password: 'exec-demo' },
  studentA: { email: 'studenta@clubflow.test', password: 'studenta-demo' },
  studentB: { email: 'studentb@clubflow.test', password: 'studentb-demo' }
};

async function seededApi(t) {
  t.after(await lockDb({ env: environment }));
  await resetDb({ env: environment });
  const seeded = await runSeed({ env: environment });
  assert.equal(seeded.code, 0, seeded.output);
  const api = await startApi({ env: environment });
  t.after(() => api.stop());
  return api;
}

async function tokenFor(api, account) {
  const signedIn = await api.post('/api/auth/login', { body: account });
  assert.equal(signedIn.status, 200);
  return signedIn.body.token;
}

function pdf() {
  return new TextEncoder().encode('%PDF-1.7\napplication cv');
}

async function apply(api, token, positionId) {
  return api.upload('/api/applications', {
    token,
    fields: {
      campaignId: 'c-2026',
      positionId,
      studentId: '24127000',
      studentEmail: 'student@clubflow.test',
      phone: '0901234567',
      statement: 'I would like to contribute to the club.',
      availability: '["s-1"]'
    },
    file: { name: 'cv.pdf', type: 'application/pdf', bytes: pdf() }
  });
}

async function total(api, token) {
  const response = await api.get('/api/applications/stats', { token });
  assert.equal(response.status, 200);
  return response.body.total;
}

function assertDuplicate(response, existingId) {
  assert.equal(response.status, 409);
  assert.equal(response.body.error.code, 'CONFLICT');
  assert.equal(response.body.error.existingId, existingId);
}

test('R3 Student A may add another position but not duplicate A01 or A02', async (t) => {
  const api = await seededApi(t);
  const student = await tokenFor(api, accounts.studentA);
  const executive = await tokenFor(api, accounts.executive);

  assertDuplicate(await apply(api, student, 'p-content'), 'A01');
  assertDuplicate(await apply(api, student, 'p-communications'), 'A02');
  assert.equal(await total(api, executive), 24);
  const accepted = await apply(api, student, 'p-events');
  assert.equal(accepted.status, 201);
  assert.equal(await total(api, executive), 25);
});

test('R3 duplicate checks are per applicant', async (t) => {
  const api = await seededApi(t);
  const student = await tokenFor(api, accounts.studentB);

  assertDuplicate(await apply(api, student, 'p-design'), 'A05');
  const accepted = await apply(api, student, 'p-content');
  assert.equal(accepted.status, 201);
});

test('R3 simultaneous duplicate submissions create exactly one application', async (t) => {
  const api = await seededApi(t);
  const student = await tokenFor(api, accounts.studentA);
  const executive = await tokenFor(api, accounts.executive);

  const responses = await Promise.all([apply(api, student, 'p-events'), apply(api, student, 'p-events')]);
  assert.equal(responses.filter((response) => response.status === 201).length, 1);
  assert.equal(responses.filter((response) => response.status === 409).length, 1);
  assert.equal(await total(api, executive), 25);
});
