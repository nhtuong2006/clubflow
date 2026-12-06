import assert from 'node:assert/strict';
import test from 'node:test';
import { Client } from 'pg';
import { confirmedResultsState, recordAll } from './results-state.js';

const attacks = ["' OR '1'='1", "'; DROP TABLE users; --"];

async function tables(env) {
  const client = new Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query("SELECT to_regclass('public.users') AS users, to_regclass('public.applications') AS applications")).rows[0];
  } finally {
    await client.end();
  }
}

test('S4 only the Executive may record or publish results', async (t) => {
  const { api, executive, studentA, studentB, interviewer } = await confirmedResultsState(t);
  for (const actor of [studentA, studentB, interviewer, undefined]) {
    assert.equal((await api.put('/api/applications/A01/result', { token: actor, body: { result: 'pass' } })).status, actor ? 403 : 401);
    assert.equal((await api.post('/api/campaigns/c-2026/results/publish', { token: actor })).status, actor ? 403 : 401);
  }
  assert.equal((await api.put('/api/applications/A01/result', { token: executive, body: { result: 'pass' } })).status, 200);
  assert.equal((await api.put('/api/applications/A02/result', { token: executive, body: { result: 'fail' } })).status, 200);
  assert.equal((await api.put('/api/applications/A25/result', { token: executive, body: { result: 'pass' } })).status, 200);
  assert.equal((await api.post('/api/campaigns/c-2026/results/publish', { token: executive })).status, 200);
});

test('S4 Student B notifications never disclose Student A results', async (t) => {
  const { api, executive, studentB } = await confirmedResultsState(t);
  await recordAll(api, executive);
  assert.equal((await api.post('/api/campaigns/c-2026/results/publish', { token: executive })).status, 200);
  const studentBNotifications = await api.get('/api/notifications', { token: studentB });
  assert.equal(studentBNotifications.status, 200);
  const text = JSON.stringify(studentBNotifications.body);
  assert.equal(text.includes('Your result for Content Team Specialist is Pass.'), false);
  assert.equal(
    studentBNotifications.body.items.some((item) => ['A01', 'A02', 'A25'].includes(item.applicationId)),
    false
  );
});

test('S1 SQL text in result routes is data only and leaves the 25-application state intact', async (t) => {
  const { api, executive } = await confirmedResultsState(t);
  for (const attack of attacks) {
    const encoded = encodeURIComponent(attack);
    assert.equal((await api.put(`/api/applications/${encoded}/result`, { token: executive, body: { result: 'pass' } })).status, 404);
    assert.equal((await api.post(`/api/campaigns/${encoded}/results/publish`, { token: executive })).status, 404);
    const invalid = await api.put('/api/applications/A01/result', { token: executive, body: { result: attack } });
    assert.equal(invalid.status, 400);
    assert.equal(invalid.body.error.code, 'VALIDATION');
  }
  assert.deepEqual(await tables({ DATABASE_URL: process.env.DATABASE_URL }), { users: 'users', applications: 'applications' });
  const listed = await api.get('/api/applications', { token: executive });
  assert.equal(listed.status, 200);
  assert.equal(listed.body.total, 25);
});
