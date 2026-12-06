import assert from 'node:assert/strict';
import test from 'node:test';
import { Client } from 'pg';
import { confirmedResultsState, recordAll } from './results-state.js';

const attacks = ["' OR '1'='1", "'; DROP TABLE users; --"];

async function publishedNotifications(t) {
  const state = await confirmedResultsState(t);
  await recordAll(state.api, state.executive);
  const published = await state.api.post('/api/campaigns/c-2026/results/publish', { token: state.executive });
  assert.equal(published.status, 200);
  const notifications = await state.api.get('/api/notifications', { token: state.studentA });
  assert.equal(notifications.status, 200);
  return { ...state, notifications: notifications.body.items };
}

async function tables() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query("SELECT to_regclass('public.users') AS users, to_regclass('public.applications') AS applications")).rows[0];
  } finally {
    await client.end();
  }
}

test('B5 an Applicant marks one published notification as read idempotently', async (t) => {
  const { api, studentA, notifications } = await publishedNotifications(t);
  assert.equal(notifications.length, 3);
  for (const notification of notifications) assert.equal(notification.read, false);
  const first = notifications[0];

  const marked = await api.patch(`/api/notifications/${encodeURIComponent(first.id)}/read`, { token: studentA });
  assert.equal(marked.status, 200);
  assert.deepEqual(marked.body, { ...first, read: true });

  const listed = await api.get('/api/notifications', { token: studentA });
  assert.equal(listed.status, 200);
  assert.deepEqual(
    listed.body.items.map((item) => ({ id: item.id, read: item.read })),
    notifications.map((item) => ({ id: item.id, read: item.id === first.id }))
  );

  const repeated = await api.patch(`/api/notifications/${encodeURIComponent(first.id)}/read`, { token: studentA });
  assert.equal(repeated.status, 200);
  assert.deepEqual(repeated.body, marked.body);
});

test('S4 only the notification owner may mark it read', async (t) => {
  const { api, executive, studentA, studentB, interviewer, notifications } = await publishedNotifications(t);
  const first = notifications[0];
  assert.equal((await api.patch(`/api/notifications/${encodeURIComponent(first.id)}/read`, { token: studentB })).status, 403);
  const afterStudentB = await api.get('/api/notifications', { token: studentA });
  assert.equal(afterStudentB.status, 200);
  assert.equal(afterStudentB.body.items.find((item) => item.id === first.id).read, false);
  assert.equal((await api.patch(`/api/notifications/${encodeURIComponent(first.id)}/read`, { token: executive })).status, 403);
  assert.equal((await api.patch(`/api/notifications/${encodeURIComponent(first.id)}/read`, { token: interviewer })).status, 403);
  assert.equal((await api.patch(`/api/notifications/${encodeURIComponent(first.id)}/read`)).status, 401);
  assert.equal((await api.patch('/api/notifications/n-unknown/read', { token: studentA })).status, 404);
  assert.equal((await api.patch(`/api/notifications/${encodeURIComponent(first.id)}/read`, { token: studentA })).status, 200);
});

test('S1 SQL text in a notification id is data only and leaves notifications intact', async (t) => {
  const { api, studentA, notifications } = await publishedNotifications(t);
  for (const attack of attacks) {
    const response = await api.patch(`/api/notifications/${encodeURIComponent(attack)}/read`, { token: studentA });
    assert.equal(response.status, 404);
    assert.notEqual(response.status, 500);
    assert.notEqual(response.status, 200);
  }
  assert.deepEqual(await tables(), { users: 'users', applications: 'applications' });
  const listed = await api.get('/api/notifications', { token: studentA });
  assert.equal(listed.status, 200);
  assert.deepEqual(listed.body.items, notifications);
  assert.equal((await api.patch(`/api/notifications/${encodeURIComponent(notifications[0].id)}/read`, { token: studentA })).status, 200);
});
