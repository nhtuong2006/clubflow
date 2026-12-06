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

const seededNote = 'Strong copywriting portfolio; references confirmed.';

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

async function application(api, token, id) {
  return api.get(`/api/applications/${id}`, { token });
}

async function stats(api, token) {
  const response = await api.get('/api/applications/stats', { token });
  assert.equal(response.status, 200);
  return response.body;
}

function assertExecutiveApplication(actual, expected) {
  assert.equal(actual.id, expected.id);
  assert.equal(actual.campaignId, 'c-2026');
  assert.equal(actual.positionId, expected.positionId);
  assert.equal(actual.positionTitle, expected.positionTitle);
  assert.equal(actual.applicantId, 'u-studenta');
  assert.equal(actual.applicantName, 'Student A');
  assert.equal(actual.studentId, '24127000');
  assert.equal(actual.studentEmail, 'studenta@clubflow.test');
  assert.equal(actual.phone, '0901234567');
  assert.equal(typeof actual.statement, 'string');
  assert.ok(actual.statement.length > 0);
  assert.deepEqual(actual.availability, ['s-1', 's-2', 's-3']);
  assert.equal(actual.submittedAt, expected.submittedAt);
  assert.equal(actual.status, expected.status);
  assert.equal(actual.note, expected.note);
  assert.equal(actual.interview, null);
  assert.equal(actual.result, null);
  assert.equal(actual.assessment, null);
  assert.equal(actual.resultPublished, false);
}

test('R4 Executive and owner read the role-filtered A01 and A02 application views', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  const student = await tokenFor(api, accounts.student);

  const a01 = await application(api, executive, 'A01');
  assert.equal(a01.status, 200);
  assertExecutiveApplication(a01.body, {
    id: 'A01',
    positionId: 'p-content',
    positionTitle: 'Content Team Specialist',
    submittedAt: '2026-11-10T08:00:00+07:00',
    status: 'submitted',
    note: seededNote
  });
  const a02 = await application(api, executive, 'A02');
  assert.equal(a02.status, 200);
  assertExecutiveApplication(a02.body, {
    id: 'A02',
    positionId: 'p-communications',
    positionTitle: 'Communications Officer',
    submittedAt: '2026-11-10T08:05:00+07:00',
    status: 'submitted',
    note: null
  });

  const owned = await application(api, student, 'A01');
  assert.equal(owned.status, 200);
  assert.equal('note' in owned.body, false);
  for (const field of [
    'id',
    'campaignId',
    'positionId',
    'positionTitle',
    'applicantId',
    'applicantName',
    'studentId',
    'studentEmail',
    'phone',
    'statement',
    'availability',
    'submittedAt',
    'status',
    'interview',
    'result'
  ]) {
    assert.ok(field in owned.body, `Applicant view must contain ${field}`);
  }

  const unknown = await application(api, executive, 'A99');
  assert.equal(unknown.status, 404);
  assert.equal(unknown.body.error.code, 'NOT_FOUND');
});

test('R4 shortlisting A01 changes only A01 and A02 can be shortlisted separately', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);

  const changed = await api.post('/api/applications/A01/decision', { token: executive, body: { status: 'shortlisted' } });
  assert.equal(changed.status, 200);
  assert.equal(changed.body.status, 'shortlisted');
  assert.equal(changed.body.note, seededNote);
  const a02 = await application(api, executive, 'A02');
  assert.equal(a02.status, 200);
  assert.equal(a02.body.status, 'submitted');
  assert.equal(a02.body.note, null);
  assert.deepEqual(await stats(api, executive), { total: 24, submitted: 1, shortlisted: 1, rejected: 22, totalApplicants: 23 });

  const changedA02 = await api.post('/api/applications/A02/decision', { token: executive, body: { status: 'shortlisted' } });
  assert.equal(changedA02.status, 200);
  assert.equal(changedA02.body.status, 'shortlisted');
  assert.equal(changedA02.body.note, null);
});

test('R4 rejecting A01 changes only A01', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);

  const changed = await api.post('/api/applications/A01/decision', { token: executive, body: { status: 'rejected' } });
  assert.equal(changed.status, 200);
  assert.equal(changed.body.status, 'rejected');
  assert.equal(changed.body.note, seededNote);
  const a02 = await application(api, executive, 'A02');
  assert.equal(a02.status, 200);
  assert.equal(a02.body.status, 'submitted');
  assert.equal(a02.body.note, null);
  assert.deepEqual(await stats(api, executive), { total: 24, submitted: 1, shortlisted: 0, rejected: 23, totalApplicants: 23 });
});

test('R4 notes remain on their own application through decisions and clearing', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  const a02Note = 'Clear event logistics experience.';

  const saved = await api.post('/api/applications/A02/note', { token: executive, body: { note: a02Note } });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.note, a02Note);
  assert.equal((await application(api, executive, 'A01')).body.note, seededNote);

  assert.equal((await api.post('/api/applications/A01/decision', { token: executive, body: { status: 'shortlisted' } })).status, 200);
  assert.equal((await api.post('/api/applications/A02/decision', { token: executive, body: { status: 'rejected' } })).status, 200);
  assert.equal((await application(api, executive, 'A01')).body.note, seededNote);
  assert.equal((await application(api, executive, 'A02')).body.note, a02Note);

  const cleared = await api.post('/api/applications/A02/note', { token: executive, body: { note: null } });
  assert.equal(cleared.status, 200);
  assert.equal(cleared.body.note, null);
  assert.equal((await application(api, executive, 'A01')).body.note, seededNote);
});

test('R4 invalid decisions and notes leave applications unchanged', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);

  for (const body of [{ status: 'approved' }, {}]) {
    const refused = await api.post('/api/applications/A01/decision', { token: executive, body });
    assert.equal(refused.status, 400);
    assert.equal(refused.body.error.code, 'VALIDATION');
    assert.equal(typeof refused.body.error.fields.status, 'string');
  }
  const invalidJson = await fetch(`${api.baseUrl}/api/applications/A01/decision`, {
    method: 'POST',
    headers: { authorization: `Bearer ${executive}`, 'content-type': 'application/json' },
    body: '{'
  });
  assert.equal(invalidJson.status, 400);
  assert.equal((await invalidJson.json()).error.code, 'INVALID_JSON');
  for (const body of [{}, { note: 42 }]) {
    const refused = await api.post('/api/applications/A01/note', { token: executive, body });
    assert.equal(refused.status, 400);
    assert.equal(refused.body.error.code, 'VALIDATION');
    assert.equal(typeof refused.body.error.fields.note, 'string');
  }
  for (const path of ['/api/applications/A99/decision', '/api/applications/A99/note']) {
    const refused = await api.post(path, { token: executive, body: path.endsWith('decision') ? { status: 'shortlisted' } : { note: 'x' } });
    assert.equal(refused.status, 404);
    assert.equal(refused.body.error.code, 'NOT_FOUND');
  }
  const accepted = await api.post('/api/applications/A01/decision', { token: executive, body: { status: 'shortlisted' } });
  assert.equal(accepted.status, 200);
  assert.equal((await application(api, executive, 'A02')).body.status, 'submitted');
});

test('R4 only the Executive decides or writes a note', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  const student = await tokenFor(api, accounts.student);
  const interviewer = await tokenFor(api, accounts.interviewer);

  for (const token of [student, interviewer, undefined]) {
    const expectedStatus = token ? 403 : 401;
    for (const [path, body] of [
      ['/api/applications/A01/decision', { status: 'shortlisted' }],
      ['/api/applications/A01/note', { note: 'Not permitted.' }]
    ]) {
      const refused = await api.post(path, { token, body });
      assert.equal(refused.status, expectedStatus);
      assert.equal(refused.body.error.code, token ? 'FORBIDDEN' : 'UNAUTHENTICATED');
    }
  }
  const unchanged = await application(api, executive, 'A01');
  assert.equal(unchanged.body.status, 'submitted');
  assert.equal(unchanged.body.note, seededNote);
  assert.equal((await api.post('/api/applications/A01/note', { token: executive, body: { note: 'Executive note.' } })).status, 200);
  assert.equal((await api.post('/api/applications/A01/decision', { token: executive, body: { status: 'shortlisted' } })).status, 200);
});
