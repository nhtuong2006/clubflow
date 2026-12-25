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

const emptyPosition = { id: 'p-new', department: null, title: null, quota: null, description: null, requirements: null };

const completeCampaign = {
  name: 'Spring Recruitment',
  club: 'Student Activities Board (SAB)',
  description: 'Join the spring team.',
  instructions: 'Complete the form and attach your CV as a PDF.',
  opensAt: '2027-02-01T00:00:00+07:00',
  closesAt: '2027-02-15T00:00:00+07:00',
  positions: [
    {
      id: 'p-new',
      department: 'Media & Communications',
      title: 'Photographer',
      quota: 2,
      description: 'Take photos at the events of the club.',
      requirements: 'Basic photography.'
    }
  ]
};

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

test('R1 a draft can be created with a position that has only an id', async (t) => {
  const { api, token } = await executiveApi(t);

  const created = await api.post('/api/campaigns', { token, body: { name: 'Spring Recruitment', positions: [{ id: 'p-new' }] } });
  assert.equal(created.status, 201, 'POST a draft whose position has only an id');
  assert.equal(created.body.status, 'draft');
  assert.deepEqual(created.body.positions, [emptyPosition]);
});

test('R1 a draft can be saved with a position that has a title but no department', async (t) => {
  const { api, token } = await executiveApi(t);
  const created = await api.post('/api/campaigns', { token, body: { name: 'Spring Recruitment' } });
  assert.equal(created.status, 201);

  const saved = await api.put(`/api/campaigns/${created.body.id}`, {
    token,
    body: { name: 'Spring Recruitment', positions: [{ id: 'p-new', title: 'Photographer' }] }
  });
  assert.equal(saved.status, 200, 'PUT a draft whose position has no department');
  assert.equal(saved.body.status, 'draft');
  assert.deepEqual(saved.body.positions, [{ ...emptyPosition, title: 'Photographer' }]);
});

test('R1 publishing a draft whose position has only an id names every missing field and keeps the draft', async (t) => {
  const { api, token } = await executiveApi(t);
  const created = await api.post('/api/campaigns', { token, body: { name: 'Spring Recruitment', positions: [{ id: 'p-new' }] } });
  assert.equal(created.status, 201, 'POST a draft whose position has only an id');
  const path = `/api/campaigns/${created.body.id}`;

  const refused = await api.post(`${path}/publish`, { token });
  assert.equal(refused.status, 400);
  assert.equal(refused.body.error.code, 'VALIDATION');
  for (const field of ['club', ...['department', 'title', 'quota', 'description', 'requirements'].map((name) => `positions[0].${name}`)]) {
    const message = refused.body.error.fields[field];
    assert.ok(typeof message === 'string' && message.length > 0, `${field} has a message`);
  }

  // The contract has no GET for a draft: the answer of the PUT shows that it is still one.
  const completed = await api.put(path, { token, body: completeCampaign });
  assert.equal(completed.status, 200);
  assert.equal(completed.body.status, 'draft');
  assert.deepEqual(completed.body.positions, completeCampaign.positions);

  // The seeded campaign is the active one, so a published draft is queued.
  const published = await api.post(`${path}/publish`, { token });
  assert.equal(published.status, 200);
  assert.equal(published.body.status, 'queued');
});
