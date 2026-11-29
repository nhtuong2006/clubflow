// Assessments and results routes — 06-assessments.md

// ------------------------------------------------------------------ helpers

function toExecViewWithAssessment(app, assessments) {
  const assessment = assessments.find((a) => a.applicationId === app.id) || null;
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

export function registerAssessmentRoutes(router) {
  // POST /api/interviews/:id/assessment — Interviewer assigned to this entry only
  router.add('POST', '/api/interviews/:id/assessment', { data: true }, async (ctx) => {
    const body = await ctx.readJson();
    const user = ctx.requireUser();

    // Role check: must be an Interviewer (not applicant, executive, etc.)
    if (user.role !== 'interviewer') {
      ctx.fail(403, 'FORBIDDEN', 'Only the assigned Interviewer may submit an assessment.');
    }

    // 404 if interview not found
    const sched = ctx.state.schedule.data;
    const entry = sched && sched.entries.find((e) => e.id === ctx.params.id);
    if (!entry) {
      ctx.fail(404, 'NOT_FOUND', `Interview ${ctx.params.id} was not found.`);
    }

    // 403 if this interviewer is not assigned to this entry
    if (entry.interviewerId !== user.id) {
      ctx.fail(403, 'FORBIDDEN', 'You are not assigned to this interview.');
    }

    // VALIDATION: comment, score, suggestion — before CONFLICT per README order
    const fields = {};
    if (!body.comment || typeof body.comment !== 'string' || body.comment.trim().length === 0) {
      fields.comment = 'Comment is required.';
    } else if (body.comment.length > 2000) {
      fields.comment = 'Comment must be at most 2000 characters.';
    }
    if ('score' in body && body.score !== null && body.score !== undefined) {
      if (!Number.isInteger(body.score) || body.score < 1 || body.score > 5) {
        fields.score = 'Must be an integer from 1 to 5.';
      }
    }
    if ('suggestion' in body && body.suggestion !== null && body.suggestion !== undefined) {
      if (!['pass', 'fail'].includes(body.suggestion)) {
        fields.suggestion = 'Must be pass or fail.';
      }
    }
    if (Object.keys(fields).length) {
      ctx.fail(400, 'VALIDATION', 'The assessment has invalid fields.', fields);
    }

    // 409 if schedule is not confirmed
    if (!sched || sched.state !== 'confirmed') {
      ctx.fail(409, 'CONFLICT', 'The schedule is not confirmed.');
    }

    // 409 if this interview already has an assessment
    const existing = ctx.state.assessments.find((a) => a.interviewId === ctx.params.id);
    if (existing) {
      ctx.fail(409, 'CONFLICT', 'This interview already has an assessment.');
    }

    const assessment = {
      interviewId: ctx.params.id,
      applicationId: entry.applicationId,
      comment: body.comment,
      score: (body.score !== undefined && body.score !== null) ? body.score : null,
      suggestion: (body.suggestion !== undefined && body.suggestion !== null) ? body.suggestion : null,
      submittedAt: '2026-11-20T10:30:00+07:00'
    };

    ctx.state.assessments.push(assessment);
    return { status: 201, body: assessment };
  });

  // PUT /api/applications/:id/result — Executive only
  router.add('PUT', '/api/applications/:id/result', { data: true }, async (ctx) => {
    const body = await ctx.readJson();
    const user = ctx.requireUser();

    // Role check: Executive only
    if (user.role !== 'executive') {
      ctx.fail(403, 'FORBIDDEN', 'Only an Executive may record results.');
    }

    // 404: application not found
    const app = ctx.state.applications.find((a) => a.id === ctx.params.id);
    if (!app) {
      ctx.fail(404, 'NOT_FOUND', `Application ${ctx.params.id} was not found.`);
    }

    // VALIDATION: result must be pass or fail
    if (!body.result || !['pass', 'fail'].includes(body.result)) {
      ctx.fail(400, 'VALIDATION', 'The result has invalid fields.', { result: 'Must be pass or fail.' });
    }

    // 409: application must be shortlisted
    if (app.status !== 'shortlisted') {
      ctx.fail(409, 'CONFLICT', 'The application is not shortlisted.');
    }

    // 409: schedule must be confirmed
    const sched = ctx.state.schedule.data;
    if (!sched || sched.state !== 'confirmed') {
      ctx.fail(409, 'CONFLICT', 'The schedule is not confirmed.');
    }

    // 409: results must not be published yet
    if (ctx.state.resultsPublished) {
      ctx.fail(409, 'CONFLICT', 'Results have already been published.');
    }

    // Record the result
    app.result = body.result;
    if (app.resultPublished === undefined) app.resultPublished = false;

    return { status: 200, body: toExecViewWithAssessment(app, ctx.state.assessments) };
  });

  // POST /api/campaigns/:id/results/publish — Executive only
  router.add('POST', '/api/campaigns/:id/results/publish', { data: true }, async (ctx) => {
    const user = ctx.requireUser();

    // Role check: Executive only
    if (user.role !== 'executive') {
      ctx.fail(403, 'FORBIDDEN', 'Only an Executive may publish results.');
    }

    // 404: campaign not found
    const campaign = ctx.state.campaigns.items.find((c) => c.id === ctx.params.id);
    if (!campaign) {
      ctx.fail(404, 'NOT_FOUND', `Campaign ${ctx.params.id} was not found.`);
    }

    // 409: already published
    if (ctx.state.resultsPublished) {
      ctx.fail(409, 'CONFLICT', 'Results have already been published.');
    }

    // 409: all shortlisted applications must have a recorded result
    const shortlisted = ctx.state.applications.filter(
      (a) => a.campaignId === ctx.params.id && a.status === 'shortlisted'
    );
    const missing = shortlisted.filter((a) => !a.result);
    if (missing.length > 0) {
      const ids = missing.map((a) => a.id).join(', ');
      ctx.fail(409, 'CONFLICT', `Results are missing for shortlisted applications ${ids}.`);
    }

    // Publish: mark results as published and create notifications.
    // Sort ascending by application id so notifications get consistent ids
    // matching the contract example: A01→n-01, A02→n-02, A25→n-03.
    const toPublish = [...shortlisted].sort((a, b) => {
      if (a.id < b.id) return -1;
      if (a.id > b.id) return 1;
      return 0;
    });

    // Base timestamp from the contract example: 2026-11-20T12:00:00+07:00
    toPublish.forEach((app, index) => {
      app.resultPublished = true;
      const resultWord = app.result === 'pass' ? 'Pass' : 'Fail';
      // timestamps: n-01 at :00, n-02 at :01, n-03 at :02 — but example shows newest first
      // means A25(n-03) at :02, A02(n-02) at :01, A01(n-01) at :00
      const secondOffset = index; // A01→0, A02→1, A25→2
      const ts = `2026-11-20T12:00:0${secondOffset}+07:00`;
      ctx.state.notifications.push({
        id: `n-${String(index + 1).padStart(2, '0')}`,
        applicationId: app.id,
        message: `Your result for ${app.positionTitle} is ${resultWord}.`,
        createdAt: ts
      });
    });

    ctx.state.resultsPublished = true;

    return { status: 200, body: { campaignId: ctx.params.id, published: toPublish.length } };
  });

  // GET /api/notifications — Applicant only
  router.add('GET', '/api/notifications', { data: true }, async (ctx) => {
    const user = ctx.requireUser();

    // Role check: Applicant only
    if (user.role !== 'applicant') {
      ctx.fail(403, 'FORBIDDEN', 'Only an Applicant may view notifications.');
    }

    // Get this applicant's application ids
    const myAppIds = new Set(
      ctx.state.applications
        .filter((a) => a.applicantId === user.id)
        .map((a) => a.id)
    );

    // Filter notifications to this applicant's applications, newest first
    const myNotifications = ctx.state.notifications
      .filter((n) => myAppIds.has(n.applicationId))
      .slice()
      .reverse();

    return { status: 200, body: { items: myNotifications } };
  });
}
