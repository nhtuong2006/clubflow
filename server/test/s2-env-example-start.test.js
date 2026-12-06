import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { lockDb, resetDb } from './helpers.js';

const serverDirectory = fileURLToPath(new URL('..', import.meta.url));
const examplePath = fileURLToPath(new URL('../.env.example', import.meta.url));

async function exampleEnvironment() {
  return Object.fromEntries(
    (await readFile(examplePath, 'utf8'))
      .split(/\r?\n/)
      .filter((line) => line.includes('='))
      .map((line) => line.split(/=(.*)/, 2)),
  );
}

async function freePort() {
  const listener = createServer();
  listener.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const { port } = listener.address();
  await new Promise((resolve, reject) => listener.close((error) => error ? reject(error) : resolve()));
  return port;
}

function spawnNode(args, env) {
  const child = spawn(process.execPath, args, {
    cwd: serverDirectory,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const output = [];
  child.stdout.on('data', (chunk) => output.push(chunk));
  child.stderr.on('data', (chunk) => output.push(chunk));
  const exited = once(child, 'exit').then(([code]) => ({ code, output: Buffer.concat(output).toString('utf8') }));
  return { child, exited };
}

async function seed(env) {
  const seeded = spawnNode(['src/seed/run.js'], env);
  const result = await seeded.exited;
  assert.equal(result.code, 0, result.output);
}

test('S2 .env.example gives every non-secret variable a real value', async () => {
  const values = await exampleEnvironment();
  for (const [name, value] of Object.entries(values)) {
    if (name === 'JWT_SECRET' || name === 'DATABASE_URL') continue;
    assert.notEqual(value, '', `${name} must not be empty`);
    assert.doesNotMatch(value, /^<.*>$/, `${name} must not use a placeholder`);
  }
  for (const name of ['JWT_SECRET', 'DATABASE_URL']) {
    assert.match(values[name] ?? '', /^<[^>]+>$/, `${name} must use a placeholder`);
  }
});

test('S2 .env.example sets APP_TODAY to the grader date', async () => {
  assert.equal((await exampleEnvironment()).APP_TODAY, '2026-11-14');
});

test('S2 server starts from .env.example with only grader overrides', async (t) => {
  const values = await exampleEnvironment();
  const env = {
    ...values,
    PORT: String(await freePort()),
    DATABASE_URL: process.env.DATABASE_URL,
    JWT_SECRET: crypto.randomUUID() + crypto.randomUUID(),
    PATH: process.env.PATH,
  };
  t.after(await lockDb({ env }));
  await resetDb({ env });
  await seed(env);

  const server = spawnNode(['src/server.js'], env);
  try {
    const deadline = Date.now() + 10_000;
    while (Date.now() < deadline) {
      const exited = await Promise.race([
        server.exited.then((result) => ({ result })),
        new Promise((resolve) => setTimeout(resolve, 50)),
      ]);
      if (exited?.result) throw new Error(exited.result.output);
      try {
        const response = await fetch(`http://127.0.0.1:${env.PORT}/api/campaigns/current`);
        if (response.status === 200) {
          const campaign = await response.json();
          assert.equal(campaign.acceptingApplications, true);
          return;
        }
      } catch {
        // The server may not be listening yet.
      }
    }
    throw new Error('Server did not answer GET /api/campaigns/current within 10 seconds.');
  } finally {
    if (server.child.exitCode === null) server.child.kill();
    await server.exited;
  }
});
