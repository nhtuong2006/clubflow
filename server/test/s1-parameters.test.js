import assert from 'node:assert/strict';
import test from 'node:test';
import { Client } from 'pg';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';

const baseEnvironment = { DATABASE_URL: process.env.DATABASE_URL, JWT_SECRET: 'test-jwt-secret', CORS_ORIGIN: 'http://localhost:5173' };
const attacks = ["' OR '1'='1", "'; DROP TABLE users; --"];
const accounts = { executive: { email: 'exec@clubflow.test', password: 'exec-demo' }, student: { email: 'studenta@clubflow.test', password: 'studenta-demo' } };

async function seededApi(t, today = '2026-11-18') {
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
  const response = await api.post('/api/auth/login', { body: account });
  assert.equal(response.status, 200);
  return response.body.token;
}

function path(base, query) {
  const search = new URLSearchParams(query);
  return `${base}?${search}`;
}
function pdf() {
  return new TextEncoder().encode('%PDF-1.7\napplication cv');
}

async function tablesExist(env) {
  const client = new Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query("SELECT to_regclass('public.users') AS users, to_regclass('public.applications') AS applications")).rows[0];
  } finally {
    await client.end();
  }
}

test('S1 list and export q and positionId SQL text return no matches and leave tables intact', async (t) => {
  const { api, env } = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  for (const field of ['q', 'positionId'])
    for (const attack of attacks) {
      for (const base of ['/api/applications', '/api/applications/export']) {
        const response = await api.get(path(base, { [field]: attack }), { token: executive });
        assert.equal(response.status, 200);
        if (base.endsWith('applications')) assert.equal(response.body.total, 0);
        else assert.equal(response.body.trim().split('\n').length, 1);
      }
    }
  const normal = await api.get('/api/applications?q=Student%20A', { token: executive });
  assert.equal(normal.status, 200);
  assert.ok(normal.body.items.some(({ id }) => id === 'A01'));
  assert.ok(normal.body.items.some(({ id }) => id === 'A02'));
  assert.deepEqual(await tablesExist(env), { users: 'users', applications: 'applications' });
  assert.equal((await api.get('/api/applications', { token: executive })).body.total, 24);
});

test('S1 invalid filter, sort, and pagination SQL text is validation, not data', async (t) => {
  const { api, env } = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  for (const field of ['status', 'sortBy', 'sortDir', 'page', 'limit'])
    for (const attack of attacks) {
      const response = await api.get(path('/api/applications', { [field]: attack }), { token: executive });
      assert.equal(response.status, 400);
      assert.equal(response.body.error.code, 'VALIDATION');
    }
  assert.deepEqual(await tablesExist(env), { users: 'users', applications: 'applications' });
  assert.equal((await api.get('/api/applications', { token: executive })).body.total, 24);
});

test('S1 URL-encoded SQL text in application id paths is never an application or server error', async (t) => {
  const { api, env } = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  for (const attack of attacks) {
    const id = encodeURIComponent(attack);
    for (const [method, suffix, body] of [
      ['get', '', undefined],
      ['get', '/cv', undefined],
      ['post', '/note', { note: 'x' }],
      ['post', '/decision', { status: 'shortlisted' }]
    ]) {
      const response = await api[method](`/api/applications/${id}${suffix}`, { token: executive, body });
      assert.equal(response.status, 404);
    }
  }
  assert.equal((await api.get('/api/applications/A01', { token: executive })).status, 200);
  assert.deepEqual(await tablesExist(env), { users: 'users', applications: 'applications' });
  assert.equal((await api.get('/api/applications', { token: executive })).body.total, 24);
});

test('S1 SQL text in application form fields and notes is plain data or validation only', async (t) => {
  // This application-form test uses an open campaign date; 2026-11-18 would return the documented 409 closed-campaign response.
  const { api, env } = await seededApi(t, '2026-11-10');
  const executive = await tokenFor(api, accounts.executive);
  const student = await tokenFor(api, accounts.student);
  for (const attack of attacks) {
    const created = await api.upload('/api/applications', {
      token: student,
      fields: {
        campaignId: 'c-2026',
        positionId: 'p-events',
        studentId: attack,
        studentEmail: attack,
        phone: attack,
        statement: attack,
        availability: '["s-1"]'
      },
      file: { name: 'cv.pdf', type: 'application/pdf', bytes: pdf() }
    });
    assert.ok([201, 400].includes(created.status));
    assert.notEqual(created.status, 500);
    const note = await api.post('/api/applications/A01/note', { token: executive, body: { note: attack } });
    assert.equal(note.status, 200);
    assert.equal(note.body.note, attack);
  }
  assert.deepEqual(await tablesExist(env), { users: 'users', applications: 'applications' });
  const stats = await api.get('/api/applications/stats', { token: executive });
  assert.equal(stats.status, 200);
  assert.equal(stats.body.total, 24);
  const applications = await api.get('/api/applications', { token: executive });
  assert.equal(applications.status, 200);
  assert.equal(applications.body.total, 24);
});
