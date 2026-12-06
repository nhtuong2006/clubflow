import { once } from 'node:events';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';

const serverDirectory = fileURLToPath(new URL('..', import.meta.url));

function outputOf(chunks) {
  return Buffer.concat(chunks).toString('utf8');
}

async function freePort() {
  const listener = createServer();
  listener.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const { port } = listener.address();
  await new Promise((resolve, reject) => listener.close((error) => (error ? reject(error) : resolve())));
  return port;
}

async function responseBody(response) {
  const contentType = response.headers.get('content-type') ?? '';
  return contentType.includes('application/json') ? response.json() : response.text();
}

async function request(baseUrl, method, path, options = {}) {
  const { token, headers = {}, body, raw = false } = options;
  const requestHeaders = new Headers(headers);

  if (token) requestHeaders.set('authorization', `Bearer ${token}`);
  if (body !== undefined && !requestHeaders.has('content-type')) {
    requestHeaders.set('content-type', 'application/json');
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: requestHeaders,
    body: body === undefined ? undefined : JSON.stringify(body)
  });

  return {
    status: response.status,
    headers: Object.fromEntries(response.headers),
    body: raw ? Buffer.from(await response.arrayBuffer()) : await responseBody(response)
  };
}

export async function startApi({ env = {} } = {}) {
  if (env.BCRYPT_ROUNDS === undefined && !Object.hasOwn(env, 'BCRYPT_ROUNDS') && process.env.BCRYPT_ROUNDS === undefined) {
    env = { ...env, BCRYPT_ROUNDS: '4' };
  }
  const port = await freePort();
  const ownsUploadDirectory = !env.UPLOAD_DIR;
  const uploadDirectory = env.UPLOAD_DIR ?? (await mkdtemp(join(tmpdir(), 'clubflow-upload-')));
  const childEnvironment = {
    ...process.env,
    ...env,
    PORT: String(port),
    UPLOAD_DIR: uploadDirectory
  };
  for (const [name, value] of Object.entries(childEnvironment)) {
    if (value === undefined) delete childEnvironment[name];
  }
  const child = spawn(process.execPath, ['src/server.js'], {
    cwd: serverDirectory,
    env: childEnvironment,
    stdio: ['ignore', 'pipe', 'pipe']
  });
  const output = [];
  child.stdout.on('data', (chunk) => output.push(chunk));
  child.stderr.on('data', (chunk) => output.push(chunk));

  let exited;
  child.once('exit', (code) => {
    exited = { exited: true, code, output: outputOf(output) };
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    if (exited) return exited;
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) break;
    } catch {
      // The server may not have started listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  if (exited) return exited;
  if (Date.now() >= deadline) {
    child.kill();
    throw new Error(`API did not become healthy within 10 seconds: ${outputOf(output)}`);
  }

  let stopped = false;
  async function stop() {
    if (stopped) return;
    stopped = true;
    if (!exited) {
      child.kill();
      await once(child, 'exit');
    }
    if (ownsUploadDirectory) await rm(uploadDirectory, { recursive: true, force: true });
  }

  const methods = Object.fromEntries(
    [
      ['get', 'GET'],
      ['post', 'POST'],
      ['put', 'PUT'],
      ['patch', 'PATCH'],
      ['del', 'DELETE']
    ].map(([name, method]) => [name, (path, options) => request(baseUrl, method, path, options)])
  );

  return {
    baseUrl,
    uploadDir: uploadDirectory,
    stop,
    ...methods,
    async upload(path, { token, fields = {}, file }) {
      const form = new FormData();
      for (const [name, value] of Object.entries(fields)) form.append(name, String(value));
      form.append('cv', new Blob([file.bytes], { type: file.type }), file.name);

      const headers = token ? { authorization: `Bearer ${token}` } : undefined;
      const response = await fetch(`${baseUrl}${path}`, { method: 'POST', headers, body: form });
      return {
        status: response.status,
        headers: Object.fromEntries(response.headers),
        body: await responseBody(response)
      };
    },
    stored: () => readdir(uploadDirectory)
  };
}

function databaseName(databaseUrl) {
  const url = new URL(databaseUrl);
  return decodeURIComponent(url.pathname.slice(1));
}

export async function resetDb({ env = process.env } = {}) {
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required to reset the database.');
  if (!databaseName(databaseUrl).endsWith('_test')) {
    throw new Error('resetDb refuses to run unless the database name ends with _test.');
  }

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query('DROP SCHEMA public CASCADE');
    await client.query('CREATE SCHEMA public');
  } finally {
    await client.end();
  }
}

export async function lockDb({ env = process.env } = {}) {
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required to lock the database.');
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  await client.query("SELECT pg_advisory_lock(hashtext('clubflow-test-suite'))");
  return async () => {
    await client.query("SELECT pg_advisory_unlock(hashtext('clubflow-test-suite'))");
    await client.end();
  };
}

export async function runSeed({ env = process.env } = {}) {
  if (env.BCRYPT_ROUNDS === undefined && !Object.hasOwn(env, 'BCRYPT_ROUNDS') && process.env.BCRYPT_ROUNDS === undefined) {
    env = { ...env, BCRYPT_ROUNDS: '4' };
  }
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['src/seed/run.js'], {
      cwd: serverDirectory,
      env: Object.fromEntries(Object.entries({ ...process.env, ...env }).filter(([, value]) => value !== undefined)),
      stdio: ['ignore', 'pipe', 'pipe']
    });
    const output = [];
    child.stdout.on('data', (chunk) => output.push(chunk));
    child.stderr.on('data', (chunk) => output.push(chunk));
    child.once('error', reject);
    child.once('exit', (code) => resolve({ code, output: outputOf(output) }));
  });
}
