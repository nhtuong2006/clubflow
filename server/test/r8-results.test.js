import assert from 'node:assert/strict';
import test from 'node:test';
import { confirmedResultsState, confirmTwoApplicationSchedule, freshApi, recordAll, token } from './results-state.js';

test('R8 Executive records and changes an unpublished result while applicants still see null', async (t) => {
  const { api, executive, studentA } = await confirmedResultsState(t);
  for (const result of ['pass', 'fail', 'pass']) {
    const recorded = await api.put('/api/applications/A01/result', { token: executive, body: { result } });
    assert.equal(recorded.status, 200);
    assert.equal(recorded.body.result, result);
    assert.equal(recorded.body.resultPublished, false);
  }
  const mine = await api.get('/api/applications/mine', { token: studentA });
  assert.equal(mine.status, 200);
  assert.equal(mine.body.items.find((item) => item.id === 'A01').result, null);
  const detail = await api.get('/api/applications/A01', { token: studentA });
  assert.equal(detail.status, 200);
  assert.equal(detail.body.result, null);
});

test('R8 result recording validates inputs and requires a shortlisted application with a confirmed schedule', async (t) => {
  const { api } = await freshApi(t);
  const executive = await token(api, 'exec@clubflow.test', 'exec-demo');
  for (const body of [{}, { result: 'maybe' }]) {
    const refused = await api.put('/api/applications/A01/result', { token: executive, body });
    assert.equal(refused.status, 400);
    assert.equal(refused.body.error.code, 'VALIDATION');
    assert.equal(typeof refused.body.error.fields.result, 'string');
  }
  assert.equal((await api.put('/api/applications/A03/result', { token: executive, body: { result: 'pass' } })).status, 409);
  assert.equal((await api.put('/api/applications/A01/result', { token: executive, body: { result: 'pass' } })).status, 409);
  assert.equal((await api.put('/api/applications/A99/result', { token: executive, body: { result: 'pass' } })).status, 404);
  await confirmTwoApplicationSchedule(api, executive);
  const success = await api.put('/api/applications/A01/result', { token: executive, body: { result: 'pass' } });
  assert.equal(success.status, 200);
  assert.equal(success.body.result, 'pass');
});

test('R8 publication names missing shortlisted results, publishes only after all are recorded, and then locks results', async (t) => {
  const { api, executive, studentA } = await confirmedResultsState(t);
  assert.deepEqual((await api.get('/api/notifications', { token: studentA })).body, { items: [] });
  const missing = await api.post('/api/campaigns/c-2026/results/publish', { token: executive });
  assert.equal(missing.status, 409);
  assert.equal(missing.body.error.code, 'CONFLICT');
  assert.equal(missing.body.error.message, 'Results are missing for shortlisted applications A01, A02, A25.');
  assert.equal((await api.get('/api/applications/A01', { token: studentA })).body.result, null);
  await recordAll(api, executive);
  const published = await api.post('/api/campaigns/c-2026/results/publish', { token: executive });
  assert.equal(published.status, 200);
  assert.deepEqual(published.body, { campaignId: 'c-2026', published: 3 });
  assert.equal((await api.post('/api/campaigns/c-2026/results/publish', { token: executive })).status, 409);
  assert.equal((await api.put('/api/applications/A01/result', { token: executive, body: { result: 'fail' } })).status, 409);
  assert.equal((await api.post('/api/campaigns/c-9999/results/publish', { token: executive })).status, 404);
});

test('R8 publication reveals results to the applicant but not assessments or interviewer result fields', async (t) => {
  const { api, executive, studentA, interviewer } = await confirmedResultsState(t);
  await recordAll(api, executive);
  assert.equal((await api.post('/api/campaigns/c-2026/results/publish', { token: executive })).status, 200);
  const mine = await api.get('/api/applications/mine', { token: studentA });
  const applicantA01 = mine.body.items.find((item) => item.id === 'A01');
  assert.equal(applicantA01.result, 'pass');
  assert.equal('assessment' in applicantA01, false);
  assert.equal('note' in applicantA01, false);
  const detail = await api.get('/api/applications/A01', { token: studentA });
  assert.equal(detail.body.result, 'pass');
  assert.equal('assessment' in detail.body, false);
  assert.equal('note' in detail.body, false);
  const executiveView = await api.get('/api/applications/A01', { token: executive });
  assert.equal(executiveView.body.resultPublished, true);
  const interviewerView = await api.get('/api/applications/A01', { token: interviewer });
  assert.equal(interviewerView.status, 200);
  assert.equal('result' in interviewerView.body, false);
  assert.equal('note' in interviewerView.body, false);
});

test('R8 notifications are newest first, role-limited, and name each Student A result', async (t) => {
  const { api, executive, studentA, studentB, interviewer } = await confirmedResultsState(t);
  assert.deepEqual((await api.get('/api/notifications', { token: studentA })).body, { items: [] });
  await recordAll(api, executive);
  assert.equal((await api.post('/api/campaigns/c-2026/results/publish', { token: executive })).status, 200);
  const notifications = await api.get('/api/notifications', { token: studentA });
  assert.equal(notifications.status, 200);
  assert.deepEqual(
    notifications.body.items.map(({ applicationId, message }) => ({ applicationId, message })),
    [
      { applicationId: 'A25', message: 'Your result for Event Operations Coordinator is Pass.' },
      { applicationId: 'A02', message: 'Your result for Communications Officer is Fail.' },
      { applicationId: 'A01', message: 'Your result for Content Team Specialist is Pass.' }
    ]
  );
  for (const item of notifications.body.items) {
    assert.deepEqual(Object.keys(item).sort(), ['applicationId', 'createdAt', 'id', 'message', 'read']);
    for (const field of ['id', 'applicationId', 'message', 'createdAt']) assert.equal(typeof item[field], 'string');
    assert.equal(typeof item.read, 'boolean');
  }
  const studentBItems = (await api.get('/api/notifications', { token: studentB })).body.items;
  assert.equal(
    studentBItems.some((item) => ['A01', 'A02', 'A25'].includes(item.applicationId)),
    false
  );
  for (const actor of [executive, interviewer, undefined]) assert.equal((await api.get('/api/notifications', { token: actor })).status, actor ? 403 : 401);
});
