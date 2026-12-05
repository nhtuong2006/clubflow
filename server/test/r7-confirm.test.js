import assert from 'node:assert/strict';
import test from 'node:test';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';
import { signIn } from './sign-in.js';

const secret = 'test-jwt-secret';
// The campaign c-2026 runs 2026-11-02 to 2026-11-15. With APP_TODAY inside
// the window the campaign accepts applications; with APP_TODAY after the
// closing date the server reports acceptingApplications false (README.md,
// "Time"), which is the state confirmation requires. PUT /api/campaigns/:id
// is not used to close the campaign because the published-campaign limits
// are not implemented yet; the server decides from the date.
const openEnvironment = {
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: secret,
  APP_TODAY: '2026-11-10',
  CORS_ORIGIN: 'http://localhost:5173',
};
const closedEnvironment = {
  ...openEnvironment,
  APP_TODAY: '2026-11-18',
};

// One reset + seed per test, then the API may be (re)started with either
// APP_TODAY: open while the state is built, closed once the confirm runs.
async function lockedSeededDb(t) {
  t.after(await lockDb({ env: openEnvironment }));
  await resetDb({ env: openEnvironment });
  const seeded = await runSeed({ env: openEnvironment });
  assert.equal(seeded.code, 0, seeded.output);
}

async function startApiAs(t, env) {
  const api = await startApi({ env });
  t.after(() => api.stop());
  return api;
}

async function execToken(api) {
  const response = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(response.status, 200);
  return response.body.token;
}

const setupBody = {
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

async function putSetup(api, token) {
  return api.put('/api/campaigns/c-2026/interview-setup', { token, body: setupBody });
}

async function setupInterview(api, token) {
  const response = await putSetup(api, token);
  assert.equal(response.status, 200, JSON.stringify(response.body));
}

async function decide(api, token, applicationId, status) {
  const response = await api.post(`/api/applications/${applicationId}/decision`, {
    token,
    body: { status },
  });
  assert.equal(
    response.status,
    200,
    `deciding ${applicationId} (${status}) failed: ${JSON.stringify(response.body)}`
  );
  return response;
}

async function generateDraft(api, token, extra = {}) {
  const response = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token,
    body: {
      date: '2026-11-20',
      windowStart: '09:00',
      windowEnd: '12:00',
      slotDuration: 20,
      ...extra,
    },
  });
  assert.equal(response.status, 200, `generate failed: ${JSON.stringify(response.body)}`);
  return response.body;
}

const positions = [
  {
    id: 'p-content',
    department: 'Media & Communications',
    title: 'Content Team Specialist',
    quota: 3,
    description: 'Write engaging social media posts, press copy, and brainstorm thematic campaign narratives.',
    requirements: 'Strong copywriting skills, familiarity with university channels, creative storytelling',
  },
  {
    id: 'p-events',
    department: 'Logistics & Planning',
    title: 'Event Operations Coordinator',
    quota: 5,
    description: 'Support on-ground logistics, venue booking coordination, and stage management during events.',
    requirements: 'Teamwork, problem-solving under pressure, on-site event coordination experience',
  },
  {
    id: 'p-design',
    department: 'Creative Arts',
    title: 'Media & Visual Designer',
    quota: 2,
    description: 'Produce poster designs, stage visuals, digital flyers, and assist with club event photography.',
    requirements: 'Proficiency in Canva / Adobe Creative Suite, basic photography, visual design portfolio',
  },
  {
    id: 'p-communications',
    department: 'Media & Communications',
    title: 'Communications Officer',
    quota: 2,
    description: 'Write announcements, run the club\'s social channels and answer applicants\' questions.',
    requirements: 'Clear writing, reliable replies, basic social-media experience.',
  },
];

function campaignBody({ closesAt } = {}) {
  return {
    name: 'SAB Recruitment 2026',
    club: 'Student Activities Board (SAB)',
    description:
      'Join our student community and help organize creative campus events, lead impactful multimedia storytelling, and foster campus life across university cohorts.',
    instructions:
      'complete the form, submit a motivation statement (max 300 words), and attach your CV as a PDF (max 5 MB).',
    opensAt: '2026-11-02T00:00:00+07:00',
    closesAt: closesAt ?? '2026-11-16T00:00:00+07:00',
    positions,
  };
}

function entryByApplication(schedule, applicationId) {
  const entry = schedule.entries.find((e) => e.applicationId === applicationId);
  assert.ok(entry, `no entry for ${applicationId} in the schedule`);
  return entry;
}

async function patchEntry(api, token, entryId, body) {
  const response = await api.patch(`/api/schedule/entries/${entryId}`, { token, body });
  assert.equal(response.status, 200, `PATCH ${entryId} failed: ${JSON.stringify(response.body)}`);
  return response.body;
}

async function confirmSchedule(api, token) {
  return api.post('/api/campaigns/c-2026/schedule/confirm', { token });
}

// Shortlists A01 and A02, generates the draft and resolves the A02 entry
// to s-3, so the draft has two Proposed entries and no Conflict.
async function buildResolvedDraft(api, token) {
  await setupInterview(api, token);
  await decide(api, token, 'A01', 'shortlisted');
  await decide(api, token, 'A02', 'shortlisted');

  const draft = await generateDraft(api, token);
  const a02Entry = entryByApplication(draft, 'A02');
  const schedule = await patchEntry(api, token, a02Entry.id, {
    slotId: 's-3',
    room: 'Room B-202',
  });
  const a02 = entryByApplication(schedule, 'A02');
  assert.equal(a02.status, 'proposed', `A02's entry is ${a02.status}, not proposed`);
  const a01 = entryByApplication(schedule, 'A01');
  assert.equal(a01.status, 'proposed', `A01's entry is ${a01.status}, not proposed`);
  return schedule;
}

test('R7 confirm is refused with 409 while applications are still open', async (t) => {
  await lockedSeededDb(t);
  const api = await startApiAs(t, openEnvironment);
  const token = await execToken(api);

  await buildResolvedDraft(api, token);

  // The campaign is still accepting applications on 2026-11-10 (it closes
  // on 2026-11-15).
  const current = await api.get('/api/campaigns/current');
  assert.equal(current.status, 200);
  assert.equal(current.body.acceptingApplications, true, 'the campaign should still be open');

  const refused = await confirmSchedule(api, token);
  assert.equal(refused.status, 409, `confirm while open: ${JSON.stringify(refused.body)}`);
  assert.equal(refused.body.error.code, 'CONFLICT');
  assert.ok(
    /campaign|application|accepting|c-2026/i.test(refused.body.error.message),
    `the message does not name the campaign or the applications: ${refused.body.error.message}`
  );

  // The request that must succeed: with the applications closed (the same
  // database, the server's today past the closing date), confirm.
  await api.stop();
  const closedApi = await startApiAs(t, closedEnvironment);
  const closedNow = await closedApi.get('/api/campaigns/current', { token });
  assert.equal(closedNow.status, 200);
  assert.equal(closedNow.body.acceptingApplications, false, 'the campaign should be closed');

  const confirmed = await confirmSchedule(closedApi, token);
  assert.equal(confirmed.status, 200, `confirm after closing: ${JSON.stringify(confirmed.body)}`);
});

test('R7 confirm is refused with 409 naming the applications while one is still submitted', async (t) => {
  await lockedSeededDb(t);
  const api = await startApiAs(t, openEnvironment);
  const token = await execToken(api);

  await setupInterview(api, token);
  // A01 is decided; A02 is still submitted.
  await decide(api, token, 'A01', 'shortlisted');

  const draft = await generateDraft(api, token);
  assert.equal(draft.entries.length, 1, 'the draft was expected to cover A01 only');
  await api.stop();

  const closedApi = await startApiAs(t, closedEnvironment);
  const closedNow = await closedApi.get('/api/campaigns/current', { token });
  assert.equal(closedNow.body.acceptingApplications, false);

  const refused = await confirmSchedule(closedApi, token);
  assert.equal(refused.status, 409, `confirm with A02 submitted: ${JSON.stringify(refused.body)}`);
  assert.equal(refused.body.error.code, 'CONFLICT');
  assert.ok(
    /A02|submitted|application/i.test(refused.body.error.message),
    `the message does not name the submitted application: ${refused.body.error.message}`
  );

  // The request that must succeed: review A02, rebuild the draft over both
  // shortlisted applications, then confirm.
  await decide(closedApi, token, 'A02', 'shortlisted');
  const rebuilt = await generateDraft(closedApi, token, { confirm: true });
  const a02Entry = entryByApplication(rebuilt, 'A02');
  const schedule = await patchEntry(closedApi, token, a02Entry.id, {
    slotId: 's-3',
    room: 'Room B-202',
  });
  assert.equal(entryByApplication(schedule, 'A02').status, 'proposed');
  assert.equal(entryByApplication(schedule, 'A01').status, 'proposed');

  const confirmed = await confirmSchedule(closedApi, token);
  assert.equal(confirmed.status, 200, `confirm after reviewing: ${JSON.stringify(confirmed.body)}`);
});

test('R7 confirm is refused with 409 naming the entries while one is Unassigned or in Conflict', async (t) => {
  await lockedSeededDb(t);
  const api = await startApiAs(t, openEnvironment);
  const token = await execToken(api);

  await setupInterview(api, token);
  await decide(api, token, 'A01', 'shortlisted');
  await decide(api, token, 'A02', 'shortlisted');

  // The raw draft: the A02 entry is in Conflict against the A01 entry at s-1.
  const draft = await generateDraft(api, token);
  const a02Entry = entryByApplication(draft, 'A02');
  assert.equal(a02Entry.status, 'conflict', 'the draft was expected to hold a Conflict');
  await api.stop();

  const closedApi = await startApiAs(t, closedEnvironment);
  const closedNow = await closedApi.get('/api/campaigns/current', { token });
  assert.equal(closedNow.body.acceptingApplications, false);

  // Refused while one entry is in Conflict.
  const conflictRefusal = await confirmSchedule(closedApi, token);
  assert.equal(conflictRefusal.status, 409, JSON.stringify(conflictRefusal.body));
  assert.equal(conflictRefusal.body.error.code, 'CONFLICT');
  assert.ok(
    conflictRefusal.body.error.message.includes(a02Entry.id),
    `the message does not name the conflicting entry: ${conflictRefusal.body.error.message}`
  );

  // Refused while one entry is Unassigned: clear the entry's slot and room.
  const unassigned = await patchEntry(closedApi, token, a02Entry.id, {
    slotId: null,
    room: null,
  });
  assert.equal(
    entryByApplication(unassigned, 'A02').status,
    'unassigned',
    'the entry was expected to be Unassigned'
  );

  const unassignedRefusal = await confirmSchedule(closedApi, token);
  assert.equal(unassignedRefusal.status, 409, JSON.stringify(unassignedRefusal.body));
  assert.equal(unassignedRefusal.body.error.code, 'CONFLICT');
  assert.ok(
    unassignedRefusal.body.error.message.includes(a02Entry.id),
    `the message does not name the unassigned entry: ${unassignedRefusal.body.error.message}`
  );

  // The request that must succeed: resolve the entry, then confirm.
  const schedule = await patchEntry(closedApi, token, a02Entry.id, {
    slotId: 's-3',
    room: 'Room B-202',
  });
  assert.equal(entryByApplication(schedule, 'A02').status, 'proposed');
  assert.equal(entryByApplication(schedule, 'A01').status, 'proposed');

  const confirmed = await confirmSchedule(closedApi, token);
  assert.equal(confirmed.status, 200, `confirm after resolving: ${JSON.stringify(confirmed.body)}`);
});

test('R7 confirm succeeds when every condition holds and returns the confirmed schedule', async (t) => {
  await lockedSeededDb(t);
  const api = await startApiAs(t, openEnvironment);
  const token = await execToken(api);

  const draft = await buildResolvedDraft(api, token);
  const a01Entry = entryByApplication(draft, 'A01');
  await api.stop();

  const closedApi = await startApiAs(t, closedEnvironment);
  const closedNow = await closedApi.get('/api/campaigns/current', { token });
  assert.equal(closedNow.body.acceptingApplications, false);

  const confirmed = await confirmSchedule(closedApi, token);
  assert.equal(confirmed.status, 200, `confirm: ${JSON.stringify(confirmed.body)}`);

  const schedule = confirmed.body;
  assert.equal(schedule.campaignId, 'c-2026');
  assert.equal(schedule.state, 'confirmed', `state: ${schedule.state}`);
  assert.ok(Array.isArray(schedule.entries), 'entries is not an array');
  assert.equal(schedule.entries.length, 2, `entries: ${schedule.entries.length}`);

  for (const entry of schedule.entries) {
    assert.equal(entry.status, 'confirmed', `entry ${entry.id} is ${entry.status}, not confirmed`);
    assert.equal(entry.reason, null, `entry ${entry.id} has reason ${entry.reason}`);
    assert.ok(entry.start, `entry ${entry.id} has no start`);
    assert.ok(entry.room, `entry ${entry.id} has no room`);
  }

  const confirmedA01 = entryByApplication(schedule, 'A01');
  assert.equal(confirmedA01.id, a01Entry.id);

  assert.equal(schedule.summary.confirmed, 2, `summary: ${JSON.stringify(schedule.summary)}`);
  assert.equal(schedule.summary.proposed, 0);
  assert.equal(schedule.summary.unassigned, 0);
  assert.equal(schedule.summary.conflict, 0);
  assert.equal(schedule.summary.total, 2);
});

test('R7 after confirmation a PATCH, a second generate, a setup PUT and a save all answer 409', async (t) => {
  await lockedSeededDb(t);
  const api = await startApiAs(t, openEnvironment);
  const token = await execToken(api);

  const draft = await buildResolvedDraft(api, token);
  const a01Entry = entryByApplication(draft, 'A01');
  await api.stop();

  const closedApi = await startApiAs(t, closedEnvironment);
  const closedNow = await closedApi.get('/api/campaigns/current', { token });
  assert.equal(closedNow.body.acceptingApplications, false);

  const confirmed = await confirmSchedule(closedApi, token);
  assert.equal(confirmed.status, 200, `confirm: ${JSON.stringify(confirmed.body)}`);
  assert.equal(confirmed.body.state, 'confirmed');

  // PATCH of an entry.
  const patched = await closedApi.patch(`/api/schedule/entries/${a01Entry.id}`, {
    token,
    body: { room: 'Room A-101' },
  });
  assert.equal(patched.status, 409, `PATCH after confirmation: ${JSON.stringify(patched.body)}`);
  assert.equal(patched.body.error.code, 'CONFLICT');

  // A second generate, with confirm: true in the body.
  const regenerated = await closedApi.post('/api/campaigns/c-2026/schedule/generate', {
    token,
    body: {
      date: '2026-11-20',
      windowStart: '09:00',
      windowEnd: '12:00',
      slotDuration: 20,
      confirm: true,
    },
  });
  assert.equal(regenerated.status, 409, `generate after confirmation: ${JSON.stringify(regenerated.body)}`);
  assert.equal(regenerated.body.error.code, 'CONFLICT');

  // A PUT of the interview setup.
  const setup = await putSetup(closedApi, token);
  assert.equal(setup.status, 409, `setup PUT after confirmation: ${JSON.stringify(setup.body)}`);
  assert.equal(setup.body.error.code, 'CONFLICT');

  // A save.
  const saved = await closedApi.post('/api/campaigns/c-2026/schedule/save', { token });
  assert.equal(saved.status, 409, `save after confirmation: ${JSON.stringify(saved.body)}`);
  assert.equal(saved.body.error.code, 'CONFLICT');
});

test('R7 after confirmation a PUT of the campaign and a decision on an application answer 409', async (t) => {
  await lockedSeededDb(t);
  const api = await startApiAs(t, openEnvironment);
  const token = await execToken(api);

  await buildResolvedDraft(api, token);
  await api.stop();

  const closedApi = await startApiAs(t, closedEnvironment);

  const confirmed = await confirmSchedule(closedApi, token);
  assert.equal(confirmed.status, 200, `confirm: ${JSON.stringify(confirmed.body)}`);
  assert.equal(confirmed.body.state, 'confirmed');

  // A PUT of the campaign (extending closesAt, a change that is normally
  // allowed on a published campaign).
  const put = await closedApi.put('/api/campaigns/c-2026', {
    token,
    body: campaignBody({ closesAt: '2026-11-16T00:00:00+07:00' }),
  });
  assert.equal(put.status, 409, `campaign PUT after confirmation: ${JSON.stringify(put.body)}`);
  assert.equal(put.body.error.code, 'CONFLICT');

  // A decision on an application of the same campaign.
  const decision = await closedApi.post('/api/applications/A01/decision', {
    token,
    body: { status: 'rejected' },
  });
  assert.equal(decision.status, 409, `decision after confirmation: ${JSON.stringify(decision.body)}`);
  assert.equal(decision.body.error.code, 'CONFLICT');
});

test('R7 only the Executive may confirm', async (t) => {
  await lockedSeededDb(t);
  const api = await startApiAs(t, openEnvironment);

  const token = await execToken(api);

  const studentA = await signIn(api, 'studenta@clubflow.test', 'studenta-demo');
  const intContent = await signIn(api, 'int-content@clubflow.test', 'int-content-demo');
  assert.equal(studentA.status, 200);
  assert.equal(intContent.status, 200);

  await buildResolvedDraft(api, token);
  await api.stop();

  const closedApi = await startApiAs(t, closedEnvironment);
  const closedNow = await closedApi.get('/api/campaigns/current', { token });
  assert.equal(closedNow.body.acceptingApplications, false);

  // No token.
  const noToken = await confirmSchedule(closedApi, null);
  assert.equal(noToken.status, 401, `no token: ${JSON.stringify(noToken.body)}`);
  assert.equal(noToken.body.error.code, 'UNAUTHENTICATED');

  // Student A.
  const asStudent = await confirmSchedule(closedApi, studentA.body.token);
  assert.equal(asStudent.status, 403, `studentA: ${JSON.stringify(asStudent.body)}`);
  assert.equal(asStudent.body.error.code, 'FORBIDDEN');

  // Interviewer.
  const asInterviewer = await confirmSchedule(closedApi, intContent.body.token);
  assert.equal(asInterviewer.status, 403, `int-content: ${JSON.stringify(asInterviewer.body)}`);
  assert.equal(asInterviewer.body.error.code, 'FORBIDDEN');

  // The Executive confirms in the same test.
  const confirmed = await confirmSchedule(closedApi, token);
  assert.equal(confirmed.status, 200, `exec confirm: ${JSON.stringify(confirmed.body)}`);
  assert.equal(confirmed.body.state, 'confirmed');
});
