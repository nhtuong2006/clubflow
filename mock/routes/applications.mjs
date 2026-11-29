// Applications routes — 04-applications.md
// Multipart parsing is done with Node built-ins only (no npm packages).

import { Buffer } from 'node:buffer';

// ------------------------------------------------------------------ multipart

function parseMultipart(buffer, boundary) {
  const sep = Buffer.from(`--${boundary}`);
  const crlf = Buffer.from('\r\n');
  const fields = {};
  let files = {};
  let pos = 0;

  while (pos < buffer.length) {
    // find boundary
    const boundaryPos = indexOf(buffer, sep, pos);
    if (boundaryPos === -1) break;
    pos = boundaryPos + sep.length;
    if (buffer[pos] === 0x2d && buffer[pos + 1] === 0x2d) break; // --
    if (buffer[pos] === 0x0d && buffer[pos + 1] === 0x0a) pos += 2;
    else break;

    // read headers
    const headers = {};
    while (pos < buffer.length) {
      const lineEnd = indexOf(buffer, crlf, pos);
      if (lineEnd === -1 || lineEnd === pos) { pos += 2; break; }
      const line = buffer.slice(pos, lineEnd).toString('utf8');
      pos = lineEnd + 2;
      const m = line.match(/^([\w-]+)\s*:\s*(.*)$/i);
      if (m) headers[m[1].toLowerCase()] = m[2];
    }

    const disposition = headers['content-disposition'] || '';
    const nameMatch = disposition.match(/name="([^"]*)"/);
    const filenameMatch = disposition.match(/filename="([^"]*)"/);
    const fieldName = nameMatch ? nameMatch[1] : null;
    if (!fieldName) continue;

    // find the end of content (next boundary)
    const nextBoundary = indexOf(buffer, sep, pos);
    let contentEnd = nextBoundary === -1 ? buffer.length : nextBoundary;
    // strip trailing CRLF
    if (contentEnd >= 2 && buffer[contentEnd - 2] === 0x0d && buffer[contentEnd - 1] === 0x0a) {
      contentEnd -= 2;
    }
    const content = buffer.slice(pos, contentEnd);
    pos = nextBoundary === -1 ? buffer.length : nextBoundary;

    if (filenameMatch) {
      files[fieldName] = {
        filename: filenameMatch[1],
        contentType: (headers['content-type'] || 'application/octet-stream').trim(),
        data: content
      };
    } else {
      fields[fieldName] = content.toString('utf8');
    }
  }

  return { fields, files };
}

function indexOf(haystack, needle, start = 0) {
  for (let i = start; i <= haystack.length - needle.length; i++) {
    let found = true;
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) { found = false; break; }
    }
    if (found) return i;
  }
  return -1;
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    request.on('data', (chunk) => chunks.push(chunk));
    request.on('end', () => resolve(Buffer.concat(chunks)));
    request.on('error', reject);
  });
}

// ------------------------------------------------------------------ helpers

function countWords(text) {
  return text.trim().split(/\s+/).filter((w) => w.length > 0).length;
}

function csvEscape(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toSummaryObject(app) {
  return {
    id: app.id,
    campaignId: app.campaignId,
    positionId: app.positionId,
    positionTitle: app.positionTitle,
    applicantId: app.applicantId,
    applicantName: app.applicantName,
    submittedAt: app.submittedAt,
    status: app.status
  };
}

// Shared Executive view — single copy, used by GET /api/applications/:id,
// note, decision (this file) and PUT /api/applications/:id/result
// (assessments.mjs). Includes assessment, result and resultPublished
// per 06-assessments.md (Executive view only). assessments is the shared
// state array.
export function toExecView(app, assessments) {
  const assessment = (assessments || []).find((a) => a.applicationId === app.id) || null;
  return {
    id: app.id,
    campaignId: app.campaignId,
    positionId: app.positionId,
    positionTitle: app.positionTitle,
    applicantId: app.applicantId,
    applicantName: app.applicantName,
    studentId: app.studentId,
    studentEmail: app.studentEmail,
    phone: app.phone,
    statement: app.statement,
    availability: app.availability,
    submittedAt: app.submittedAt,
    status: app.status,
    note: app.note,
    interview: app.interview,
    assessment: assessment,
    result: app.result,
    resultPublished: app.resultPublished === true
  };
}

function toApplicantView(app) {
  return {
    id: app.id,
    campaignId: app.campaignId,
    positionId: app.positionId,
    positionTitle: app.positionTitle,
    applicantId: app.applicantId,
    applicantName: app.applicantName,
    studentId: app.studentId,
    studentEmail: app.studentEmail,
    phone: app.phone,
    statement: app.statement,
    availability: app.availability,
    submittedAt: app.submittedAt,
    status: app.status,
    interview: app.interview,
    // Applicants only see result after publication (06-assessments.md)
    result: app.resultPublished ? app.result : null
  };
}

function toInterviewerView(app) {
  const view = {
    id: app.id,
    campaignId: app.campaignId,
    positionId: app.positionId,
    positionTitle: app.positionTitle,
    applicantId: app.applicantId,
    applicantName: app.applicantName,
    studentId: app.studentId,
    statement: app.statement,
    submittedAt: app.submittedAt,
    status: app.status
  };
  if (app.interview) view.interview = app.interview;
  return view;
}

function applyFilters(apps, query) {
  let result = apps;

  if (query.q) {
    const q = query.q.toLowerCase();
    result = result.filter((a) =>
      a.applicantName.toLowerCase().includes(q) ||
      a.studentId.toLowerCase().includes(q) ||
      a.positionTitle.toLowerCase().includes(q)
    );
  }

  if (query.positionId) {
    result = result.filter((a) => a.positionId === query.positionId);
  }

  if (query.status) {
    result = result.filter((a) => a.status === query.status);
  }

  return result;
}

function sortApps(apps, sortBy, sortDir) {
  const field = ['submittedAt', 'applicantName', 'positionTitle'].includes(sortBy) ? sortBy : 'submittedAt';
  const dir = sortDir === 'desc' ? -1 : 1;
  return [...apps].sort((a, b) => {
    const av = a[field] ?? '';
    const bv = b[field] ?? '';
    if (av < bv) return -1 * dir;
    if (av > bv) return 1 * dir;
    return 0;
  });
}

export function registerApplicationRoutes(router) {
  // GET /api/applications/stats — before /:id
  router.add('GET', '/api/applications/stats', { data: true }, async (ctx) => {
    const user = ctx.requireUser();
    if (user.role !== 'executive') ctx.fail(403, 'FORBIDDEN', 'You may not view application statistics.');
    const apps = ctx.state.empty ? [] : ctx.state.applications;
    const submitted = apps.filter((a) => a.status === 'submitted').length;
    const shortlisted = apps.filter((a) => a.status === 'shortlisted').length;
    const rejected = apps.filter((a) => a.status === 'rejected').length;
    const totalApplicants = new Set(apps.map((a) => a.applicantId)).size;
    return {
      status: 200,
      body: {
        total: apps.length,
        submitted,
        shortlisted,
        rejected,
        totalApplicants
      }
    };
  });

  // GET /api/applications/export — before /:id
  router.add('GET', '/api/applications/export', { data: true }, async (ctx) => {
    const user = ctx.requireUser();
    if (user.role !== 'executive') ctx.fail(403, 'FORBIDDEN', 'You may not export applications.');
    const url = new URL(ctx.request.url, 'http://localhost');
    const q = url.searchParams.get('q') || '';
    const positionId = url.searchParams.get('positionId') || '';
    const status = url.searchParams.get('status') || '';

    let apps = applyFilters(ctx.state.empty ? [] : ctx.state.applications, { q, positionId, status });
    apps = sortApps(apps, 'submittedAt', 'asc');

    const header = 'id,positionTitle,applicantName,studentId,studentEmail,phone,submittedAt,status';
    const rows = apps.map((a) =>
      [a.id, a.positionTitle, a.applicantName, a.studentId, a.studentEmail, a.phone, a.submittedAt, a.status]
        .map(csvEscape)
        .join(',')
    );
    const csv = [header, ...rows].join('\r\n');

    ctx.request._skipJson = true;
    return { status: 200, body: csv, csv: true };
  });

  // GET /api/applications/mine — before /:id
  router.add('GET', '/api/applications/mine', { data: true }, async (ctx) => {
    const user = ctx.requireUser();
    if (user.role !== 'applicant') ctx.fail(403, 'FORBIDDEN', 'You may not view this resource.');
    const apps = (ctx.state.empty ? [] : ctx.state.applications).filter((a) => a.applicantId === user.id);
    return {
      status: 200,
      body: {
        items: apps.map((a) => ({
          id: a.id,
          campaignId: a.campaignId,
          positionId: a.positionId,
          positionTitle: a.positionTitle,
          submittedAt: a.submittedAt,
          status: a.status,
          interview: a.interview,
          // Applicants only see result after publication (06-assessments.md)
          result: a.resultPublished ? a.result : null
        }))
      }
    };
  });

  // GET /api/applications
  router.add('GET', '/api/applications', { data: true }, async (ctx) => {
    const user = ctx.requireUser();
    if (user.role !== 'executive') ctx.fail(403, 'FORBIDDEN', 'You may not view applications.');
    const url = new URL(ctx.request.url, 'http://localhost');
    const q = url.searchParams.get('q') || '';
    const positionId = url.searchParams.get('positionId') || '';
    const status = url.searchParams.get('status') || '';
    const sortBy = url.searchParams.get('sortBy') || 'submittedAt';
    const sortDir = url.searchParams.get('sortDir') || 'asc';
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10));
    const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get('limit') || '10', 10)));

    const allApplications = ctx.state.empty ? [] : ctx.state.applications;
    let filtered = applyFilters(allApplications, { q, positionId, status });
    filtered = sortApps(filtered, sortBy, sortDir);

    const total = filtered.length;
    const start = (page - 1) * limit;
    const items = filtered.slice(start, start + limit).map(toSummaryObject);

    // summary counts within the current filter scope
    const allFiltered = applyFilters(allApplications, { q, positionId, status });
    const summary = {
      submitted: allFiltered.filter((a) => a.status === 'submitted').length,
      shortlisted: allFiltered.filter((a) => a.status === 'shortlisted').length,
      rejected: allFiltered.filter((a) => a.status === 'rejected').length
    };

    return { status: 200, body: { items, page, limit, total, summary } };
  });

  // POST /api/applications
  router.add('POST', '/api/applications', { data: true }, async (ctx) => {
    const user = ctx.requireUser();
    if (user.role !== 'applicant') ctx.fail(403, 'FORBIDDEN', 'You may not submit applications.');

    // Parse multipart body
    const contentType = ctx.request.headers['content-type'] || '';
    const boundaryMatch = contentType.match(/boundary=([^\s;]+)/);
    if (!boundaryMatch) ctx.fail(400, 'VALIDATION', 'The application has invalid fields.', { cv: 'File must be a PDF and at most 5 MB.' });

    const boundary = boundaryMatch[1];
    const rawBuffer = await readBody(ctx.request);
    const { fields, files } = parseMultipart(rawBuffer, boundary);

    const errors = {};
    const { campaignId, positionId, studentId, studentEmail, phone, statement, availability: availabilityStr } = fields;

    if (!campaignId) errors.campaignId = 'Required.';
    if (!positionId) errors.positionId = 'Required.';
    if (!studentId || studentId.length < 1 || studentId.length > 20) errors.studentId = 'Must be 1 to 20 characters.';
    if (!studentEmail || !/^\S+@\S+\.\S+$/.test(studentEmail)) errors.studentEmail = 'Must be a valid e-mail address.';
    if (!phone || phone.length < 1 || phone.length > 20) errors.phone = 'Must be 1 to 20 characters.';
    if (!statement) {
      errors.statement = 'Required.';
    } else if (countWords(statement) > 300) {
      errors.statement = 'Must be at most 300 words.';
    }

    let availability = [];
    if (!availabilityStr) {
      errors.availability = 'At least one slot id required.';
    } else {
      try {
        availability = JSON.parse(availabilityStr);
        if (!Array.isArray(availability) || availability.length === 0) {
          errors.availability = 'At least one slot id required.';
        } else {
          // Validate slot ids against campaign setup
          const setupData = ctx.state.setup.data;
          const validSlotIds = setupData ? setupData.slots.map((s) => s.id) : [];
          for (const slotId of availability) {
            if (!validSlotIds.includes(slotId)) {
              errors.availability = 'Each slot id must be from the campaign\'s current slot list.';
              break;
            }
          }
        }
      } catch {
        errors.availability = 'Must be a JSON array of slot ids.';
      }
    }

    const cvFile = files.cv;
    if (!cvFile) {
      errors.cv = 'File must be a PDF and at most 5 MB.';
    } else {
      const isPdf = cvFile.contentType === 'application/pdf' || cvFile.filename.toLowerCase().endsWith('.pdf');
      const isSmall = cvFile.data.length <= 5 * 1024 * 1024;
      if (!isPdf || !isSmall) {
        errors.cv = 'File must be a PDF and at most 5 MB.';
      }
    }

    if (Object.keys(errors).length) ctx.validation(errors, 'The application has invalid fields.');

    // Find the campaign
    const campaign = ctx.state.campaigns.items.find((c) => c.id === campaignId);
    if (!campaign) ctx.fail(404, 'NOT_FOUND', `Campaign ${campaignId} was not found.`);

    // Check if campaign is accepting applications (409 if not)
    if (!campaign.acceptingApplications) {
      ctx.fail(409, 'CONFLICT', 'This campaign is no longer accepting applications.');
    }

    // Check if position exists in campaign
    const position = campaign.positions.find((p) => p.id === positionId);
    if (!position) ctx.fail(404, 'NOT_FOUND', `Position ${positionId} was not found.`);

    // Check for duplicate application (same applicant + same position in campaign)
    const existing = ctx.state.applications.find(
      (a) => a.applicantId === user.id && a.positionId === positionId && a.campaignId === campaignId
    );
    if (existing) {
      ctx.fail(409, 'CONFLICT', 'You already have an application for this position.', undefined, { existingId: existing.id });
    }

    // Generate id
    const nextId = ctx.state.applications.reduce((max, a) => {
      const n = parseInt(a.id.replace(/^A/, ''), 10);
      return Number.isNaN(n) ? max : Math.max(max, n);
    }, 0) + 1;
    const id = `A${String(nextId).padStart(2, '0')}`;

    const submittedAt = new Date().toISOString().replace('Z', '+07:00');
    const app = {
      id,
      campaignId,
      positionId,
      positionTitle: position.title,
      applicantId: user.id,
      applicantName: user.name,
      studentId,
      studentEmail,
      phone,
      statement,
      availability,
      submittedAt,
      status: 'submitted',
      note: null,
      interview: null,
      result: null,
      cvData: cvFile.data
    };

    ctx.state.applications.push(app);
    return { status: 201, body: toApplicantView(app) };
  });

  // GET /api/applications/:id
  router.add('GET', '/api/applications/:id', { data: true }, async (ctx) => {
    const user = ctx.requireUser();
    const app = ctx.state.applications.find((a) => a.id === ctx.params.id);
    if (!app) ctx.fail(404, 'NOT_FOUND', `Application ${ctx.params.id} was not found.`);

    if (user.role === 'executive') {
      return { status: 200, body: toExecView(app, ctx.state.assessments) };
    }
    if (user.role === 'applicant') {
      if (app.applicantId !== user.id) ctx.fail(403, 'FORBIDDEN', 'You may not view this application.');
      return { status: 200, body: toApplicantView(app) };
    }
    if (user.role === 'interviewer') {
      // Check if this interviewer is assigned to this application via schedule
      const sched = ctx.state.schedule.data;
      const assigned = sched && sched.entries.some(
        (e) => e.applicationId === app.id && e.interviewerId === user.id
      );
      if (!assigned) ctx.fail(403, 'FORBIDDEN', 'You may not view this application.');
      return { status: 200, body: toInterviewerView(app) };
    }
    ctx.fail(403, 'FORBIDDEN', 'You may not view this application.');
  });

  // GET /api/applications/:id/cv
  router.add('GET', '/api/applications/:id/cv', { data: true }, async (ctx) => {
    const user = ctx.requireUser();
    const app = ctx.state.applications.find((a) => a.id === ctx.params.id);
    if (!app) ctx.fail(404, 'NOT_FOUND', `Application ${ctx.params.id} was not found.`);

    let allowed = false;
    if (user.role === 'executive') allowed = true;
    if (user.role === 'applicant' && app.applicantId === user.id) allowed = true;
    if (user.role === 'interviewer') {
      const sched = ctx.state.schedule.data;
      allowed = sched && sched.entries.some(
        (e) => e.applicationId === app.id && e.interviewerId === user.id
      );
    }
    if (!allowed) ctx.fail(403, 'FORBIDDEN', 'You may not access this CV.');
    if (!app.cvData) ctx.fail(404, 'NOT_FOUND', 'The CV has not been uploaded yet.');

    return { status: 200, body: app.cvData, pdf: true, id: app.id };
  });

  // POST /api/applications/:id/note
  router.add('POST', '/api/applications/:id/note', { data: true }, async (ctx) => {
    const body = await ctx.readJson();
    const user = ctx.requireUser();
    if (user.role !== 'executive') ctx.fail(403, 'FORBIDDEN', 'You may not add notes to applications.');
    const app = ctx.state.applications.find((a) => a.id === ctx.params.id);
    if (!app) ctx.fail(404, 'NOT_FOUND', `Application ${ctx.params.id} was not found.`);

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      ctx.validation({ note: 'Must be a string or null.' }, 'The note has invalid fields.');
    }
    if (!('note' in body) || (body.note !== null && typeof body.note !== 'string')) {
      ctx.validation({ note: 'Must be a string or null.' }, 'The note has invalid fields.');
    }

    app.note = body.note;
    return { status: 200, body: toExecView(app, ctx.state.assessments) };
  });

  // POST /api/applications/:id/decision
  router.add('POST', '/api/applications/:id/decision', { data: true }, async (ctx) => {
    const body = await ctx.readJson();
    const user = ctx.requireUser();
    if (user.role !== 'executive') ctx.fail(403, 'FORBIDDEN', 'You may not make decisions on applications.');
    const app = ctx.state.applications.find((a) => a.id === ctx.params.id);
    if (!app) ctx.fail(404, 'NOT_FOUND', `Application ${ctx.params.id} was not found.`);

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      ctx.validation({ status: 'Must be shortlisted or rejected.' }, 'The decision has invalid fields.');
    }
    if (!body.status || !['shortlisted', 'rejected'].includes(body.status)) {
      ctx.validation({ status: 'Must be shortlisted or rejected.' }, 'The decision has invalid fields.');
    }

    // After schedule confirmed → 409
    if (ctx.state.schedule.data && ctx.state.schedule.data.state === 'confirmed') {
      ctx.fail(409, 'CONFLICT', 'The schedule has been confirmed; decisions are locked.');
    }

    app.status = body.status;
    return { status: 200, body: toExecView(app, ctx.state.assessments) };
  });
}
