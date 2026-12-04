import assert from 'node:assert/strict';
import test from 'node:test';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';

const environment = {
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: 'test-jwt-secret',
  APP_TODAY: '2026-11-18',
  CORS_ORIGIN: 'http://localhost:5173',
};

const accounts = {
  executive: { email: 'exec@clubflow.test', password: 'exec-demo' },
  studentA: { email: 'studenta@clubflow.test', password: 'studenta-demo' },
  interviewer: { email: 'int-content@clubflow.test', password: 'int-content-demo' },
};

const currentCampaign = {
  id: 'c-2026',
  name: 'SAB Recruitment 2026',
  club: 'Student Activities Board (SAB)',
  description: 'Join our student community and help organize creative campus events, lead impactful multimedia storytelling, and foster campus life across university cohorts.',
  instructions: 'complete the form, submit a motivation statement (max 300 words), and attach your CV as a PDF (max 5 MB).',
  opensAt: '2026-11-02T00:00:00+07:00',
  closesAt: '2026-11-15T00:00:00+07:00',
  status: 'published',
  acceptingApplications: true,
  positions: [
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
  ],
};

const completeDraft = {
  name: currentCampaign.name,
  club: currentCampaign.club,
  description: currentCampaign.description,
  instructions: currentCampaign.instructions,
  opensAt: currentCampaign.opensAt,
  closesAt: currentCampaign.closesAt,
  positions: currentCampaign.positions,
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

async function tokenFor(api, account) {
  const response = await api.post('/api/auth/login', { body: account });
  assert.equal(response.status, 200);
  assert.equal(typeof response.body.token, 'string');
  return response.body.token;
}

function copied(value) {
  return JSON.parse(JSON.stringify(value));
}

function assertValidation(response, field) {
  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, 'VALIDATION');
  assert.equal(typeof response.body.error.message, 'string');
  assert.equal(typeof response.body.error.fields[field], 'string');
}

test('R1 current campaign answers with the contract object for every caller', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  const student = await tokenFor(api, accounts.studentA);
  const interviewer = await tokenFor(api, accounts.interviewer);

  for (const token of [undefined, executive, student, interviewer]) {
    const response = await api.get('/api/campaigns/current', { token });
    assert.equal(response.status, 200);
    assert.deepEqual(response.body, currentCampaign);
  }
});

test('R1 Executive creates a draft that is not the applicant current campaign', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  const student = await tokenFor(api, accounts.studentA);
  const created = await api.post('/api/campaigns', {
    token: executive,
    body: { name: 'SAB Recruitment 2026' },
  });

  assert.equal(created.status, 201);
  assert.deepEqual(created.body, {
    id: 'c-2027',
    name: 'SAB Recruitment 2026',
    club: null,
    description: null,
    instructions: null,
    opensAt: null,
    closesAt: null,
    status: 'draft',
    acceptingApplications: false,
    positions: [],
  });

  const applicantCurrent = await api.get('/api/campaigns/current', { token: student });
  assert.equal(applicantCurrent.status, 200);
  assert.deepEqual(applicantCurrent.body, currentCampaign);
});

test('R1 refused publishes leave a non-current draft that can be corrected and published', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  const created = await api.post('/api/campaigns', {
    token: executive,
    body: { name: 'SAB Recruitment 2026' },
  });
  assert.equal(created.status, 201);
  const campaignId = created.body.id;

  const missingFields = await api.post(`/api/campaigns/${campaignId}/publish`, { token: executive });
  assertValidation(missingFields, 'club');
  assert.equal(typeof missingFields.body.error.fields.description, 'string');
  assert.equal(typeof missingFields.body.error.fields.instructions, 'string');
  assert.equal(typeof missingFields.body.error.fields.opensAt, 'string');
  assert.equal(typeof missingFields.body.error.fields.closesAt, 'string');
  assert.equal(typeof missingFields.body.error.fields.positions, 'string');
  assert.deepEqual((await api.get('/api/campaigns/current')).body, currentCampaign);

  const backwardsDates = copied(completeDraft);
  backwardsDates.closesAt = '2026-11-01T00:00:00+07:00';
  assert.equal((await api.put(`/api/campaigns/${campaignId}`, { token: executive, body: backwardsDates })).status, 200);
  assertValidation(await api.post(`/api/campaigns/${campaignId}/publish`, { token: executive }), 'closesAt');
  assert.deepEqual((await api.get('/api/campaigns/current')).body, currentCampaign);

  const missingQuota = copied(completeDraft);
  delete missingQuota.positions[0].quota;
  assert.equal((await api.put(`/api/campaigns/${campaignId}`, { token: executive, body: missingQuota })).status, 200);
  assertValidation(await api.post(`/api/campaigns/${campaignId}/publish`, { token: executive }), 'positions[0].quota');
  assert.deepEqual((await api.get('/api/campaigns/current')).body, currentCampaign);

  assert.equal((await api.put(`/api/campaigns/${campaignId}`, { token: executive, body: completeDraft })).status, 200);
  const published = await api.post(`/api/campaigns/${campaignId}/publish`, { token: executive });
  assert.equal(published.status, 200);
  assert.equal(published.body.status, 'queued');
  assert.deepEqual((await api.get('/api/campaigns/current')).body, currentCampaign);
});

test('R1 only the Executive can create or publish campaigns', async (t) => {
  const api = await seededApi(t);
  const executive = await tokenFor(api, accounts.executive);
  const student = await tokenFor(api, accounts.studentA);
  const interviewer = await tokenFor(api, accounts.interviewer);

  for (const token of [student, interviewer, undefined]) {
    const refused = await api.post('/api/campaigns', { token, body: completeDraft });
    assert.equal(refused.status, token ? 403 : 401);
    assert.deepEqual((await api.get('/api/campaigns/current')).body, currentCampaign);
  }

  const created = await api.post('/api/campaigns', { token: executive, body: completeDraft });
  assert.equal(created.status, 201);
  const campaignId = created.body.id;

  for (const token of [student, interviewer, undefined]) {
    const refused = await api.post(`/api/campaigns/${campaignId}/publish`, { token });
    assert.equal(refused.status, token ? 403 : 401);
    assert.deepEqual((await api.get('/api/campaigns/current')).body, currentCampaign);
  }

  const published = await api.post(`/api/campaigns/${campaignId}/publish`, { token: executive });
  assert.equal(published.status, 200);
  assert.equal(published.body.status, 'queued');
});
