import assert from 'node:assert/strict';
import test from 'node:test';
import { lockDb, resetDb, runSeed, startApi } from './helpers.js';
import { signIn } from './sign-in.js';

const secret = 'test-jwt-secret';
// The campaign c-2026 runs 2026-11-02 to 2026-11-15. The state is built
// under an open server (APP_TODAY 2026-11-10) and confirmed under a closed
// one (APP_TODAY 2026-11-18), both against the same database, because the
// server decides acceptingApplications from the date (README.md, "Time").
const openEnvironment = {
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: secret,
  APP_TODAY: '2026-11-10',
  CORS_ORIGIN: 'http://localhost:5173',
};
const closedEnvironment = {
  ...openEnvironment,
  APP_TODAY: '2026-11-18',
};

async function execToken(api) {
  const response = await signIn(api, 'exec@clubflow.test', 'exec-demo');
  assert.equal(response.status, 200);
  return response.body.token;
}

async function decide(api, token, applicationId, status) {
  const response = await api.post(`/api/applications/${applicationId}/decision`, {
    token,
    body: { status },
  });
  assert.equal(
    response.status,
    200,
    `deciding ${applicationId} (${status}) failed: ${JSON.stringify(response.body)}`
  );
}

function entryByApplication(schedule, applicationId) {
  const entry = schedule.entries.find((e) => e.applicationId === applicationId);
  assert.ok(entry, `no entry for ${applicationId} in the schedule`);
  return entry;
}

test('R7 the Executive exports the confirmed schedule as CSV', async (t) => {
  t.after(await lockDb({ env: openEnvironment }));
  await resetDb({ env: openEnvironment });
  const seeded = await runSeed({ env: openEnvironment });
  assert.equal(seeded.code, 0, seeded.output);

  const api = await startApi({ env: openEnvironment });
  t.after(() => api.stop());
  const token = await execToken(api);

  // Save the interview setup.
  const setup = await api.put('/api/campaigns/c-2026/interview-setup', {
    token,
    body: {
      slotDuration: 20,
      slots: [
        { start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' },
        { start: '2026-11-20T09:20:00+07:00', end: '2026-11-20T09:40:00+07:00' },
        { start: '2026-11-20T09:40:00+07:00', end: '2026-11-20T10:00:00+07:00' },
      ],
      rooms: ['Room A-101', 'Room B-202'],
      interviewers: [
        {
          userId: 'u-int-content',
          positions: ['p-content', 'p-design', 'p-events'],
          availableSlots: ['s-1', 's-2'],
        },
        {
          userId: 'u-int-comms',
          positions: ['p-communications'],
          availableSlots: ['s-1', 's-2', 's-3'],
        },
      ],
    },
  });
  assert.equal(setup.status, 200, JSON.stringify(setup.body));

  // Shortlist both of Student A's applications; A03–A24 are rejected in
  // the seed, so every application is then reviewed.
  await decide(api, token, 'A01', 'shortlisted');
  await decide(api, token, 'A02', 'shortlisted');

  // Generate the draft: the A02 entry is in Conflict at s-1 against the
  // A01 entry; resolve it to s-3 in Room B-202.
  const generate = await api.post('/api/campaigns/c-2026/schedule/generate', {
    token,
    body: {
      date: '2026-11-20',
      windowStart: '09:00',
      windowEnd: '12:00',
      slotDuration: 20,
    },
  });
  assert.equal(generate.status, 200, `generate failed: ${JSON.stringify(generate.body)}`);

  const a01Entry = entryByApplication(generate.body, 'A01');
  const a02Entry = entryByApplication(generate.body, 'A02');
  // A01 and A02 are both Student A: the draft puts both entries in
  // Conflict against each other at s-1 (R6).
  assert.equal(a01Entry.status, 'conflict');
  assert.equal(a02Entry.status, 'conflict');

  const resolve = await api.patch(`/api/schedule/entries/${a02Entry.id}`, {
    token,
    body: { slotId: 's-3', room: 'Room B-202' },
  });
  assert.equal(resolve.status, 200, JSON.stringify(resolve.body));
  assert.equal(entryByApplication(resolve.body, 'A01').status, 'proposed');
  assert.equal(entryByApplication(resolve.body, 'A02').status, 'proposed');

  // Applications closed: the same database, the server's today past the
  // closing date.
  await api.stop();
  const closedApi = await startApi({ env: closedEnvironment });
  t.after(() => closedApi.stop());

  const current = await closedApi.get('/api/campaigns/current', { token });
  assert.equal(current.status, 200);
  assert.equal(current.body.acceptingApplications, false, 'the campaign should be closed');

  // Confirm. The assertions on its answer sit at the end of the test so
  // that, while confirm and export are unimplemented, the test fails on
  // the export request (the endpoint under test) rather than on this
  // state-building call; if confirm ever misbehaves, the CSV assertions
  // below (entries "confirmed") fail before the tail is reached.
  const confirm = await closedApi.post('/api/campaigns/c-2026/schedule/confirm', { token });

  const studentA = await signIn(closedApi, 'studenta@clubflow.test', 'studenta-demo');
  assert.equal(studentA.status, 200);

  // No token: 401.
  const noToken = await closedApi.get('/api/campaigns/c-2026/schedule/export');
  assert.equal(noToken.status, 401, `no token: ${JSON.stringify(noToken.body)}`);
  assert.equal(noToken.body.error.code, 'UNAUTHENTICATED');

  // Student A: 403.
  const asStudent = await closedApi.get('/api/campaigns/c-2026/schedule/export', {
    token: studentA.body.token,
  });
  assert.equal(asStudent.status, 403, `studentA: ${JSON.stringify(asStudent.body)}`);
  assert.equal(asStudent.body.error.code, 'FORBIDDEN');

  // The Executive exports the confirmed schedule.
  const exported = await closedApi.get('/api/campaigns/c-2026/schedule/export', { token });
  assert.equal(exported.status, 200, `export: ${JSON.stringify(exported.body)}`);

  const contentType = exported.headers['content-type'] ?? '';
  assert.ok(
    contentType.includes('text/csv'),
    `content-type is not text/csv: ${contentType}`
  );

  const csv = exported.body.toString('utf8');

  // CRLF line endings: every line ends with \r\n, no bare \n.
  assert.ok(csv.endsWith('\r\n'), 'the CSV does not end with CRLF');
  const bareLf = /[^\r]\n/.test(csv);
  assert.equal(bareLf, false, 'the CSV contains line feeds not preceded by a carriage return');

  const lines = csv.split('\r\n').filter((line) => line.length > 0);
  assert.equal(lines.length, 3, `the CSV has ${lines.length} lines, expected header + 2 entries`);

  // The header row exactly as the contract says.
  assert.equal(
    lines[0],
    'entryId,applicationId,applicantName,positionTitle,interviewerName,room,start,end,status',
    `header row: ${lines[0]}`
  );

  const rows = lines.slice(1).map((line) => line.split(','));
  assert.equal(rows.length, 2, `the CSV has ${rows.length} data rows, expected one per entry`);
  for (const row of rows) {
    assert.equal(row.length, 9, `a row has ${row.length} columns, expected 9`);
    for (const value of row) {
      assert.notEqual(value, 'null', `a null field was exported as the string "null": ${row}`);
      assert.notEqual(value, 'undefined', `an unset field was exported as "undefined": ${row}`);
    }
  }

  const rowByApplication = new Map(rows.map((row) => [row[1], row]));
  const rowA01 = rowByApplication.get('A01');
  assert.ok(rowA01, 'no row for A01');
  const rowA02 = rowByApplication.get('A02');
  assert.ok(rowA02, 'no row for A02');

  assert.equal(rowA01[0], a01Entry.id);
  assert.equal(rowA01[2], 'Student A');
  assert.equal(rowA01[3], 'Content Team Specialist');
  assert.equal(rowA01[4], 'Content Interviewer');
  assert.equal(rowA01[5], 'Room A-101');
  assert.equal(rowA01[6], '2026-11-20T09:00:00+07:00');
  assert.equal(rowA01[7], '2026-11-20T09:20:00+07:00');
  assert.equal(rowA01[8], 'confirmed');

  assert.equal(rowA02[0], a02Entry.id);
  assert.equal(rowA02[2], 'Student A');
  assert.equal(rowA02[3], 'Communications Officer');
  assert.equal(rowA02[4], 'Communications Interviewer');
  assert.equal(rowA02[5], 'Room B-202');
  assert.equal(rowA02[6], '2026-11-20T09:40:00+07:00');
  assert.equal(rowA02[7], '2026-11-20T10:00:00+07:00');
  assert.equal(rowA02[8], 'confirmed');

  // The confirm that produced the confirmed state the CSV shows.
  assert.equal(confirm.status, 200, `confirm: ${JSON.stringify(confirm.body)}`);
  assert.equal(confirm.body.state, 'confirmed');
});
