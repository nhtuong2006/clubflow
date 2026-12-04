import assert from 'node:assert/strict';
import test from 'node:test';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';

const environment = {
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: 'test-jwt-secret',
  CORS_ORIGIN: 'http://localhost:5173',
};

const executive = { email: 'exec@clubflow.test', password: 'exec-demo' };

async function seed(t) {
  t.after(await lockDb({ env: environment }));
  await resetDb({ env: environment });
  const seeded = await runSeed({ env: environment });
  assert.equal(seeded.code, 0, seeded.output);
}

async function executiveToken(api) {
  const signedIn = await api.post('/api/auth/login', { body: executive });
  assert.equal(signedIn.status, 200);
  return signedIn.body.token;
}

function withoutAcceptingApplications(campaign) {
  const { acceptingApplications, ...otherFields } = campaign;
  return otherFields;
}

test('R2 APP_TODAY decides whether the seeded published campaign accepts applications', async (t) => {
  await seed(t);

  const whileOpen = await startApi({ env: { ...environment, APP_TODAY: '2026-11-10' } });
  t.after(() => whileOpen.stop());
  const openResponse = await whileOpen.get('/api/campaigns/current');
  assert.equal(openResponse.status, 200);
  assert.equal(openResponse.body.acceptingApplications, true);
  await whileOpen.stop();

  const afterClosing = await startApi({ env: { ...environment, APP_TODAY: '2026-11-18' } });
  t.after(() => afterClosing.stop());
  const closedResponse = await afterClosing.get('/api/campaigns/current');
  assert.equal(closedResponse.status, 200);
  assert.equal(closedResponse.body.acceptingApplications, false);
  assert.deepEqual(withoutAcceptingApplications(closedResponse.body), withoutAcceptingApplications(openResponse.body));
});

test('R2 a published campaign before its opening date is current but not accepting applications', async (t) => {
  await seed(t);
  const api = await startApi({ env: { ...environment, APP_TODAY: '2026-11-01' } });
  t.after(() => api.stop());

  const response = await api.get('/api/campaigns/current');
  assert.equal(response.status, 200);
  assert.equal(response.body.id, 'c-2026');
  assert.equal(response.body.status, 'published');
  assert.equal(response.body.acceptingApplications, false);
});

test('R2 acceptingApplications is server-controlled when creating a campaign', async (t) => {
  await seed(t);
  const api = await startApi({ env: { ...environment, APP_TODAY: '2026-11-10' } });
  t.after(() => api.stop());
  const token = await executiveToken(api);

  const supplied = await api.post('/api/campaigns', {
    token,
    body: { name: 'Supplied accepting state', acceptingApplications: true },
  });
  if (supplied.status === 400) {
    assert.equal(supplied.body.error.code, 'VALIDATION');
  } else {
    assert.equal(supplied.status, 201);
    assert.equal(supplied.body.acceptingApplications, false);
  }

  const accepted = await api.post('/api/campaigns', {
    token,
    body: { name: 'Server-controlled accepting state' },
  });
  assert.equal(accepted.status, 201);
  assert.equal(accepted.body.acceptingApplications, false);
});
