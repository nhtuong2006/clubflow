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

async function demoPasswordHashes() {
  const client = new Client({ connectionString: environment.DATABASE_URL });
  await client.connect();
  try {
    const result = await client.query(
      'SELECT email, password_hash FROM users WHERE email = ANY($1::text[]) ORDER BY email',
      [demoAccounts.map(({ email }) => email)],
    );
    return result.rows;
  } finally {
    await client.end();
  }
}

async function seededState(t, seedEnvironment) {
  t.after(await lockDb({ env: environment }));
  await resetDb({ env: environment });
  const seeded = await runSeed({ env: seedEnvironment });
  assert.equal(seeded.code, 0, seeded.output);
}

test('S6 BCRYPT_ROUNDS=4 seeds cheap hashes and every demo account still signs in', async (t) => {
  await seededState(t, { ...environment, BCRYPT_ROUNDS: '4' });

  const rows = await demoPasswordHashes();
  assert.equal(rows.length, demoAccounts.length, 'the seed must create all five demo accounts');
  for (const { email, password_hash: hash } of rows) {
    assert.match(
      hash,
      /^\$2[ab]\$04\$/,
      `${email} must be hashed with cost 4 when BCRYPT_ROUNDS=4, got ${hash.slice(0, 7)}`,
    );
  }

  const api = await startApi({ env: environment });
  t.after(() => api.stop());
  for (const { email, password } of demoAccounts) {
    const response = await api.post('/api/auth/login', { body: { email, password } });
    assert.equal(response.status, 200, `${email} must sign in against a cost-4 hash`);
    assert.equal(typeof response.body.token, 'string', `${email} must receive a token`);
  }
});

test('S6 without BCRYPT_ROUNDS the seed keeps cost 12', async (t) => {
  // The key is deleted from the child env (undefined is filtered out), not set to an empty string.
  await seededState(t, { ...environment, BCRYPT_ROUNDS: undefined });

  const rows = await demoPasswordHashes();
  assert.equal(rows.length, demoAccounts.length, 'the seed must create all five demo accounts');
  for (const { email, password_hash: hash } of rows) {
    assert.match(
      hash,
      /^\$2[ab]\$12\$/,
      `${email} must be hashed with the default cost 12, got ${hash.slice(0, 7)}`,
    );
  }
});

test('S6 BCRYPT_ROUNDS outside 4..14 stops the server', async (t) => {
  t.after(await lockDb({ env: environment }));
  await resetDb({ env: environment });

  for (const value of ['3', '15', 'abc', '']) {
    const good = await startApi({ env: { ...environment, BCRYPT_ROUNDS: '4' } });
    if (good.exited) {
      assert.fail(`server with BCRYPT_ROUNDS=4 must start: ${good.output}`);
    }
    t.after(() => good.stop());
    assert.equal(
      (await good.get('/api/health')).status,
      200,
      'a server with BCRYPT_ROUNDS=4 must answer 200 on /api/health',
    );

    const refusal = await startApi({ env: { ...environment, BCRYPT_ROUNDS: value } });
    if (refusal.exited) {
      assert.notEqual(
        refusal.code,
        0,
        `server with BCRYPT_ROUNDS=${JSON.stringify(value)} must exit non-zero`,
      );
      assert.match(
        refusal.output,
        /BCRYPT_ROUNDS/,
        `the error output must name BCRYPT_ROUNDS for value ${JSON.stringify(value)}`,
      );
    } else {
      t.after(() => refusal.stop());
      const health = await refusal.get('/api/health');
      assert.fail(
        `server with BCRYPT_ROUNDS=${JSON.stringify(value)} is still running and /api/health answered ${health.status}`,
      );
    }
  }
});
