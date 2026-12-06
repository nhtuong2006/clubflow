import assert from 'node:assert/strict';
import test from 'node:test';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';

const environment = {
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: 'test-jwt-secret',
  APP_TODAY: '2026-11-14',
  CORS_ORIGIN: 'http://localhost:5173'
};

const accounts = {
  executive: { email: 'exec@clubflow.test', password: 'exec-demo' },
  studentA: { email: 'studenta@clubflow.test', password: 'studenta-demo' }
};

const campaign = {
  name: 'SAB Recruitment 2026',
  club: 'Student Activities Board (SAB)',
  description: 'Join our student community and help organize creative campus events, lead impactful multimedia storytelling, and foster campus life across university cohorts.',
  instructions: 'complete the form, submit a motivation statement (max 300 words), and attach your CV as a PDF (max 5 MB).',
  opensAt: '2026-11-02T00:00:00+07:00',
  closesAt: '2026-11-15T00:00:00+07:00',
  positions: [
    {
      id: 'p-content',
      department: 'Media & Communications',
      title: 'Content Team Specialist',
      quota: 3,
      description: 'Write engaging social media posts, press copy, and brainstorm thematic campaign narratives.',
      requirements: 'Strong copywriting skills, familiarity with university channels, creative storytelling'
    },
    {
      id: 'p-events',
      department: 'Logistics & Planning',
      title: 'Event Operations Coordinator',
      quota: 5,
      description: 'Support on-ground logistics, venue booking coordination, and stage management during events.',
      requirements: 'Teamwork, problem-solving under pressure, on-site event coordination experience'
    },
    {
      id: 'p-design',
      department: 'Creative Arts',
      title: 'Media & Visual Designer',
      quota: 2,
      description: 'Produce poster designs, stage visuals, digital flyers, and assist with club event photography.',
      requirements: 'Proficiency in Canva / Adobe Creative Suite, basic photography, visual design portfolio'
    },
    {
      id: 'p-communications',
      department: 'Media & Communications',
      title: 'Communications Officer',
      quota: 2,
      description: "Write announcements, run the club's social channels and answer applicants' questions.",
      requirements: 'Clear writing, reliable replies, basic social-media experience.'
    }
  ]
};

function copied(value) {
  return JSON.parse(JSON.stringify(value));
}

function updateBody(changes = {}) {
  return { ...copied(campaign), ...changes };
}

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

function assertValidation(response, field) {
  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, 'VALIDATION');
  assert.equal(typeof response.body.error.fields[field], 'string');
}

async function apply(api, token, positionId) {
  return api.upload('/api/applications', {
    token,
    fields: {
      campaignId: 'c-2026',
      positionId,
      studentId: '24127000',
      studentEmail: 'studenta@clubflow.test',
      statement: 'I would like to contribute to the SAB recruitment campaign.',
      availability: '["s-1","s-3"]',
      phone: '0901234567'
    },
    file: { name: 'cv.pdf', type: 'application/pdf', bytes: Buffer.from('%PDF-1.7\\n') }
  });
}

test('R1 closing a published campaign early stops applications', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  const student = await tokenFor(api, accounts.studentA);

  const before = await api.get('/api/campaigns/current');
  assert.equal(before.status, 200);
  assert.equal(before.body.acceptingApplications, true);
  assert.equal((await apply(api, student, 'p-events')).status, 201);

  const changed = await api.put('/api/campaigns/c-2026', {
    token: executive,
    body: updateBody({ closesAt: '2026-11-14T00:00:00+07:00' })
  });
  assert.equal(changed.status, 200);
  assert.equal(changed.body.closesAt, '2026-11-14T00:00:00+07:00');
  assert.equal(changed.body.status, 'published');
  assert.equal(changed.body.acceptingApplications, false);

  const current = await api.get('/api/campaigns/current');
  assert.equal(current.status, 200);
  assert.equal(current.body.closesAt, '2026-11-14T00:00:00+07:00');
  assert.equal(current.body.status, 'published');
  assert.equal(current.body.acceptingApplications, false);

  const refused = await apply(api, student, 'p-design');
  assert.equal(refused.status, 409);
  assert.equal(refused.body.error.code, 'CONFLICT');
  assert.equal(refused.body.error.message, 'This campaign is no longer accepting applications.');
});

test('R1 a published campaign may add positions and increase quotas', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  const added = {
    id: 'p-outreach',
    department: 'Community',
    title: 'Outreach Coordinator',
    quota: 1,
    description: 'Build relationships with students and campus partners.',
    requirements: 'Clear communication and reliable follow-through.'
  };

  const withPosition = await api.put('/api/campaigns/c-2026', {
    token: executive,
    body: updateBody({ positions: [...copied(campaign.positions), added] })
  });
  assert.equal(withPosition.status, 200);
  assert.deepEqual(
    withPosition.body.positions.filter((position) => position.id !== added.id),
    campaign.positions
  );
  assert.deepEqual(
    withPosition.body.positions.find((position) => position.id === added.id),
    added
  );

  const increasedPositions = copied(withPosition.body.positions);
  increasedPositions.find((position) => position.id === 'p-content').quota = 4;
  const increased = await api.put('/api/campaigns/c-2026', {
    token: executive,
    body: updateBody({ positions: increasedPositions })
  });
  assert.equal(increased.status, 200);
  assert.equal(increased.body.positions.find((position) => position.id === 'p-content').quota, 4);
  assert.deepEqual(
    increased.body.positions.filter((position) => position.id !== 'p-content'),
    withPosition.body.positions.filter((position) => position.id !== 'p-content')
  );
});

test('R1 published campaign refuses changes other than positions, quota increases, and closesAt', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  const before = (await api.get('/api/campaigns/current')).body;

  const renamed = await api.put('/api/campaigns/c-2026', { token: executive, body: updateBody({ name: 'Different name' }) });
  assertValidation(renamed, 'name');
  assert.deepEqual((await api.get('/api/campaigns/current')).body, before);

  const loweredPositions = copied(campaign.positions);
  loweredPositions[0].quota = 2;
  const lowered = await api.put('/api/campaigns/c-2026', { token: executive, body: updateBody({ positions: loweredPositions }) });
  assertValidation(lowered, 'positions[0].quota');
  assert.deepEqual((await api.get('/api/campaigns/current')).body, before);

  const retitledPositions = copied(campaign.positions);
  retitledPositions[0].title = 'Different title';
  const retitled = await api.put('/api/campaigns/c-2026', { token: executive, body: updateBody({ positions: retitledPositions }) });
  assertValidation(retitled, 'positions[0].title');
  assert.deepEqual((await api.get('/api/campaigns/current')).body, before);

  const closesEarly = await api.put('/api/campaigns/c-2026', {
    token: executive,
    body: updateBody({ closesAt: '2026-11-14T00:00:00+07:00' })
  });
  assert.equal(closesEarly.status, 200);
});

test('R1 published campaign cannot remove a position with applications', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  const before = (await api.get('/api/campaigns/current')).body;

  const removed = await api.put('/api/campaigns/c-2026', {
    token: executive,
    body: updateBody({ positions: copied(campaign.positions).filter((position) => position.id !== 'p-content') })
  });
  assert.equal(removed.status, 409);
  assert.equal(removed.body.error.code, 'CONFLICT');
  assert.equal(removed.body.error.message, 'Position p-content cannot be removed because it has applications.');
  assert.deepEqual((await api.get('/api/campaigns/current')).body, before);

  const allowed = await api.put('/api/campaigns/c-2026', {
    token: executive,
    body: updateBody({ closesAt: '2026-11-14T00:00:00+07:00' })
  });
  assert.equal(allowed.status, 200);
});

test('R1 only the Executive updates a published campaign and unknown campaigns are absent', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  const student = await tokenFor(api, accounts.studentA);
  const allowed = updateBody({ closesAt: '2026-11-14T00:00:00+07:00' });

  assert.equal((await api.put('/api/campaigns/c-2026', { token: student, body: allowed })).status, 403);
  assert.equal((await api.put('/api/campaigns/c-2026', { body: allowed })).status, 401);
  assert.equal((await api.put('/api/campaigns/c-unknown', { token: executive, body: allowed })).status, 404);
  assert.equal((await api.put('/api/campaigns/c-2026', { token: executive, body: allowed })).status, 200);
});
