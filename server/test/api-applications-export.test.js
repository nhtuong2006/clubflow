import assert from 'node:assert/strict';
import test from 'node:test';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';

const baseEnvironment = { DATABASE_URL: process.env.DATABASE_URL, JWT_SECRET: 'test-jwt-secret', CORS_ORIGIN: 'http://localhost:5173' };
const accounts = {
  executive: { email: 'exec@clubflow.test', password: 'exec-demo' },
  student: { email: 'studenta@clubflow.test', password: 'studenta-demo' }
};

async function seededApi(t, today = '2026-11-18') {
  const env = { ...baseEnvironment, APP_TODAY: today };
  t.after(await lockDb({ env }));
  await resetDb({ env });
  const seeded = await runSeed({ env });
  assert.equal(seeded.code, 0, seeded.output);
  const api = await startApi({ env });
  t.after(() => api.stop());
  return api;
}

async function tokenFor(api, account) {
  const response = await api.post('/api/auth/login', { body: account });
  assert.equal(response.status, 200);
  return response.body.token;
}

function pdf() {
  return new TextEncoder().encode('%PDF-1.7\napplication cv');
}

async function apply(api, token, studentId) {
  return api.upload('/api/applications', {
    token,
    fields: {
      campaignId: 'c-2026',
      positionId: 'p-events',
      studentId,
      studentEmail: 'studenta@clubflow.test',
      phone: '0901234567',
      statement: 'I am passionate about event operations and would love to contribute to campus life logistics.',
      availability: '["s-1"]'
    },
    file: { name: 'cv.pdf', type: 'application/pdf', bytes: pdf() }
  });
}

async function exported(api, token, query = {}) {
  const search = new URLSearchParams(query);
  return api.get(`/api/applications/export${search.size ? `?${search}` : ''}`, { token });
}

test('API Executive exports all application rows and contract filters', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  const all = await exported(api, executive);
  assert.equal(all.status, 200);
  assert.ok(all.headers['content-type'].startsWith('text/csv'));
  const lines = all.body.trim().split('\n');
  assert.equal(lines[0], 'id,positionTitle,applicantName,studentId,studentEmail,phone,submittedAt,status');
  assert.equal(lines.length, 25);
  assert.equal(all.body.includes('Strong copywriting portfolio'), false);
  const design = await exported(api, executive, { positionId: 'p-design' });
  assert.equal(design.status, 200);
  assert.equal(design.body.trim().split('\n').length, 5);
  const submitted = await exported(api, executive, { status: 'submitted' });
  assert.equal(submitted.status, 200);
  assert.equal(submitted.body.trim().split('\n').length, 3);
});

test('API export validates status and is Executive-only', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  const student = await tokenFor(api, accounts.student);
  const invalid = await exported(api, executive, { status: 'abc' });
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.error.code, 'VALIDATION');
  assert.equal(typeof invalid.body.error.fields.status, 'string');
  assert.equal((await exported(api, student)).status, 403);
  assert.equal((await exported(api, undefined)).status, 401);
  assert.equal((await exported(api, executive)).status, 200);
});

test('API export escapes a comma and quote in Student A p-events application data', async (t) => {
  // This application test uses an open campaign date; 2026-11-18 would return the documented 409 closed-campaign response.
  const api = await seededApi(t, '2026-11-10');
  const student = await tokenFor(api, accounts.student);
  const executive = await tokenFor(api, accounts.executive);
  const created = await apply(api, student, 'a,b"c');
  assert.equal(created.status, 201);
  const csv = await exported(api, executive);
  assert.equal(csv.status, 200);
  assert.ok(csv.body.includes('"a,b""c"'));
  assert.equal(csv.body.trim().split('\n').length, 26);
});
