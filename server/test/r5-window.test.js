import assert from 'node:assert/strict';
import test from 'node:test';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';
import { signIn } from './sign-in.js';

const environment = {
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: 'test-jwt-secret',
  APP_TODAY: '2026-11-10',
  CORS_ORIGIN: 'http://localhost:5173'
};

// Same setup as r5-schedule.test.js. A01 (p-content) declared s-1, s-2 and s-3;
// A03 (p-events) declared s-1 and s-2.
const defaultInterviewers = [
  { userId: 'u-int-content', positions: ['p-content', 'p-design', 'p-events'], availableSlots: ['s-1', 's-2'] },
  { userId: 'u-int-comms', positions: ['p-communications'], availableSlots: ['s-1', 's-2', 's-3'] }
];

async function executiveApi(t) {
  t.after(await lockDb({ env: environment }));
  await resetDb({ env: environment });
  const seeded = await runSeed({ env: environment });
  assert.equal(seeded.code, 0, seeded.output);
  const api = await startApi({ env: environment });
  t.after(() => api.stop());
  const signedIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(signedIn.status, 200);
  return { api, token: signedIn.body.token };
}

async function setupInterview({ api, token }, interviewers = defaultInterviewers) {
  const response = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 20,
      slots: [
        { start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' },
        { start: '2026-11-20T09:20:00+07:00', end: '2026-11-20T09:40:00+07:00' },
        { start: '2026-11-20T09:40:00+07:00', end: '2026-11-20T10:00:00+07:00' }
      ],
      rooms: ['Room A-101', 'Room B-202'],
      interviewers
    }
  });
  assert.equal(response.status, 200);
}

async function shortlist({ api, token }, applicationId) {
  const response = await api.post(`/api/applications/${applicationId}/decision`, { token, body: { status: 'shortlisted' } });
  assert.equal(response.status, 200);
}

// Generates a draft (replacing an earlier one) and returns a lookup by application id.
async function generate({ api, token }, date, windowStart, windowEnd) {
  const response = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token,
    body: { date, windowStart, windowEnd, slotDuration: 20, confirm: true }
  });
  assert.equal(response.status, 200);
  return (applicationId) => {
    const entry = response.body.entries.find((candidate) => candidate.applicationId === applicationId);
    assert.ok(entry, `${applicationId} has an entry`);
    return entry;
  };
}

function assertProposed(entry, start) {
  assert.equal(entry.status, 'proposed', `${entry.applicationId} is proposed`);
  assert.equal(entry.start, start, `start of ${entry.applicationId}`);
}

function assertUnassigned(entry, where) {
  assert.equal(entry.status, 'unassigned', `${entry.applicationId} is unassigned ${where}`);
  assert.ok(typeof entry.reason === 'string' && entry.reason.trim().length > 0, `${entry.applicationId} has a reason`);
  assert.equal(entry.start, null);
  assert.equal(entry.end, null);
  assert.equal(entry.room, null);
}

test('R5 generate leaves an application unassigned when no slot is inside the time window', async (t) => {
  const session = await executiveApi(t);
  await setupInterview(session);
  await shortlist(session, 'A01');

  const morning = await generate(session, '2026-11-20', '09:00', '10:00');
  assertProposed(morning('A01'), '2026-11-20T09:00:00+07:00');

  const afternoon = await generate(session, '2026-11-20', '14:00', '17:00');
  assertUnassigned(afternoon('A01'), 'for 14:00-17:00');
});

test('R5 generate leaves an application unassigned when no slot is on the date', async (t) => {
  const session = await executiveApi(t);
  await setupInterview(session);
  await shortlist(session, 'A01');

  const slotDay = await generate(session, '2026-11-20', '09:00', '10:00');
  assertProposed(slotDay('A01'), '2026-11-20T09:00:00+07:00');

  const nextDay = await generate(session, '2026-11-21', '09:00', '10:00');
  assertUnassigned(nextDay('A01'), 'on 2026-11-21');
});

test('R5 generate does not use a slot that starts before the window', async (t) => {
  const session = await executiveApi(t);
  await setupInterview(session);
  await shortlist(session, 'A01');

  const fromNine = await generate(session, '2026-11-20', '09:00', '10:00');
  assertProposed(fromNine('A01'), '2026-11-20T09:00:00+07:00');

  const fromTwentyPast = await generate(session, '2026-11-20', '09:20', '10:00');
  assertProposed(fromTwentyPast('A01'), '2026-11-20T09:20:00+07:00');
});

test('R5 generate does not use a slot that ends after the window', async (t) => {
  const session = await executiveApi(t);
  await setupInterview(session);
  await shortlist(session, 'A01');
  await shortlist(session, 'A03');

  // Both need u-int-content, so they take s-1 and s-2. s-2 ends at 09:40, exactly at the end of the window.
  const twoSlots = await generate(session, '2026-11-20', '09:00', '09:40');
  assertProposed(twoSlots('A01'), '2026-11-20T09:00:00+07:00');
  assertProposed(twoSlots('A03'), '2026-11-20T09:20:00+07:00');

  // One minute less: only s-1 is left, and A01 was submitted first.
  const oneSlot = await generate(session, '2026-11-20', '09:00', '09:39');
  assertProposed(oneSlot('A01'), '2026-11-20T09:00:00+07:00');
  assertUnassigned(oneSlot('A03'), 'for 09:00-09:39');
});

test('R5 generate tries the earliest slot first, whichever interviewer has it', async (t) => {
  const session = await executiveApi(t);
  await shortlist(session, 'A01');

  // Each interviewer has the earliest slot once, so the order in which the interviewers are read cannot decide the result.
  const earliestSlotWith = async (earlyInterviewer, lateInterviewer) => {
    await setupInterview(session, [
      { userId: lateInterviewer, positions: ['p-content'], availableSlots: ['s-2'] },
      { userId: earlyInterviewer, positions: ['p-content'], availableSlots: ['s-1'] }
    ]);
    const entryOf = await generate(session, '2026-11-20', '09:00', '10:00');
    assertProposed(entryOf('A01'), '2026-11-20T09:00:00+07:00');
    assert.equal(entryOf('A01').interviewerId, earlyInterviewer);
  };

  await earliestSlotWith('u-int-comms', 'u-int-content');
  await earliestSlotWith('u-int-content', 'u-int-comms');
});
