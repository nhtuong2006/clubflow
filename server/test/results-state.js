import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';
import { signIn } from './sign-in.js';

const base = { DATABASE_URL: process.env.DATABASE_URL, JWT_SECRET: 'test-jwt-secret', CORS_ORIGIN: 'http://localhost:5173' };
export const openEnv = { ...base, APP_TODAY: '2026-11-10' };
export const closedEnv = { ...base, APP_TODAY: '2026-11-18' };

export const setup = {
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

export async function token(api, email, password) {
  const response = await signIn(api, email, password);
  assert.equal(response.status, 200, `sign-in ${email}: ${JSON.stringify(response.body)}`);
  return response.body.token;
}

export async function freshApi(t, today = 'closed') {
  const uploadDirectory = await mkdtemp(join(tmpdir(), 'clubflow-results-upload-'));
  const env = { ...(today === 'open' ? openEnv : closedEnv), UPLOAD_DIR: uploadDirectory };
  t.after(await lockDb({ env }));
  t.after(() => rm(uploadDirectory, { recursive: true, force: true }));
  await resetDb({ env });
  const seeded = await runSeed({ env });
  assert.equal(seeded.code, 0, seeded.output);
  const api = await startApi({ env });
  t.after(() => api.stop());
  return { api, env, uploadDirectory };
}

export async function confirmedResultsState(t) {
  const { api: openApi, uploadDirectory } = await freshApi(t, 'open');
  const executive = await token(openApi, 'exec@clubflow.test', 'exec-demo');
  const studentA = await token(openApi, 'studenta@clubflow.test', 'studenta-demo');
  const studentB = await token(openApi, 'studentb@clubflow.test', 'studentb-demo');
  const interviewer = await token(openApi, 'int-content@clubflow.test', 'int-content-demo');
  assert.equal((await openApi.put('/api/campaigns/c-2026/interview-setup', { token: executive, body: setup })).status, 200);
  const created = await openApi.upload('/api/applications', {
    token: studentA,
    fields: {
      campaignId: 'c-2026',
      positionId: 'p-events',
      studentId: '24127000',
      studentEmail: 'studenta@clubflow.test',
      phone: '0901234567',
      statement: 'I am passionate about event operations and would love to contribute to campus life logistics.',
      availability: '["s-1","s-3"]'
    },
    file: { name: 'cv.pdf', type: 'application/pdf', bytes: new TextEncoder().encode('%PDF-1.7\nresults state') }
  });
  assert.equal(created.status, 201, `create A25: ${JSON.stringify(created.body)}`);
  for (const id of ['A01', 'A02', 'A25']) assert.equal((await openApi.post(`/api/applications/${id}/decision`, { token: executive, body: { status: 'shortlisted' } })).status, 200);
  const draft = await openApi.post('/api/campaigns/c-2026/schedule/generate', {
    token: executive,
    body: { date: '2026-11-20', windowStart: '09:00', windowEnd: '12:00', slotDuration: 20 }
  });
  assert.equal(draft.status, 200, `generate: ${JSON.stringify(draft.body)}`);
  for (const [applicationId, body] of [
    ['A02', { slotId: 's-3', room: 'Room B-202' }],
    ['A01', { slotId: 's-2', room: 'Room B-202' }],
    ['A25', { slotId: 's-1', room: 'Room A-101' }]
  ]) {
    const entry = draft.body.entries.find((item) => item.applicationId === applicationId);
    assert.ok(entry, `missing ${applicationId} schedule entry`);
    assert.equal((await openApi.patch(`/api/schedule/entries/${entry.id}`, { token: executive, body })).status, 200);
  }
  await openApi.stop();
  const api = await startApi({ env: { ...closedEnv, UPLOAD_DIR: uploadDirectory } });
  t.after(() => api.stop());
  assert.equal((await api.post('/api/campaigns/c-2026/schedule/confirm', { token: executive })).status, 200);
  return { api, executive, studentA, studentB, interviewer };
}

export async function recordAll(api, executive) {
  for (const [id, result] of [
    ['A01', 'pass'],
    ['A02', 'fail'],
    ['A25', 'pass']
  ]) {
    const response = await api.put(`/api/applications/${id}/result`, { token: executive, body: { result } });
    assert.equal(response.status, 200, `record ${id}: ${JSON.stringify(response.body)}`);
  }
}

export async function confirmTwoApplicationSchedule(api, executive) {
  assert.equal((await api.put('/api/campaigns/c-2026/interview-setup', { token: executive, body: setup })).status, 200);
  for (const id of ['A01', 'A02']) assert.equal((await api.post(`/api/applications/${id}/decision`, { token: executive, body: { status: 'shortlisted' } })).status, 200);
  const draft = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token: executive,
    body: { date: '2026-11-20', windowStart: '09:00', windowEnd: '12:00', slotDuration: 20 }
  });
  assert.equal(draft.status, 200);
  const a02 = draft.body.entries.find((item) => item.applicationId === 'A02');
  assert.ok(a02);
  assert.equal((await api.patch(`/api/schedule/entries/${a02.id}`, { token: executive, body: { slotId: 's-3', room: 'Room B-202' } })).status, 200);
  assert.equal((await api.post('/api/campaigns/c-2026/schedule/confirm', { token: executive })).status, 200);
}
