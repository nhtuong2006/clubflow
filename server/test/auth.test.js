import assert from 'node:assert/strict';
import test from 'node:test';
import jwt from 'jsonwebtoken';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';

const secret = 'test-jwt-secret';
const environment = {
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: secret,
  APP_TODAY: '2026-11-18',
  CORS_ORIGIN: 'http://localhost:5173',
};
const demoAccounts = [
  { email: 'exec@clubflow.test', password: 'exec-demo', role: 'executive' },
  { email: 'studenta@clubflow.test', password: 'studenta-demo', role: 'applicant' },
  { email: 'studentb@clubflow.test', password: 'studentb-demo', role: 'applicant' },
  { email: 'int-content@clubflow.test', password: 'int-content-demo', role: 'interviewer' },
  { email: 'int-comms@clubflow.test', password: 'int-comms-demo', role: 'interviewer' },
];

async function seededApi(t) {
  t.after(await lockDb({ env: environment }));
  await resetDb({ env: environment });
  const seeded = await runSeed({ env: environment });
  assert.equal(seeded.code, 0, seeded.output);
  const api = await startApi({ env: environment });
  t.after(() => api.stop());
  return api;
}

async function signIn(api, account) {
  return api.post('/api/auth/login', { body: account });
}

function payloadWithoutTimes(token) {
  const { exp, iat, nbf, ...payload } = jwt.decode(token);
  return payload;
}

function unsignedToken(token) {
  const [, payload] = token.split('.');
  return `${Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')}.${payload}.`;
}

function tokenWithEditedRole(token) {
  const [header, payload, signature] = token.split('.');
  const changed = { ...JSON.parse(Buffer.from(payload, 'base64url')), role: 'executive' };
  return `${header}.${Buffer.from(JSON.stringify(changed)).toString('base64url')}.${signature}`;
}

test('AUTH each demo account receives a short-lived token and its contract role', async (t) => {
  const api = await seededApi(t);
  for (const account of demoAccounts) {
    const response = await signIn(api, account);
    assert.equal(response.status, 200);
    assert.equal(typeof response.body.token, 'string');
    assert.equal(response.body.user.role, account.role);
    const payload = jwt.decode(response.body.token);
    assert.ok(payload && typeof payload === 'object');
    assert.equal(typeof payload.exp, 'number');
    assert.equal(typeof payload.iat, 'number');
    assert.ok(payload.exp - payload.iat <= 86_400);
  }
});

test('AUTH wrong password and unknown e-mail are indistinguishable while valid sign-in works', async (t) => {
  const api = await seededApi(t);
  const wrongPassword = await signIn(api, { email: demoAccounts[1].email, password: 'wrong-password' });
  const unknownEmail = await signIn(api, { email: 'unknown@clubflow.test', password: 'wrong-password' });
  const valid = await signIn(api, demoAccounts[1]);

  assert.equal(wrongPassword.status, 401);
  assert.equal(unknownEmail.status, wrongPassword.status);
  assert.deepEqual(unknownEmail.body, wrongPassword.body);
  assert.equal(valid.status, 200);
});

test('AUTH rejects invalid JWTs and accepts a valid JWT on the protected current-user route', async (t) => {
  const api = await seededApi(t);
  const signedIn = await signIn(api, demoAccounts[1]);
  assert.equal(signedIn.status, 200);
  assert.equal(typeof signedIn.body.token, 'string');
  const validToken = signedIn.body.token;
  assert.ok(jwt.decode(validToken) && typeof jwt.decode(validToken) === 'object');
  const payload = payloadWithoutTimes(validToken);
  const invalidTokens = [
    undefined,
    jwt.sign(payload, 'another-test-secret', { expiresIn: '1h' }),
    unsignedToken(validToken),
    jwt.sign(payload, secret, { expiresIn: -1 }),
    tokenWithEditedRole(validToken),
  ];

  for (const token of invalidTokens) {
    assert.equal((await api.get('/api/auth/me', { token })).status, 401);
  }
  assert.equal((await api.get('/api/auth/me', { token: validToken })).status, 200);
});

test('AUTH ignores claimed roles and authorizes the Executive token for an Executive-only route', async (t) => {
  const api = await seededApi(t);
  const student = await signIn(api, demoAccounts[1]);
  const executive = await signIn(api, demoAccounts[0]);
  assert.equal(student.status, 200);
  assert.equal(executive.status, 200);
  assert.equal(typeof student.body.token, 'string');
  assert.equal(typeof executive.body.token, 'string');

  const forgedClaim = await api.get('/api/applications', {
    token: student.body.token,
    headers: { 'x-role': 'executive' },
  });
  const executiveRequest = await api.get('/api/applications', { token: executive.body.token });
  assert.equal(forgedClaim.status, 403);
  assert.equal(executiveRequest.status, 200);
});
