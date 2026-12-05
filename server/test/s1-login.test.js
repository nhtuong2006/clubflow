import assert from 'node:assert/strict';
import test from 'node:test';
import { Client } from 'pg';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';

const environment = {
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: 'test-jwt-secret',
  APP_TODAY: '2026-11-18',
  CORS_ORIGIN: 'http://localhost:5173',
};
const demoAccounts = [
  { email: 'exec@clubflow.test', password: 'exec-demo' },
  { email: 'studenta@clubflow.test', password: 'studenta-demo' },
  { email: 'studentb@clubflow.test', password: 'studentb-demo' },
  { email: 'int-content@clubflow.test', password: 'int-content-demo' },
  { email: 'int-comms@clubflow.test', password: 'int-comms-demo' },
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

test('S1 SQL text in sign-in fields is rejected while Student A can sign in', async (t) => {
  const api = await seededApi(t);
  const sqlOr = "' OR '1'='1";
  const dropTable = "'; DROP TABLE users; --";
  const attempts = [
    { credentials: { email: sqlOr, password: 'studenta-demo' }, status: 400 },
    { credentials: { email: 'studenta@clubflow.test', password: sqlOr }, status: 401 },
    { credentials: { email: sqlOr, password: sqlOr }, status: 400 },
    { credentials: { email: "studenta@clubflow.test' --", password: 'studenta-demo' }, status: 400 },
    { credentials: { email: dropTable, password: 'studenta-demo' }, status: 400 },
    { credentials: { email: 'studenta@clubflow.test', password: dropTable }, status: 401 },
  ];

  for (const { credentials, status } of attempts) {
    const response = await api.post('/api/auth/login', { body: credentials });
    assert.equal(response.status, status);
    assert.notEqual(response.status, 200);
    assert.notEqual(response.status, 500);
    assert.equal(response.body.token, undefined);
  }

  const valid = await api.post('/api/auth/login', { body: demoAccounts[1] });
  assert.equal(valid.status, 200);
  assert.equal(typeof valid.body.token, 'string');
});

test('S1 SQL sign-in attempts leave all demo accounts and the users table intact', async (t) => {
  const api = await seededApi(t);
  const sqlOr = "' OR '1'='1";
  const dropTable = "'; DROP TABLE users; --";
  const attempts = [
    { email: sqlOr, password: 'studenta-demo' },
    { email: 'studenta@clubflow.test', password: sqlOr },
    { email: sqlOr, password: sqlOr },
    { email: "studenta@clubflow.test' --", password: 'studenta-demo' },
    { email: dropTable, password: 'studenta-demo' },
    { email: 'studenta@clubflow.test', password: dropTable },
  ];

  const readUsers = async () => {
    const client = new Client({ connectionString: environment.DATABASE_URL });
    await client.connect();
    try {
      return (await client.query('SELECT id, email FROM users ORDER BY id')).rows;
    } finally {
      await client.end();
    }
  };

  const usersBefore = await readUsers();
  const emailsBefore = usersBefore.map((row) => row.email);
  for (const account of demoAccounts) assert.ok(emailsBefore.includes(account.email));

  for (const credentials of attempts) await api.post('/api/auth/login', { body: credentials });

  const usersAfter = await readUsers();
  assert.deepEqual(usersAfter, usersBefore);

  for (const account of demoAccounts) {
    const response = await api.post('/api/auth/login', { body: account });
    assert.equal(response.status, 200);
    assert.equal(typeof response.body.token, 'string');
  }
});
