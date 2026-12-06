import assert from 'node:assert/strict';
import test from 'node:test';
import { Client } from 'pg';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';

const demoAccounts = [
  ['exec@clubflow.test', 'exec-demo'],
  ['studenta@clubflow.test', 'studenta-demo'],
  ['studentb@clubflow.test', 'studentb-demo'],
  ['int-content@clubflow.test', 'int-content-demo'],
  ['int-comms@clubflow.test', 'int-comms-demo']
];

const seedEnvironment = {
  DATABASE_URL: process.env.DATABASE_URL,
  APP_TODAY: '2026-11-18',
  CORS_ORIGIN: 'http://localhost:5173'
};

async function publicTableCounts() {
  const client = new Client({ connectionString: seedEnvironment.DATABASE_URL });
  await client.connect();
  try {
    const tables = await client.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename");
    return Object.fromEntries(
      await Promise.all(
        tables.rows.map(async ({ tablename }) => {
          const identifier = `"${tablename.replaceAll('"', '""')}"`;
          const result = await client.query(`SELECT count(*)::integer AS count FROM public.${identifier}`);
          return [tablename, result.rows[0].count];
        })
      )
    );
  } finally {
    await client.end();
  }
}

async function assertDemoAccountsCanSignIn(api) {
  for (const [email, password] of demoAccounts) {
    const response = await api.post('/api/auth/login', { body: { email, password } });
    assert.equal(response.status, 200, `${email} must be able to sign in`);
  }
}

test('SEED seeds an empty database with all five demo accounts', async (t) => {
  t.after(await lockDb({ env: seedEnvironment }));
  await resetDb({ env: seedEnvironment });
  const seeded = await runSeed({ env: seedEnvironment });
  assert.equal(seeded.code, 0, seeded.output);

  const api = await startApi({ env: { ...seedEnvironment, JWT_SECRET: 'test-jwt-secret' } });
  t.after(() => api.stop());
  await assertDemoAccountsCanSignIn(api);
});

test('SEED is idempotent and preserves all public table counts', async (t) => {
  t.after(await lockDb({ env: seedEnvironment }));
  await resetDb({ env: seedEnvironment });
  const first = await runSeed({ env: seedEnvironment });
  assert.equal(first.code, 0, first.output);
  const firstCounts = await publicTableCounts();

  const second = await runSeed({ env: seedEnvironment });
  assert.equal(second.code, 0, second.output);
  assert.deepEqual(await publicTableCounts(), firstCounts);

  const api = await startApi({ env: { ...seedEnvironment, JWT_SECRET: 'test-jwt-secret' } });
  t.after(() => api.stop());
  await assertDemoAccountsCanSignIn(api);
});
