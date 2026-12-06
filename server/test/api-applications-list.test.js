import assert from 'node:assert/strict';
import test from 'node:test';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';

const environment = {
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: 'test-jwt-secret',
  APP_TODAY: '2026-11-18',
  CORS_ORIGIN: 'http://localhost:5173'
};
const accounts = {
  executive: { email: 'exec@clubflow.test', password: 'exec-demo' },
  student: { email: 'studenta@clubflow.test', password: 'studenta-demo' },
  interviewer: { email: 'int-content@clubflow.test', password: 'int-content-demo' }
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
  const response = await api.post('/api/auth/login', { body: account });
  assert.equal(response.status, 200);
  return response.body.token;
}

async function list(api, token, query = {}) {
  const search = new URLSearchParams(query);
  return api.get(`/api/applications${search.size ? `?${search}` : ''}`, { token });
}

test('API Executive lists the first page, defaults, and summary objects', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  const firstPage = await list(api, executive, { page: '1', limit: '2' });
  assert.equal(firstPage.status, 200);
  assert.deepEqual(
    firstPage.body.items.map(({ id }) => id),
    ['A01', 'A02']
  );
  assert.deepEqual(firstPage.body.summary, { submitted: 2, shortlisted: 0, rejected: 22 });
  assert.equal(firstPage.body.total, 24);
  for (const item of firstPage.body.items) {
    for (const field of ['statement', 'availability', 'note', 'interview', 'result']) assert.equal(field in item, false);
  }
  const defaults = await list(api, executive);
  assert.equal(defaults.status, 200);
  assert.equal(defaults.body.items.length, 10);
  const thirdPage = await list(api, executive, { page: '3', limit: '10' });
  assert.equal(thirdPage.status, 200);
  assert.equal(thirdPage.body.items.length, 4);
});

test('API list filters by position, status, and search text', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  const design = await list(api, executive, { positionId: 'p-design', page: '1', limit: '10' });
  assert.equal(design.status, 200);
  assert.deepEqual(
    design.body.items.map(({ id }) => id),
    ['A05', 'A09', 'A14', 'A20']
  );
  assert.equal(design.body.total, 4);
  assert.deepEqual(design.body.summary, { submitted: 0, shortlisted: 0, rejected: 4 });
  assert.equal((await api.post('/api/applications/A01/decision', { token: executive, body: { status: 'shortlisted' } })).status, 200);
  const shortlisted = await list(api, executive, { status: 'shortlisted' });
  assert.equal(shortlisted.status, 200);
  assert.deepEqual(
    shortlisted.body.items.map(({ id }) => id),
    ['A01']
  );
  assert.deepEqual(shortlisted.body.summary, { submitted: 0, shortlisted: 1, rejected: 0 });
  const nobody = await list(api, executive, { q: 'nobody', page: '1', limit: '10' });
  assert.equal(nobody.status, 200);
  assert.deepEqual(nobody.body.items, []);
  assert.equal(nobody.body.total, 0);
  const studentA = await list(api, executive, { q: 'Student A' });
  assert.equal(studentA.status, 200);
  assert.ok(studentA.body.items.some(({ id }) => id === 'A01'));
  assert.ok(studentA.body.items.some(({ id }) => id === 'A02'));
  assert.ok(studentA.body.items.every(({ applicantName }) => applicantName.includes('Student A')));
});

test('API list sorting follows the requested or default key', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  const ascending = await list(api, executive, { sortBy: 'applicantName', sortDir: 'asc', limit: '50' });
  const descending = await list(api, executive, { sortBy: 'applicantName', sortDir: 'desc', limit: '50' });
  assert.equal(ascending.status, 200);
  assert.equal(descending.status, 200);
  assert.deepEqual(
    descending.body.items.map(({ applicantName }) => applicantName),
    [...ascending.body.items.map(({ applicantName }) => applicantName)].reverse()
  );
  const positions = await list(api, executive, { sortBy: 'positionTitle', sortDir: 'asc', limit: '50' });
  assert.equal(positions.status, 200);
  assert.deepEqual(
    positions.body.items.map(({ positionTitle }) => positionTitle),
    [...positions.body.items.map(({ positionTitle }) => positionTitle)].sort()
  );
  const defaults = await list(api, executive, { limit: '50' });
  assert.equal(defaults.status, 200);
  assert.equal(defaults.body.items[0].id, 'A01');
  assert.equal(defaults.body.items[1].id, 'A02');
});

test('API list rejects invalid query values and accepts valid ones', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  for (const [field, value] of [
    ['status', 'abc'],
    ['sortBy', 'password'],
    ['sortDir', 'sideways'],
    ['page', '0'],
    ['page', 'abc'],
    ['limit', '0'],
    ['limit', '51'],
    ['limit', 'abc']
  ]) {
    const refused = await list(api, executive, { [field]: value });
    assert.equal(refused.status, 400);
    assert.equal(refused.body.error.code, 'VALIDATION');
    assert.equal(typeof refused.body.error.fields[field], 'string');
  }
  assert.equal((await list(api, executive, { status: 'submitted', sortBy: 'submittedAt', sortDir: 'asc', page: '1', limit: '10' })).status, 200);
});

test('API only the Executive may list applications', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  const student = await tokenFor(api, accounts.student);
  const interviewer = await tokenFor(api, accounts.interviewer);
  for (const token of [student, interviewer, undefined]) {
    const refused = await list(api, token);
    assert.equal(refused.status, token ? 403 : 401);
  }
  assert.equal((await list(api, executive)).status, 200);
});
