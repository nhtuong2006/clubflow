import assert from 'node:assert/strict';
import { access, writeFile } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve } from 'node:path';
import test from 'node:test';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';

const baseEnvironment = {
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: 'test-jwt-secret',
  CORS_ORIGIN: 'http://localhost:5173',
};

const accounts = {
  executive: { email: 'exec@clubflow.test', password: 'exec-demo' },
  student: { email: 'studenta@clubflow.test', password: 'studenta-demo' },
};

async function seededApi(t) {
  const env = { ...baseEnvironment, APP_TODAY: '2026-11-10' };
  t.after(await lockDb({ env }));
  await resetDb({ env });
  const seeded = await runSeed({ env });
  assert.equal(seeded.code, 0, seeded.output);
  const api = await startApi({ env });
  t.after(() => api.stop());
  return api;
}

async function tokenFor(api, account) {
  const signedIn = await api.post('/api/auth/login', { body: account });
  assert.equal(signedIn.status, 200);
  return signedIn.body.token;
}

function pdf(bytes = 1024 * 1024) {
  const contents = Buffer.alloc(bytes);
  Buffer.from('%PDF-1.7\n').copy(contents);
  return contents;
}

function applicationFields(positionId = 'p-events') {
  return {
    campaignId: 'c-2026',
    positionId,
    studentId: '24127000',
    studentEmail: 'studenta@clubflow.test',
    phone: '0901234567',
    statement: 'I am passionate about event operations and would love to contribute to campus life logistics.',
    availability: '["s-1"]',
  };
}

async function apply(api, token, { positionId = 'p-events', name = 'cv.pdf', type = 'application/pdf', bytes = pdf() } = {}) {
  return api.upload('/api/applications', {
    token,
    fields: applicationFields(positionId),
    file: { name, type, bytes },
  });
}

async function stats(api, token) {
  const response = await api.get('/api/applications/stats', { token });
  assert.equal(response.status, 200);
  return response.body;
}

function assertUploadRefusal(response) {
  assert.ok([400, 413].includes(response.status));
  assert.equal(typeof response.body, 'object');
  assert.ok(response.body.error);
  assert.equal(typeof response.body.error.code, 'string');
  assert.equal(typeof response.body.error.message, 'string');
}

test('S5 a PDF of 5 MB plus one byte is refused without storage and exactly 5 MB is accepted', async (t) => {
  const api = await seededApi(t);
  const student = await tokenFor(api, accounts.student);
  const executive = await tokenFor(api, accounts.executive);

  const refused = await apply(api, student, { bytes: pdf((5 * 1024 * 1024) + 1) });
  assertUploadRefusal(refused);
  assert.deepEqual(await api.stored(), []);
  assert.equal((await stats(api, executive)).total, 24);

  const accepted = await apply(api, student, { bytes: pdf(5 * 1024 * 1024) });
  assert.equal(accepted.status, 201);
  assert.equal(accepted.body.id, 'A25');
});

test('S5 an HTML file named cv.pdf and declared application/pdf is refused without storage while a PDF is accepted', async (t) => {
  const api = await seededApi(t);
  const student = await tokenFor(api, accounts.student);
  const executive = await tokenFor(api, accounts.executive);

  const refused = await apply(api, student, {
    bytes: Buffer.from('<!doctype html><html><body>not a PDF</body></html>'),
  });
  assertUploadRefusal(refused);
  assert.deepEqual(await api.stored(), []);
  assert.equal((await stats(api, executive)).total, 24);

  const accepted = await apply(api, student);
  assert.equal(accepted.status, 201);
  assert.equal(accepted.body.id, 'A25');
});

test('S5 a traversal-like CV name is replaced with distinct server names inside UPLOAD_DIR', async (t) => {
  const api = await seededApi(t);
  const student = await tokenFor(api, accounts.student);
  const suppliedName = '../../index.js';

  const first = await apply(api, student, { name: suppliedName });
  assert.equal(first.status, 201);
  assert.equal(first.body.id, 'A25');
  const afterFirst = await api.stored();
  assert.equal(afterFirst.length, 1);

  const second = await apply(api, student, { positionId: 'p-design', name: suppliedName });
  assert.equal(second.status, 201);
  const stored = await api.stored();
  assert.equal(stored.length, 2);
  assert.notEqual(stored[0], stored[1]);

  for (const name of stored) {
    assert.notEqual(name, suppliedName);
    assert.notEqual(name, 'index.js');
    assert.equal(name.includes('/'), false);
    assert.equal(name.includes('\\'), false);
    assert.equal(name.includes('..'), false);
    const filePath = resolve(api.uploadDir, name);
    const pathFromUploadDir = relative(api.uploadDir, filePath);
    assert.equal(isAbsolute(pathFromUploadDir), false);
    assert.equal(pathFromUploadDir.startsWith('..'), false);
  }
  await assert.rejects(access(resolve(api.uploadDir, '../../index.js')));
});

test('S5 a stored CV is served only as the uploaded PDF to its Executive and owner', async (t) => {
  const api = await seededApi(t);
  const student = await tokenFor(api, accounts.student);
  const executive = await tokenFor(api, accounts.executive);
  const uploadedBytes = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.from([0, 255, 128, 1])]);

  const created = await apply(api, student, { bytes: uploadedBytes });
  assert.equal(created.status, 201);
  assert.equal(created.body.id, 'A25');

  for (const token of [executive, student]) {
    const downloaded = await api.get('/api/applications/A25/cv', { token, raw: true });
    assert.equal(downloaded.status, 200);
    assert.equal(downloaded.headers['content-type'], 'application/pdf');
    assert.equal(downloaded.headers['content-disposition'], 'attachment; filename="cv-A25.pdf"');
    assert.deepEqual(downloaded.body, uploadedBytes);
  }

  await writeFile(join(api.uploadDir, 'index.js'), '<!doctype html><html>not a CV</html>');
  const unknownCv = await api.get('/api/applications/index.js/cv', { token: executive });
  assert.equal(unknownCv.status, 404);
  assert.equal(unknownCv.body.error.code, 'NOT_FOUND');
});
