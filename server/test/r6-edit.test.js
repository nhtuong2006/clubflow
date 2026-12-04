import assert from 'node:assert/strict';
import test from 'node:test';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';
import { signIn } from './sign-in.js';

const secret = 'test-jwt-secret';
const environment = {
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: secret,
  APP_TODAY: '2026-11-10',
  CORS_ORIGIN: 'http://localhost:5173',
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

async function execToken(api) {
  const response = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(response.status, 200);
  return response.body.token;
}

async function setupInterview(api, token) {
  const response = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 20,
      slots: [
        { start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' },
        { start: '2026-11-20T09:20:00+07:00', end: '2026-11-20T09:40:00+07:00' },
        { start: '2026-11-20T09:40:00+07:00', end: '2026-11-20T10:00:00+07:00' },
      ],
      rooms: ['Room A-101', 'Room B-202'],
      interviewers: [
        {
          userId: 'u-int-content',
          positions: ['p-content', 'p-design', 'p-events'],
          availableSlots: ['s-1', 's-2'],
        },
        {
          userId: 'u-int-comms',
          positions: ['p-communications'],
          availableSlots: ['s-1', 's-2', 's-3'],
        },
      ],
    },
  });
  assert.equal(response.status, 200);
}

async function shortlist(api, token, applicationId) {
  const response = await api.post(`/api/applications/${applicationId}/decision`, {
    token,
    body: { status: 'shortlisted' },
  });
  assert.equal(response.status, 200, `shortlisting ${applicationId} failed: ${JSON.stringify(response.body)}`);
}

async function generateDraft(api, token) {
  const response = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token,
    body: {
      date: '2026-11-20',
      windowStart: '09:00',
      windowEnd: '12:00',
      slotDuration: 20,
    },
  });
  assert.equal(response.status, 200, `generate failed: ${JSON.stringify(response.body)}`);
  return response.body;
}

function entryFor(schedule, entryId) {
  const entry = schedule.entries.find((e) => e.id === entryId);
  assert.ok(entry, `entry ${entryId} not found in the schedule`);
  return entry;
}

test('R6 moving A01 and A02 to the same slot makes both Conflict, each reason naming the other', async (t) => {
  const api = await seededApi(t);
  const token = await execToken(api);

  await setupInterview(api, token);
  await shortlist(api, token, 'A01');
  await shortlist(api, token, 'A02');

  // A01 and A02 are both Student A's applications: the draft already puts
  // e-02 in Conflict at s-1 against e-01.
  const draft = await generateDraft(api, token);
  const draftE02 = entryFor(draft, 'e-02');
  assert.equal(draftE02.status, 'conflict');

  // Move e-02 to a valid slot (s-3) to clear the conflict first.
  const clear = await api.patch('/api/schedule/entries/e-02', {
    token,
    body: { slotId: 's-3' },
  });
  assert.equal(clear.status, 200, JSON.stringify(clear.body));
  const cleared = entryFor(clear.body, 'e-02');
  assert.equal(cleared.status, 'proposed');

  // Move e-02 back to s-1 (09:00–09:20), where e-01 sits: both entries
  // must be in Conflict, and each reason must name the other entry.
  const moved = await api.patch('/api/schedule/entries/e-02', {
    token,
    body: { slotId: 's-1' },
  });
  assert.equal(moved.status, 200, JSON.stringify(moved.body));

  const e01 = entryFor(moved.body, 'e-01');
  const e02 = entryFor(moved.body, 'e-02');
  assert.equal(e01.status, 'conflict', `e-01 status: ${e01.status}`);
  assert.equal(e02.status, 'conflict', `e-02 status: ${e02.status}`);
  assert.equal(e01.applicationId, 'A01');
  assert.equal(e02.applicationId, 'A02');
  assert.ok(typeof e01.reason === 'string' && e01.reason.length > 0, 'e-01 has no reason');
  assert.ok(typeof e02.reason === 'string' && e02.reason.length > 0, 'e-02 has no reason');
  assert.ok(
    e01.reason.includes('e-02'),
    `e-01's reason does not name e-02: ${e01.reason}`
  );
  assert.ok(
    e02.reason.includes('e-01'),
    `e-02's reason does not name e-01: ${e02.reason}`
  );
});

test('R6 giving one interviewer two interviews at the same time makes both Conflict, each reason naming the other', async (t) => {
  const api = await seededApi(t);
  const token = await execToken(api);

  await setupInterview(api, token);
  // A01 (Student A) and A04 (Student G) are both p-content, so both are
  // assigned to u-int-content; the applicants are different people.
  await shortlist(api, token, 'A01');
  await shortlist(api, token, 'A04');

  await generateDraft(api, token);

  // Put e-01 (A01) at s-1 in Room A-101.
  const first = await api.patch('/api/schedule/entries/e-01', {
    token,
    body: { slotId: 's-1', room: 'Room A-101' },
  });
  assert.equal(first.status, 200, JSON.stringify(first.body));

  // Put e-02 (A04) at s-1 in the other room: same interviewer, same time,
  // different applicants and different rooms, so the only overlap is the
  // interviewer. Both entries must be Conflict, naming each other.
  const second = await api.patch('/api/schedule/entries/e-02', {
    token,
    body: { slotId: 's-1', room: 'Room B-202' },
  });
  assert.equal(second.status, 200, JSON.stringify(second.body));

  const e01 = entryFor(second.body, 'e-01');
  const e02 = entryFor(second.body, 'e-02');
  assert.equal(e01.applicationId, 'A01');
  assert.equal(e02.applicationId, 'A04');
  assert.equal(e01.interviewerId, 'u-int-content');
  assert.equal(e02.interviewerId, 'u-int-content');
  assert.notEqual(e01.applicantName, e02.applicantName);
  assert.equal(e01.room, 'Room A-101');
  assert.equal(e02.room, 'Room B-202');
  assert.equal(e01.start, '2026-11-20T09:00:00+07:00');
  assert.equal(e02.start, '2026-11-20T09:00:00+07:00');
  assert.equal(e01.status, 'conflict', `e-01 status: ${e01.status}`);
  assert.equal(e02.status, 'conflict', `e-02 status: ${e02.status}`);
  assert.ok(
    typeof e01.reason === 'string' && e01.reason.includes('e-02'),
    `e-01's reason does not name e-02: ${e01.reason}`
  );
  assert.ok(
    typeof e02.reason === 'string' && e02.reason.includes('e-01'),
    `e-02's reason does not name e-01: ${e02.reason}`
  );
});

test('R6 giving one room two interviews at the same time makes both Conflict, each reason naming the other', async (t) => {
  const api = await seededApi(t);
  const token = await execToken(api);

  await setupInterview(api, token);
  // A01 (p-content, u-int-content) and A13 (p-communications, u-int-comms):
  // different applicants, different interviewers.
  await shortlist(api, token, 'A01');
  await shortlist(api, token, 'A13');

  await generateDraft(api, token);

  // e-01 (A01) at s-1 in Room A-101.
  const first = await api.patch('/api/schedule/entries/e-01', {
    token,
    body: { slotId: 's-1', room: 'Room A-101' },
  });
  assert.equal(first.status, 200, JSON.stringify(first.body));

  // e-02 (A13) at s-1 in the same room: the only overlap is the room.
  const second = await api.patch('/api/schedule/entries/e-02', {
    token,
    body: { slotId: 's-1', room: 'Room A-101' },
  });
  assert.equal(second.status, 200, JSON.stringify(second.body));

  const e01 = entryFor(second.body, 'e-01');
  const e02 = entryFor(second.body, 'e-02');
  assert.equal(e01.applicationId, 'A01');
  assert.equal(e02.applicationId, 'A13');
  assert.notEqual(e01.applicantName, e02.applicantName);
  assert.notEqual(e01.interviewerId, e02.interviewerId);
  assert.equal(e01.room, 'Room A-101');
  assert.equal(e02.room, 'Room A-101');
  assert.equal(e01.start, '2026-11-20T09:00:00+07:00');
  assert.equal(e02.start, '2026-11-20T09:00:00+07:00');
  assert.equal(e01.status, 'conflict', `e-01 status: ${e01.status}`);
  assert.equal(e02.status, 'conflict', `e-02 status: ${e02.status}`);
  assert.ok(
    typeof e01.reason === 'string' && e01.reason.includes('e-02'),
    `e-01's reason does not name e-02: ${e01.reason}`
  );
  assert.ok(
    typeof e02.reason === 'string' && e02.reason.includes('e-01'),
    `e-02's reason does not name e-01: ${e02.reason}`
  );
});

test('R6 PATCH refuses a wrong interviewer, a slot outside availability and an unknown room with 400, and accepts a valid edit', async (t) => {
  const api = await seededApi(t);
  const token = await execToken(api);

  await setupInterview(api, token);
  // A01, A02: both Student A (s-1, s-2, s-3 each). A08 is p-content from
  // Student J with availability s-2, s-3 only, so s-1 is outside the
  // applicant's availability but inside u-int-content's.
  await shortlist(api, token, 'A01');
  await shortlist(api, token, 'A02');
  await shortlist(api, token, 'A08');

  await generateDraft(api, token);

  // An interviewer who does not cover the entry's position (A01 is
  // p-content; u-int-comms covers p-communications only).
  const wrongInterviewer = await api.patch('/api/schedule/entries/e-01', {
    token,
    body: { interviewerId: 'u-int-comms' },
  });
  assert.equal(wrongInterviewer.status, 400, JSON.stringify(wrongInterviewer.body));
  assert.equal(wrongInterviewer.body.error.code, 'VALIDATION');
  assert.ok(
    wrongInterviewer.body.error.fields.interviewerId,
    'no field message for interviewerId'
  );

  // A slot outside the interviewer's availability: s-3 is in A01's
  // availability but not in u-int-content's (s-1, s-2).
  const slotOutsideInterviewer = await api.patch('/api/schedule/entries/e-01', {
    token,
    body: { slotId: 's-3' },
  });
  assert.equal(slotOutsideInterviewer.status, 400, JSON.stringify(slotOutsideInterviewer.body));
  assert.equal(slotOutsideInterviewer.body.error.code, 'VALIDATION');
  assert.ok(
    slotOutsideInterviewer.body.error.fields.slotId,
    'no field message for slotId (interviewer availability)'
  );

  // A slot outside the applicant's availability: e-03 is A08 (Student J,
  // availability s-2, s-3); s-1 is in u-int-content's availability but
  // not in the applicant's.
  const slotOutsideApplicant = await api.patch('/api/schedule/entries/e-03', {
    token,
    body: { slotId: 's-1' },
  });
  assert.equal(slotOutsideApplicant.status, 400, JSON.stringify(slotOutsideApplicant.body));
  assert.equal(slotOutsideApplicant.body.error.code, 'VALIDATION');
  assert.ok(
    slotOutsideApplicant.body.error.fields.slotId,
    'no field message for slotId (applicant availability)'
  );

  // A room outside the fixed list.
  const unknownRoom = await api.patch('/api/schedule/entries/e-01', {
    token,
    body: { room: 'Room C-303' },
  });
  assert.equal(unknownRoom.status, 400, JSON.stringify(unknownRoom.body));
  assert.equal(unknownRoom.body.error.code, 'VALIDATION');
  assert.ok(unknownRoom.body.error.fields.room, 'no field message for room');

  // The request that must succeed: move e-02 (A02) to s-3, a slot in both
  // the applicant's and u-int-comms' availability, keeping Room B-202.
  const valid = await api.patch('/api/schedule/entries/e-02', {
    token,
    body: { slotId: 's-3' },
  });
  assert.equal(valid.status, 200, JSON.stringify(valid.body));
  const e02 = entryFor(valid.body, 'e-02');
  assert.equal(e02.start, '2026-11-20T09:40:00+07:00');

  // A valid room change is accepted too.
  const validRoom = await api.patch('/api/schedule/entries/e-01', {
    token,
    body: { room: 'Room A-101' },
  });
  assert.equal(validRoom.status, 200, JSON.stringify(validRoom.body));
});

test('R6 after a PATCH the answer returns the whole recomputed schedule and a valid move clears the Conflict', async (t) => {
  const api = await seededApi(t);
  const token = await execToken(api);

  await setupInterview(api, token);
  await shortlist(api, token, 'A01');
  await shortlist(api, token, 'A02');

  const draft = await generateDraft(api, token);
  assert.equal(draft.entries.length, 2);

  // Move e-02 to s-3, a valid assignment: the answer is the whole schedule.
  const moved = await api.patch('/api/schedule/entries/e-02', {
    token,
    body: { slotId: 's-3' },
  });
  assert.equal(moved.status, 200, JSON.stringify(moved.body));

  const schedule = moved.body;
  assert.equal(schedule.campaignId, 'c-2026');
  assert.equal(schedule.state, 'draft');
  assert.equal(schedule.date, '2026-11-20');
  assert.equal(schedule.slotDuration, 20);
  assert.ok(Array.isArray(schedule.entries), 'entries is not an array');
  assert.equal(schedule.entries.length, 2, 'the whole schedule (2 entries) is not returned');
  assert.ok(schedule.summary, 'no summary in the answer');

  const e01 = entryFor(schedule, 'e-01');
  const e02 = entryFor(schedule, 'e-02');
  assert.equal(e02.status, 'proposed', `e-02 status: ${e02.status}`);
  assert.equal(e02.reason, null, `e-02 reason: ${e02.reason}`);
  assert.equal(e02.start, '2026-11-20T09:40:00+07:00');
  assert.equal(e02.end, '2026-11-20T10:00:00+07:00');
  // The untouched entry is returned with its own status too.
  assert.equal(e01.status, 'proposed', `e-01 status: ${e01.status}`);
  assert.equal(e01.start, '2026-11-20T09:00:00+07:00');

  assert.equal(schedule.summary.conflict, 0, `summary.conflict: ${schedule.summary.conflict}`);
  assert.equal(schedule.summary.proposed, 2, `summary.proposed: ${schedule.summary.proposed}`);
  assert.equal(schedule.summary.total, 2);

  // The stored schedule is recomputed as well.
  const read = await api.get('/api/campaigns/c-2026/schedule', { token });
  assert.equal(read.status, 200);
  const readE02 = entryFor(read.body, 'e-02');
  assert.equal(readE02.status, 'proposed');
  assert.equal(readE02.start, '2026-11-20T09:40:00+07:00');
});

test('R6 only the Executive may PATCH and an unknown entry id is 404', async (t) => {
  const api = await seededApi(t);
  const token = await execToken(api);

  const studentA = await signIn(api, 'studenta@clubflow.test', 'studenta-demo');
  const intContent = await signIn(api, 'int-content@clubflow.test', 'int-content-demo');
  assert.equal(studentA.status, 200);
  assert.equal(intContent.status, 200);
  const studentAToken = studentA.body.token;
  const intContentToken = intContent.body.token;

  await setupInterview(api, token);
  await shortlist(api, token, 'A01');
  await shortlist(api, token, 'A02');

  await generateDraft(api, token);

  const validBody = { slotId: 's-3' };

  // No token.
  const noToken = await api.patch('/api/schedule/entries/e-02', { body: validBody });
  assert.equal(noToken.status, 401, JSON.stringify(noToken.body));
  assert.equal(noToken.body.error.code, 'UNAUTHENTICATED');

  // Student A.
  const asStudent = await api.patch('/api/schedule/entries/e-02', {
    token: studentAToken,
    body: validBody,
  });
  assert.equal(asStudent.status, 403, JSON.stringify(asStudent.body));
  assert.equal(asStudent.body.error.code, 'FORBIDDEN');

  // Interviewer.
  const asInterviewer = await api.patch('/api/schedule/entries/e-02', {
    token: intContentToken,
    body: validBody,
  });
  assert.equal(asInterviewer.status, 403, JSON.stringify(asInterviewer.body));
  assert.equal(asInterviewer.body.error.code, 'FORBIDDEN');

  // Unknown entry id.
  const unknownEntry = await api.patch('/api/schedule/entries/e-99', {
    token,
    body: validBody,
  });
  assert.equal(unknownEntry.status, 404, JSON.stringify(unknownEntry.body));
  assert.equal(unknownEntry.body.error.code, 'NOT_FOUND');

  // The same PATCH with the Executive's token succeeds.
  const valid = await api.patch('/api/schedule/entries/e-02', {
    token,
    body: validBody,
  });
  assert.equal(valid.status, 200, JSON.stringify(valid.body));
  const e02 = entryFor(valid.body, 'e-02');
  assert.equal(e02.status, 'proposed');
  assert.equal(e02.start, '2026-11-20T09:40:00+07:00');
});
