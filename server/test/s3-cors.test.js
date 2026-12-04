import assert from 'node:assert/strict';
import test from 'node:test';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';

const allowedOrigin = 'http://localhost:5173';
const attackerOrigin = 'http://attacker.example';
const environment = {
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: 'test-jwt-secret',
  APP_TODAY: '2026-11-18',
  CORS_ORIGIN: allowedOrigin,
};
const studentA = { email: 'studenta@clubflow.test', password: 'studenta-demo' };

async function seededApi(t, env = environment) {
  t.after(await lockDb({ env }));
  await resetDb({ env });
  const seeded = await runSeed({ env });
  assert.equal(seeded.code, 0, seeded.output);
  const api = await startApi({ env });
  t.after(() => api.stop());
  return api;
}

function assertAllowedOrigin(response) {
  assert.equal(response.headers['access-control-allow-origin'], allowedOrigin);
  assert.equal(response.headers.vary, 'Origin');
}

function assertNoAllowedOrigin(response) {
  assert.equal(response.headers['access-control-allow-origin'], undefined);
}

test('S3 allows only the configured origin on health and login requests', async (t) => {
  const api = await seededApi(t);
  const allowedHealth = await api.get('/api/health', { headers: { origin: allowedOrigin } });
  const blockedHealth = await api.get('/api/health', { headers: { origin: attackerOrigin } });
  const allowedLogin = await api.post('/api/auth/login', {
    headers: { origin: allowedOrigin },
    body: studentA,
  });
  const blockedLogin = await api.post('/api/auth/login', {
    headers: { origin: attackerOrigin },
    body: studentA,
  });

  assert.equal(allowedHealth.status, 200);
  assertAllowedOrigin(allowedHealth);
  assert.equal(blockedHealth.status, 200);
  assertNoAllowedOrigin(blockedHealth);
  assert.equal(allowedLogin.status, 200);
  assert.equal(typeof allowedLogin.body.token, 'string');
  assertAllowedOrigin(allowedLogin);
  assert.equal(blockedLogin.status, 200);
  assert.equal(typeof blockedLogin.body.token, 'string');
  assertNoAllowedOrigin(blockedLogin);
});

test('S3 allows only the configured origin on login preflight', async (t) => {
  const api = await seededApi(t);
  const headers = { 'access-control-request-method': 'POST' };
  const allowed = await fetch(`${api.baseUrl}/api/auth/login`, {
    method: 'OPTIONS',
    headers: { ...headers, origin: allowedOrigin },
  });
  const blocked = await fetch(`${api.baseUrl}/api/auth/login`, {
    method: 'OPTIONS',
    headers: { ...headers, origin: attackerOrigin },
  });

  const allowedHeaders = Object.fromEntries(allowed.headers);
  const blockedHeaders = Object.fromEntries(blocked.headers);
  assert.ok(allowed.ok);
  assertAllowedOrigin({ headers: allowedHeaders });
  assertNoAllowedOrigin({ headers: blockedHeaders });
});

test('S3 does not enable CORS without a configured origin and still serves requests without Origin', async (t) => {
  const api = await seededApi(t, { ...environment, CORS_ORIGIN: undefined });
  const attackerRequest = await api.get('/api/health', { headers: { origin: attackerOrigin } });
  const normalRequest = await api.get('/api/health');

  assert.equal(attackerRequest.status, 200);
  assertNoAllowedOrigin(attackerRequest);
  assert.notEqual(attackerRequest.headers['access-control-allow-origin'], '*');
  assert.equal(normalRequest.status, 200);
});
