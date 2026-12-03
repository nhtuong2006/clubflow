import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { startApi } from './helpers.js';

const examplePath = fileURLToPath(new URL('../.env.example', import.meta.url));
const configuredEnvironment = {
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: 'test-jwt-secret',
  APP_TODAY: '2026-11-18',
  CORS_ORIGIN: 'http://localhost:5173',
};

function stopAfter(testContext, api) {
  if (!api.exited) testContext.after(() => api.stop());
}

test('S2 server refuses missing secrets and the example has placeholders only', async (t) => {
  const configured = await startApi({ env: configuredEnvironment });
  stopAfter(t, configured);
  assert.equal(configured.exited, undefined);
  assert.equal((await configured.get('/api/health')).status, 200);

  const noSecret = await startApi({
    env: { ...configuredEnvironment, JWT_SECRET: undefined },
  });
  stopAfter(t, noSecret);
  assert.equal(noSecret.exited, true, 'a server without JWT_SECRET must stop');
  assert.match(noSecret.output, /JWT_SECRET/);

  const noDatabase = await startApi({
    env: { ...configuredEnvironment, DATABASE_URL: undefined },
  });
  stopAfter(t, noDatabase);
  assert.equal(noDatabase.exited, true, 'a server without DATABASE_URL must stop');
  assert.match(noDatabase.output, /DATABASE_URL/);

  const values = new Map(
    (await readFile(examplePath, 'utf8'))
      .split(/\r?\n/)
      .filter((line) => line.includes('='))
      .map((line) => line.split(/=(.*)/, 2)),
  );
  for (const name of ['PORT', 'DATABASE_URL', 'JWT_SECRET', 'UPLOAD_DIR', 'APP_TODAY', 'CORS_ORIGIN']) {
    assert.match(values.get(name) ?? '', /^<[^>]+>$/, `${name} must use a placeholder`);
  }
});
