import assert from 'node:assert/strict';
import test from 'node:test';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';
import { signIn } from './sign-in.js';

const secret = 'test-jwt-secret';
const environment = {
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: secret,
  APP_TODAY: '2026-11-18',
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

test('SETUP the Executive saves the setup of c-2026 and reads it back', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(execSignIn.status, 200);
  const token = execSignIn.body.token;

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

  const putResponse = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: setupData,
  });
  assert.equal(putResponse.status, 200);
  assert.equal(putResponse.body.campaignId, 'c-2026');
  assert.equal(putResponse.body.slotDuration, 20);
  assert.equal(putResponse.body.slots.length, 3);
  assert.equal(putResponse.body.slots[0].id, 's-1');
  assert.equal(putResponse.body.slots[1].id, 's-2');
  assert.equal(putResponse.body.slots[2].id, 's-3');
  assert.equal(putResponse.body.rooms.length, 2);
  assert.equal(putResponse.body.interviewers.length, 2);

  const getResponse = await api.get('/api/campaigns/c-2026/interview-setup', { token });
  assert.equal(getResponse.status, 200);
  assert.deepEqual(getResponse.body, putResponse.body);
});

test('SETUP slot duration must be 15, 20 or 30', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(execSignIn.status, 200);
  const token = execSignIn.body.token;

  // Try with 25 (invalid)
  const invalid25 = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 25,
      slots: [{ start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:25:00+07:00' }],
      rooms: ['Room A-101'],
      interviewers: [],
    },
  });
  assert.equal(invalid25.status, 400);
  assert.equal(invalid25.body.error.code, 'VALIDATION');
  assert.ok(invalid25.body.error.fields.slotDuration);
  assert.match(invalid25.body.error.fields.slotDuration, /15, 20, or 30/i);

  // Try with a string (invalid)
  const invalidString = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 'twenty',
      slots: [{ start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' }],
      rooms: ['Room A-101'],
      interviewers: [],
    },
  });
  assert.equal(invalidString.status, 400);
  assert.equal(invalidString.body.error.code, 'VALIDATION');
  assert.ok(invalidString.body.error.fields.slotDuration);

  // Try with 20 (valid)
  const valid = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 20,
      slots: [{ start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' }],
      rooms: ['Room A-101'],
      interviewers: [],
    },
  });
  assert.equal(valid.status, 200);
  assert.equal(valid.body.slotDuration, 20);
});

test('SETUP every slot needs a start before its end, and the slot list cannot be empty', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(execSignIn.status, 200);
  const token = execSignIn.body.token;

  // Empty slots array
  const emptySlots = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 20,
      slots: [],
      rooms: ['Room A-101'],
      interviewers: [],
    },
  });
  assert.equal(emptySlots.status, 400);
  assert.equal(emptySlots.body.error.code, 'VALIDATION');
  assert.ok(emptySlots.body.error.fields.slots);

  // Slot with end before start
  const endBeforeStart = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 20,
      slots: [{ start: '2026-11-20T09:20:00+07:00', end: '2026-11-20T09:00:00+07:00' }],
      rooms: ['Room A-101'],
      interviewers: [],
    },
  });
  assert.equal(endBeforeStart.status, 400);
  assert.equal(endBeforeStart.body.error.code, 'VALIDATION');
  assert.ok(endBeforeStart.body.error.fields['slots[0].end']);

  // Valid slots
  const validSlots = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 20,
      slots: [{ start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' }],
      rooms: ['Room A-101'],
      interviewers: [],
    },
  });
  assert.equal(validSlots.status, 200);
  assert.equal(validSlots.body.slots.length, 1);
});

test('SETUP rooms must come from the fixed list and cannot be empty', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(execSignIn.status, 200);
  const token = execSignIn.body.token;

  // Empty rooms array
  const emptyRooms = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 20,
      slots: [{ start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' }],
      rooms: [],
      interviewers: [],
    },
  });
  assert.equal(emptyRooms.status, 400);
  assert.equal(emptyRooms.body.error.code, 'VALIDATION');
  assert.ok(emptyRooms.body.error.fields.rooms);

  // Invalid room name
  const invalidRoom = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 20,
      slots: [{ start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' }],
      rooms: ['Room Z-999'],
      interviewers: [],
    },
  });
  assert.equal(invalidRoom.status, 400);
  assert.equal(invalidRoom.body.error.code, 'VALIDATION');
  assert.ok(invalidRoom.body.error.fields.rooms);

  // Valid rooms from the fixed list
  const validRooms = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 20,
      slots: [{ start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' }],
      rooms: ['Room A-101', 'Room B-202'],
      interviewers: [],
    },
  });
  assert.equal(validRooms.status, 200);
  assert.equal(validRooms.body.rooms.length, 2);
});

test('SETUP interviewer availability may name only slots of this setup', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(execSignIn.status, 200);
  const token = execSignIn.body.token;

  // Try with slot id that doesn't exist in this request
  const invalidSlotId = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 20,
      slots: [{ start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' }],
      rooms: ['Room A-101'],
      interviewers: [
        {
          userId: 'u-int-content',
          positions: ['p-content'],
          availableSlots: ['s-99'],
        },
      ],
    },
  });
  assert.equal(invalidSlotId.status, 400);
  assert.equal(invalidSlotId.body.error.code, 'VALIDATION');
  assert.ok(invalidSlotId.body.error.fields['interviewers[0].availableSlots']);

  // Valid with correct slot ids
  const validSlotIds = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 20,
      slots: [
        { start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' },
        { start: '2026-11-20T09:20:00+07:00', end: '2026-11-20T09:40:00+07:00' },
      ],
      rooms: ['Room A-101'],
      interviewers: [
        {
          userId: 'u-int-content',
          positions: ['p-content'],
          availableSlots: ['s-1', 's-2'],
        },
      ],
    },
  });
  assert.equal(validSlotIds.status, 200);
  assert.equal(validSlotIds.body.interviewers[0].availableSlots.length, 2);
});

test('SETUP only the Executive may read or save the setup', async (t) => {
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

  const setupBody = {
    slotDuration: 20,
    slots: [{ start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' }],
    rooms: ['Room A-101'],
    interviewers: [],
  };

  // No token
  const getNoToken = await api.get('/api/campaigns/c-2026/interview-setup');
  assert.equal(getNoToken.status, 401);
  assert.equal(getNoToken.body.error.code, 'UNAUTHENTICATED');

  const putNoToken = await api.put('/api/campaigns/c-2026/interview-setup', { body: setupBody });
  assert.equal(putNoToken.status, 401);
  assert.equal(putNoToken.body.error.code, 'UNAUTHENTICATED');

  // Student A
  const getStudentA = await api.get('/api/campaigns/c-2026/interview-setup', { token: studentAToken });
  assert.equal(getStudentA.status, 403);
  assert.equal(getStudentA.body.error.code, 'FORBIDDEN');

  const putStudentA = await api.put('/api/campaigns/c-2026/interview-setup', {
    token: studentAToken,
    body: setupBody,
  });
  assert.equal(putStudentA.status, 403);
  assert.equal(putStudentA.body.error.code, 'FORBIDDEN');

  // Interviewer
  const getIntContent = await api.get('/api/campaigns/c-2026/interview-setup', { token: intContentToken });
  assert.equal(getIntContent.status, 403);
  assert.equal(getIntContent.body.error.code, 'FORBIDDEN');

  const putIntContent = await api.put('/api/campaigns/c-2026/interview-setup', {
    token: intContentToken,
    body: setupBody,
  });
  assert.equal(putIntContent.status, 403);
  assert.equal(putIntContent.body.error.code, 'FORBIDDEN');

  // Executive (should succeed)
  const getExec = await api.get('/api/campaigns/c-2026/interview-setup', { token: execToken });
  assert.equal(getExec.status, 200);

  const putExec = await api.put('/api/campaigns/c-2026/interview-setup', {
    token: execToken,
    body: setupBody,
  });
  assert.equal(putExec.status, 200);
});

test('SETUP the slot list is for Applicant and Executive, not for an Interviewer', async (t) => {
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

  // First save a setup so there are slots to retrieve
  await api.put('/api/campaigns/c-2026/interview-setup', {
    token: execToken,
    body: {
      slotDuration: 20,
      slots: [
        { start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' },
        { start: '2026-11-20T09:20:00+07:00', end: '2026-11-20T09:40:00+07:00' },
      ],
      rooms: ['Room A-101'],
      interviewers: [],
    },
  });

  // No token
  const noToken = await api.get('/api/campaigns/c-2026/slots');
  assert.equal(noToken.status, 401);
  assert.equal(noToken.body.error.code, 'UNAUTHENTICATED');

  // Interviewer (should be forbidden)
  const intContent = await api.get('/api/campaigns/c-2026/slots', { token: intContentToken });
  assert.equal(intContent.status, 403);
  assert.equal(intContent.body.error.code, 'FORBIDDEN');

  // Applicant (should succeed)
  const studentA = await api.get('/api/campaigns/c-2026/slots', { token: studentAToken });
  assert.equal(studentA.status, 200);
  assert.equal(studentA.body.slotDuration, 20);
  assert.equal(studentA.body.slots.length, 2);

  // Executive (should succeed)
  const exec = await api.get('/api/campaigns/c-2026/slots', { token: execToken });
  assert.equal(exec.status, 200);
  assert.equal(exec.body.slotDuration, 20);
  assert.equal(exec.body.slots.length, 2);
});

test('SETUP an unknown campaign id is 404 on all three endpoints', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  const studentASignIn = await signIn(api, 'studenta@clubflow.test', 'studenta-demo');

  assert.equal(execSignIn.status, 200);
  assert.equal(studentASignIn.status, 200);

  const execToken = execSignIn.body.token;
  const studentAToken = studentASignIn.body.token;

  // First verify c-2026 works (200)
  const getKnown = await api.get('/api/campaigns/c-2026/interview-setup', { token: execToken });
  assert.equal(getKnown.status, 200);

  const putKnown = await api.put('/api/campaigns/c-2026/interview-setup', {
    token: execToken,
    body: {
      slotDuration: 20,
      slots: [{ start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' }],
      rooms: ['Room A-101'],
      interviewers: [],
    },
  });
  assert.equal(putKnown.status, 200);

  const getSlotsKnown = await api.get('/api/campaigns/c-2026/slots', { token: studentAToken });
  assert.equal(getSlotsKnown.status, 200);

  // Now test unknown campaign (404)
  const getUnknown = await api.get('/api/campaigns/c-unknown/interview-setup', { token: execToken });
  assert.equal(getUnknown.status, 404);
  assert.equal(getUnknown.body.error.code, 'NOT_FOUND');

  const putUnknown = await api.put('/api/campaigns/c-unknown/interview-setup', {
    token: execToken,
    body: {
      slotDuration: 20,
      slots: [{ start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' }],
      rooms: ['Room A-101'],
      interviewers: [],
    },
  });
  assert.equal(putUnknown.status, 404);
  assert.equal(putUnknown.body.error.code, 'NOT_FOUND');

  const getSlotsUnknown = await api.get('/api/campaigns/c-unknown/slots', { token: studentAToken });
  assert.equal(getSlotsUnknown.status, 404);
  assert.equal(getSlotsUnknown.body.error.code, 'NOT_FOUND');
});

test('SETUP broken JSON is 400, and an unknown field is refused or ignored, never stored', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(execSignIn.status, 200);
  const token = execSignIn.body.token;

  // Broken JSON
  const brokenJson = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    headers: { 'content-type': 'application/json' },
    body: '{ "slotDuration": 20, "slots": [',
  });
  assert.equal(brokenJson.status, 400);
  assert.equal(brokenJson.body.error.code, 'INVALID_JSON');

  // Unknown field (should be refused or ignored, never stored)
  const unknownField = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 20,
      slots: [{ start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' }],
      rooms: ['Room A-101'],
      interviewers: [],
      unknownField: 'should not be stored',
    },
  });
  // Either 400 or 200, but if 200, the unknown field should not be in the response
  if (unknownField.status === 200) {
    assert.equal(unknownField.body.unknownField, undefined);
  } else {
    assert.equal(unknownField.status, 400);
    assert.equal(unknownField.body.error.code, 'VALIDATION');
  }

  // Valid request succeeds
  const valid = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 20,
      slots: [{ start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' }],
      rooms: ['Room A-101'],
      interviewers: [],
    },
  });
  assert.equal(valid.status, 200);
});

test('SETUP missing required field slotDuration is 400', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(execSignIn.status, 200);
  const token = execSignIn.body.token;

  const missing = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slots: [{ start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' }],
      rooms: ['Room A-101'],
      interviewers: [],
    },
  });
  assert.equal(missing.status, 400);
  assert.equal(missing.body.error.code, 'VALIDATION');
  assert.ok(missing.body.error.fields.slotDuration);

  const valid = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 20,
      slots: [{ start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' }],
      rooms: ['Room A-101'],
      interviewers: [],
    },
  });
  assert.equal(valid.status, 200);
});

test('SETUP invalid position id in interviewers is refused', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(execSignIn.status, 200);
  const token = execSignIn.body.token;

  const invalidPosition = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 20,
      slots: [{ start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' }],
      rooms: ['Room A-101'],
      interviewers: [
        {
          userId: 'u-int-content',
          positions: ['p-nonexistent'],
          availableSlots: [],
        },
      ],
    },
  });
  assert.equal(invalidPosition.status, 400);
  assert.equal(invalidPosition.body.error.code, 'VALIDATION');
  assert.ok(invalidPosition.body.error.fields['interviewers[0].positions']);

  const valid = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 20,
      slots: [{ start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' }],
      rooms: ['Room A-101'],
      interviewers: [
        {
          userId: 'u-int-content',
          positions: ['p-content'],
          availableSlots: [],
        },
      ],
    },
  });
  assert.equal(valid.status, 200);
});

test('SETUP invalid userId in interviewers is 404', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(execSignIn.status, 200);
  const token = execSignIn.body.token;

  const invalidUser = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 20,
      slots: [{ start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' }],
      rooms: ['Room A-101'],
      interviewers: [
        {
          userId: 'u-nonexistent',
          positions: ['p-content'],
          availableSlots: [],
        },
      ],
    },
  });
  assert.equal(invalidUser.status, 404);
  assert.equal(invalidUser.body.error.code, 'NOT_FOUND');

  const valid = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 20,
      slots: [{ start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' }],
      rooms: ['Room A-101'],
      interviewers: [
        {
          userId: 'u-int-content',
          positions: ['p-content'],
          availableSlots: [],
        },
      ],
    },
  });
  assert.equal(valid.status, 200);
});

test('SETUP empty positions array in interviewers is refused', async (t) => {
  const api = await seededApi(t);
  const execSignIn = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(execSignIn.status, 200);
  const token = execSignIn.body.token;

  const emptyPositions = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 20,
      slots: [{ start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' }],
      rooms: ['Room A-101'],
      interviewers: [
        {
          userId: 'u-int-content',
          positions: [],
          availableSlots: [],
        },
      ],
    },
  });
  assert.equal(emptyPositions.status, 400);
  assert.equal(emptyPositions.body.error.code, 'VALIDATION');
  assert.ok(emptyPositions.body.error.fields['interviewers[0].positions']);

  const valid = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 20,
      slots: [{ start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' }],
      rooms: ['Room A-101'],
      interviewers: [
        {
          userId: 'u-int-content',
          positions: ['p-content'],
          availableSlots: [],
        },
      ],
    },
  });
  assert.equal(valid.status, 200);
});
