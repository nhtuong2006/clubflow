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

async function setupInterview(api, token) {
  const setupData = {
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
  };

  const response = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: setupData,
  });
  assert.equal(response.status, 200);
  return response.body;
}

async function shortlistApplication(api, token, applicationId) {
  const response = await api.post(`/api/applications/${applicationId}/decision`, {
    token,
    body: { status: 'shortlisted' },
  });
  assert.equal(response.status, 200);
  return response.body;
}

async function rejectApplication(api, token, applicationId) {
  const response = await api.post(`/api/applications/${applicationId}/decision`, {
    token,
    body: { status: 'rejected' },
  });
  assert.equal(response.status, 200);
  return response.body;
}

test('R5 only Shortlisted applications are scheduled', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(execSignIn.status, 200);
  const token = execSignIn.body.token;

  await setupInterview(api, token);

  // A01 and A02 start as submitted; A03 is also submitted
  // Shortlist A01, leave A02 submitted, reject A03
  await shortlistApplication(api, token, 'A01');
  await rejectApplication(api, token, 'A03');

  const generateResponse = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token,
    body: {
      date: '2026-11-20',
      windowStart: '09:00',
      windowEnd: '12:00',
      slotDuration: 20,
    },
  });
  assert.equal(generateResponse.status, 200);

  const schedule = generateResponse.body;
  assert.equal(schedule.entries.length, 1);
  assert.equal(schedule.entries[0].applicationId, 'A01');

  // A02 (submitted) and A03 (rejected) should not have entries
  const hasA02 = schedule.entries.some((e) => e.applicationId === 'A02');
  const hasA03 = schedule.entries.some((e) => e.applicationId === 'A03');
  assert.equal(hasA02, false);
  assert.equal(hasA03, false);
});

test('R5 each assignment has an interviewer assigned to that position', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(execSignIn.status, 200);
  const token = execSignIn.body.token;

  await setupInterview(api, token);

  // Shortlist A01 (p-content) and A02 (p-communications)
  await shortlistApplication(api, token, 'A01');
  await shortlistApplication(api, token, 'A02');

  const generateResponse = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token,
    body: {
      date: '2026-11-20',
      windowStart: '09:00',
      windowEnd: '12:00',
      slotDuration: 20,
    },
  });
  assert.equal(generateResponse.status, 200);

  const schedule = generateResponse.body;
  assert.equal(schedule.entries.length, 2);

  // A01 is p-content, should be assigned to u-int-content (covers p-content, p-design, p-events)
  const entryA01 = schedule.entries.find((e) => e.applicationId === 'A01');
  assert.ok(entryA01);
  assert.equal(entryA01.positionTitle, 'Content Team Specialist');
  assert.equal(entryA01.interviewerId, 'u-int-content');

  // A02 is p-communications, should be assigned to u-int-comms (covers p-communications)
  const entryA02 = schedule.entries.find((e) => e.applicationId === 'A02');
  assert.ok(entryA02);
  assert.equal(entryA02.positionTitle, 'Communications Officer');
  assert.equal(entryA02.interviewerId, 'u-int-comms');
});

test('R5 an assignment uses a slot that the interviewer and the applicant both have free', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(execSignIn.status, 200);
  const token = execSignIn.body.token;

  await setupInterview(api, token);

  // Shortlist A01 (applicant availability: s-1, s-2, s-3; interviewer u-int-content: s-1, s-2)
  await shortlistApplication(api, token, 'A01');

  const generateResponse = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token,
    body: {
      date: '2026-11-20',
      windowStart: '09:00',
      windowEnd: '12:00',
      slotDuration: 20,
    },
  });
  assert.equal(generateResponse.status, 200);

  const schedule = generateResponse.body;
  const entryA01 = schedule.entries.find((e) => e.applicationId === 'A01');
  assert.ok(entryA01);

  if (entryA01.status === 'proposed') {
    // The slot must be one that both the applicant and interviewer have free
    // A01's availability is s-1, s-2, s-3; u-int-content's is s-1, s-2
    // So the assignment must be s-1 or s-2
    assert.ok(entryA01.start);
    const slotStart = entryA01.start;
    assert.ok(
      slotStart === '2026-11-20T09:00:00+07:00' || slotStart === '2026-11-20T09:20:00+07:00',
      `Expected slot s-1 or s-2, got ${slotStart}`
    );
  }
});

test('R5 no room has two interviews at the same time', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(execSignIn.status, 200);
  const token = execSignIn.body.token;

  await setupInterview(api, token);

  // Shortlist A01 and A03 (both different students, different positions)
  await shortlistApplication(api, token, 'A01');
  await shortlistApplication(api, token, 'A03');

  const generateResponse = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token,
    body: {
      date: '2026-11-20',
      windowStart: '09:00',
      windowEnd: '12:00',
      slotDuration: 20,
    },
  });
  assert.equal(generateResponse.status, 200);

  const schedule = generateResponse.body;

  // Check that no room has two interviews at the same time
  const roomSlotMap = new Map();
  for (const entry of schedule.entries) {
    if (entry.status === 'proposed' && entry.room && entry.start) {
      const key = `${entry.room}|${entry.start}`;
      assert.equal(
        roomSlotMap.has(key),
        false,
        `Room ${entry.room} has two interviews at ${entry.start}`
      );
      roomSlotMap.set(key, entry.id);
    }
  }
});

test('R5 all entries use the campaign one slot duration', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(execSignIn.status, 200);
  const token = execSignIn.body.token;

  await setupInterview(api, token);

  await shortlistApplication(api, token, 'A01');
  await shortlistApplication(api, token, 'A02');

  const generateResponse = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token,
    body: {
      date: '2026-11-20',
      windowStart: '09:00',
      windowEnd: '12:00',
      slotDuration: 20,
    },
  });
  assert.equal(generateResponse.status, 200);

  const schedule = generateResponse.body;
  assert.equal(schedule.slotDuration, 20);

  // Check that all proposed entries have exactly 20-minute duration
  for (const entry of schedule.entries) {
    if (entry.status === 'proposed' && entry.start && entry.end) {
      const start = new Date(entry.start);
      const end = new Date(entry.end);
      const durationMinutes = (end - start) / (1000 * 60);
      assert.equal(durationMinutes, 20, `Entry ${entry.id} has duration ${durationMinutes} minutes`);
    }
  }
});

test('R5 the same student is never in two overlapping interviews', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(execSignIn.status, 200);
  const token = execSignIn.body.token;

  await setupInterview(api, token);

  // A01 and A02 are both from studentA (u-studenta)
  await shortlistApplication(api, token, 'A01');
  await shortlistApplication(api, token, 'A02');

  const generateResponse = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token,
    body: {
      date: '2026-11-20',
      windowStart: '09:00',
      windowEnd: '12:00',
      slotDuration: 20,
    },
  });
  assert.equal(generateResponse.status, 200);

  const schedule = generateResponse.body;
  assert.equal(schedule.entries.length, 2);

  const entryA01 = schedule.entries.find((e) => e.applicationId === 'A01');
  const entryA02 = schedule.entries.find((e) => e.applicationId === 'A02');
  assert.ok(entryA01);
  assert.ok(entryA02);

  // Both entries are for Student A
  assert.equal(entryA01.applicantName, 'Student A');
  assert.equal(entryA02.applicantName, 'Student A');

  // If both are proposed, they must not overlap
  if (entryA01.status === 'proposed' && entryA02.status === 'proposed') {
    const start1 = new Date(entryA01.start);
    const end1 = new Date(entryA01.end);
    const start2 = new Date(entryA02.start);
    const end2 = new Date(entryA02.end);

    // Check that they don't overlap (one ends before the other starts, or vice versa)
    const noOverlap = end1 <= start2 || end2 <= start1;
    assert.ok(noOverlap, `A01 (${entryA01.start}–${entryA01.end}) and A02 (${entryA02.start}–${entryA02.end}) overlap`);
  } else {
    // If they can't both be proposed without overlap, one should be in conflict
    const hasConflict = entryA01.status === 'conflict' || entryA02.status === 'conflict';
    assert.ok(hasConflict, 'Expected one entry to be in conflict when Student A has two applications');
  }
});

test('R5 an application that cannot be placed is Unassigned with a reason and stays Shortlisted', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(execSignIn.status, 200);
  const token = execSignIn.body.token;

  // Set up interview with limited slots
  const setupData = {
    slotDuration: 20,
    slots: [
      { start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' },
    ],
    rooms: ['Room A-101'],
    interviewers: [
      {
        userId: 'u-int-content',
        positions: ['p-content'],
        availableSlots: ['s-1'],
      },
    ],
  };
  await api.put('/api/campaigns/c-2026/interview-setup', { token, body: setupData });

  // Shortlist A01 (p-content) and A03 (p-content)
  await shortlistApplication(api, token, 'A01');
  await shortlistApplication(api, token, 'A03');

  const generateResponse = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token,
    body: {
      date: '2026-11-20',
      windowStart: '09:00',
      windowEnd: '12:00',
      slotDuration: 20,
    },
  });
  assert.equal(generateResponse.status, 200);

  const schedule = generateResponse.body;
  assert.equal(schedule.entries.length, 2);

  // One should be proposed, one should be unassigned (not enough slots)
  const proposedEntries = schedule.entries.filter((e) => e.status === 'proposed');
  const unassignedEntries = schedule.entries.filter((e) => e.status === 'unassigned');

  assert.equal(proposedEntries.length, 1);
  assert.equal(unassignedEntries.length, 1);

  const unassignedEntry = unassignedEntries[0];
  assert.ok(unassignedEntry.reason);
  assert.ok(unassignedEntry.reason.length > 0);

  // Verify the application is still shortlisted, not rejected
  const appResponse = await api.get(`/api/applications/${unassignedEntry.applicationId}`, { token });
  assert.equal(appResponse.status, 200);
  assert.equal(appResponse.body.status, 'shortlisted');
});

test('R5 only the Executive may generate', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  const studentASignIn = await signIn(api, 'studenta@clubflow.test', 'studenta-demo');
  const intContentSignIn = await signIn(api, 'int-content@clubflow.test', 'int-content-demo');

  assert.equal(execSignIn.status, 200);
  assert.equal(studentASignIn.status, 200);
  assert.equal(intContentSignIn.status, 200);

  const execToken = execSignIn.body.token;
  const studentAToken = studentASignIn.body.token;
  const intContentToken = intContentSignIn.body.token;

  await setupInterview(api, execToken);
  await shortlistApplication(api, execToken, 'A01');

  const generateBody = {
    date: '2026-11-20',
    windowStart: '09:00',
    windowEnd: '12:00',
    slotDuration: 20,
  };

  // No token
  const noToken = await api.post('/api/campaigns/c-2026/schedule/generate', { body: generateBody });
  assert.equal(noToken.status, 401);
  assert.equal(noToken.body.error.code, 'UNAUTHENTICATED');

  // Student A
  const studentA = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token: studentAToken,
    body: generateBody,
  });
  assert.equal(studentA.status, 403);
  assert.equal(studentA.body.error.code, 'FORBIDDEN');

  // Interviewer
  const interviewer = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token: intContentToken,
    body: generateBody,
  });
  assert.equal(interviewer.status, 403);
  assert.equal(interviewer.body.error.code, 'FORBIDDEN');

  // Executive (should succeed)
  const exec = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token: execToken,
    body: generateBody,
  });
  assert.equal(exec.status, 200);
  assert.ok(exec.body.entries);
});

test('R5 GET /api/campaigns/:id/schedule answers 404 before any generate', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(execSignIn.status, 200);
  const token = execSignIn.body.token;

  // Before generating, GET should return 404
  const getBeforeGenerate = await api.get('/api/campaigns/c-2026/schedule', { token });
  assert.equal(getBeforeGenerate.status, 404);
  assert.equal(getBeforeGenerate.body.error.code, 'NOT_FOUND');

  // After generating, GET should return 200
  await setupInterview(api, token);
  await shortlistApplication(api, token, 'A01');

  await api.post('/api/campaigns/c-2026/schedule/generate', {
    token,
    body: {
      date: '2026-11-20',
      windowStart: '09:00',
      windowEnd: '12:00',
      slotDuration: 20,
    },
  });

  const getAfterGenerate = await api.get('/api/campaigns/c-2026/schedule', { token });
  assert.equal(getAfterGenerate.status, 200);
  assert.ok(getAfterGenerate.body.entries);
});

test('R5 generate refuses a bad body with 400 and a message per field', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(execSignIn.status, 200);
  const token = execSignIn.body.token;

  await setupInterview(api, token);
  await shortlistApplication(api, token, 'A01');

  // Missing date
  const missingDate = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token,
    body: {
      windowStart: '09:00',
      windowEnd: '12:00',
      slotDuration: 20,
    },
  });
  assert.equal(missingDate.status, 400);
  assert.equal(missingDate.body.error.code, 'VALIDATION');
  assert.ok(missingDate.body.error.fields.date);

  // Missing windowStart
  const missingWindowStart = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token,
    body: {
      date: '2026-11-20',
      windowEnd: '12:00',
      slotDuration: 20,
    },
  });
  assert.equal(missingWindowStart.status, 400);
  assert.equal(missingWindowStart.body.error.code, 'VALIDATION');
  assert.ok(missingWindowStart.body.error.fields.windowStart);

  // windowEnd before windowStart
  const windowEndBeforeStart = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token,
    body: {
      date: '2026-11-20',
      windowStart: '12:00',
      windowEnd: '09:00',
      slotDuration: 20,
    },
  });
  assert.equal(windowEndBeforeStart.status, 400);
  assert.equal(windowEndBeforeStart.body.error.code, 'VALIDATION');
  assert.ok(windowEndBeforeStart.body.error.fields.windowEnd);

  // Invalid slotDuration
  const invalidSlotDuration = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token,
    body: {
      date: '2026-11-20',
      windowStart: '09:00',
      windowEnd: '12:00',
      slotDuration: 25,
    },
  });
  assert.equal(invalidSlotDuration.status, 400);
  assert.equal(invalidSlotDuration.body.error.code, 'VALIDATION');
  assert.ok(invalidSlotDuration.body.error.fields.slotDuration);

  // slotDuration doesn't match campaign setup
  const mismatchedSlotDuration = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token,
    body: {
      date: '2026-11-20',
      windowStart: '09:00',
      windowEnd: '12:00',
      slotDuration: 30,
    },
  });
  assert.equal(mismatchedSlotDuration.status, 400);
  assert.equal(mismatchedSlotDuration.body.error.code, 'VALIDATION');
  assert.ok(mismatchedSlotDuration.body.error.fields.slotDuration);

  // Valid request succeeds
  const valid = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token,
    body: {
      date: '2026-11-20',
      windowStart: '09:00',
      windowEnd: '12:00',
      slotDuration: 20,
    },
  });
  assert.equal(valid.status, 200);
  assert.ok(valid.body.entries);
});

test('R5 generate refuses an unknown campaign with 404', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(execSignIn.status, 200);
  const token = execSignIn.body.token;

  // Known campaign succeeds
  await setupInterview(api, token);
  await shortlistApplication(api, token, 'A01');

  const knownCampaign = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token,
    body: {
      date: '2026-11-20',
      windowStart: '09:00',
      windowEnd: '12:00',
      slotDuration: 20,
    },
  });
  assert.equal(knownCampaign.status, 200);

  // Unknown campaign returns 404
  const unknownCampaign = await api.post('/api/campaigns/c-unknown/schedule/generate', {
    token,
    body: {
      date: '2026-11-20',
      windowStart: '09:00',
      windowEnd: '12:00',
      slotDuration: 20,
    },
  });
  assert.equal(unknownCampaign.status, 404);
  assert.equal(unknownCampaign.body.error.code, 'NOT_FOUND');
});
