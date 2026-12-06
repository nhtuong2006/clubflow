import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import multer from 'multer';
import { UPLOAD_DIR } from '../config.js';
import { isAcceptingApplications } from '../campaign-state.js';
import { pool, query } from '../db.js';
import { authenticate, requireRole } from '../middleware.js';
import { applicationsListRouter } from './application-list.js';
import { isScheduleConfirmed } from '../schedule-state.js';

const MAX_CV_BYTES = 5 * 1024 * 1024;
const defaultUploadDirectory = join(dirname(fileURLToPath(import.meta.url)), '..', 'uploads');
const uploadDirectory = resolve(UPLOAD_DIR || defaultUploadDirectory);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_CV_BYTES + 1 } });

function apiError(status, code, message, fields, existingId) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  error.fields = fields;
  error.existingId = existingId;
  return error;
}

function applicationView(row, role = 'applicant') {
  const application = {
    id: row.id,
    campaignId: row.campaign_id,
    positionId: row.position_id,
    positionTitle: row.position_title,
    applicantId: row.applicant_id,
    applicantName: row.applicant_name,
    studentId: row.student_id,
    studentEmail: row.student_email,
    phone: row.phone,
    statement: row.statement,
    availability: JSON.parse(row.availability),
    submittedAt: row.submitted_at,
    status: row.status,
    interview: null,
    result: role === 'executive' || row.result_published ? (row.result ?? null) : null
  };
  if (role === 'executive') {
    application.note = row.note;
    application.assessment = null;
    application.resultPublished = Boolean(row.result_published);
  }
  return application;
}

const applicationFields = {
  executive: [
    'id',
    'campaignId',
    'positionId',
    'positionTitle',
    'applicantId',
    'applicantName',
    'studentId',
    'studentEmail',
    'phone',
    'statement',
    'availability',
    'submittedAt',
    'status',
    'note',
    'interview',
    'result',
    'assessment',
    'resultPublished'
  ],
  applicant: [
    'id',
    'campaignId',
    'positionId',
    'positionTitle',
    'applicantId',
    'applicantName',
    'studentId',
    'studentEmail',
    'phone',
    'statement',
    'availability',
    'submittedAt',
    'status',
    'interview',
    'result'
  ],
  interviewer: ['id', 'campaignId', 'positionId', 'positionTitle', 'applicantId', 'applicantName', 'studentId', 'statement', 'submittedAt', 'status']
};

const notificationFields = ['id', 'applicationId', 'message', 'read', 'createdAt'];

function notificationView(row) {
  const values = {
    id: row.id,
    applicationId: row.application_id,
    message: row.message,
    read: row.read,
    createdAt: row.created_at
  };
  return Object.fromEntries(notificationFields.map((field) => [field, values[field]]));
}

function applicationDetailView(row, role, interview) {
  const values = {
    id: row.id,
    campaignId: row.campaign_id,
    positionId: row.position_id,
    positionTitle: row.position_title,
    applicantId: row.applicant_id,
    applicantName: row.applicant_name,
    studentId: row.student_id,
    studentEmail: row.student_email,
    phone: row.phone,
    statement: row.statement,
    availability: JSON.parse(row.availability),
    submittedAt: row.submitted_at,
    status: row.status,
    note: row.note,
    interview: interview ? { start: interview.start_time, end: interview.end_time, room: interview.room } : null,
    result: role === 'executive' || row.result_published ? (row.result ?? null) : null,
    assessment: row.assessment_id
      ? {
          interviewId: row.assessment_entry_id,
          applicationId: row.id,
          comment: row.assessment_comment,
          score: row.assessment_score,
          suggestion: row.assessment_suggestion,
          submittedAt: row.assessment_submitted_at
        }
      : null,
    resultPublished: Boolean(row.result_published)
  };
  const fields = role === 'interviewer' && interview ? [...applicationFields.interviewer, 'interview'] : applicationFields[role];
  return Object.fromEntries(fields.map((field) => [field, values[field]]));
}

async function rowForId(id) {
  const result = await query(
    `SELECT a.*, p.title AS position_title, u.name AS applicant_name,
       asm.id AS assessment_id, asm.entry_id AS assessment_entry_id, asm.comment AS assessment_comment,
       asm.score AS assessment_score, asm.suggestion AS assessment_suggestion, asm.submitted_at AS assessment_submitted_at
     FROM applications a JOIN positions p ON p.campaign_id = a.campaign_id AND p.id = a.position_id
     JOIN users u ON u.id = a.applicant_id LEFT JOIN assessments asm ON asm.application_id = a.id
     WHERE a.id = $1`,
    [id]
  );
  return result.rows[0];
}

async function confirmedInterview(applicationId) {
  const result = await query(
    `SELECT se.interviewer_id, se.start_time, se.end_time, se.room
     FROM schedule_entries se JOIN schedules s ON s.campaign_id = se.campaign_id
     WHERE se.application_id = $1 AND s.state = 'confirmed' AND se.status = 'confirmed'`,
    [applicationId]
  );
  return result.rows[0];
}

function mayViewApplication(user, application, interview) {
  return user.role === 'executive' || (user.role === 'applicant' && user.id === application.applicant_id) || (user.role === 'interviewer' && interview?.interviewer_id === user.id);
}

function validationFields(body, file, slotIds, positionExists) {
  const fields = {};
  if (typeof body.studentId !== 'string' || body.studentId.length < 1 || body.studentId.length > 20) fields.studentId = 'Student id must be 1–20 characters.';
  if (typeof body.studentEmail !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.studentEmail)) fields.studentEmail = 'E-mail must be a valid e-mail address.';
  if (typeof body.phone !== 'string' || body.phone.length < 1 || body.phone.length > 20) fields.phone = 'Phone must be 1–20 characters.';
  if (typeof body.statement !== 'string' || body.statement.trim().split(/\s+/).filter(Boolean).length > 300) fields.statement = 'Statement must be at most 300 words.';
  if (!positionExists) fields.positionId = 'Position must belong to this campaign.';
  let availability;
  try {
    availability = JSON.parse(body.availability);
  } catch {
    availability = undefined;
  }
  if (!Array.isArray(availability) || availability.length === 0 || availability.some((id) => typeof id !== 'string' || !slotIds.has(id))) {
    fields.availability = 'Availability must be a non-empty array of campaign slot ids.';
  }
  if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length > MAX_CV_BYTES || !file.buffer.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
    fields.cv = 'CV must be a PDF file no larger than 5 MB.';
  }
  return { fields, availability };
}

export const router = express.Router();

router.get('/api/applications/mine', authenticate, requireRole('applicant'), async (request, response, next) => {
  try {
    const result = await query(
      `SELECT a.id, a.campaign_id, a.position_id, p.title AS position_title,
              a.submitted_at, a.status, a.result, a.result_published,
              se.start_time AS interview_start, se.end_time AS interview_end, se.room AS interview_room
       FROM applications a
       JOIN positions p ON p.campaign_id = a.campaign_id AND p.id = a.position_id
       LEFT JOIN schedule_entries se ON se.application_id = a.id AND se.status = 'confirmed'
       LEFT JOIN schedules s ON s.campaign_id = a.campaign_id AND s.state = 'confirmed'
         AND se.campaign_id = s.campaign_id
       WHERE a.applicant_id = $1
       ORDER BY a.submitted_at, a.id`,
      [request.user.id]
    );
    const items = result.rows.map((row) => ({
      id: row.id,
      campaignId: row.campaign_id,
      positionId: row.position_id,
      positionTitle: row.position_title,
      submittedAt: row.submitted_at,
      status: row.status,
      interview: row.interview_start && row.interview_end && row.interview_room ? { start: row.interview_start, end: row.interview_end, room: row.interview_room } : null,
      result: row.result_published ? (row.result ?? null) : null
    }));
    response.json({ items });
  } catch (error) {
    next(error);
  }
});

router.get('/api/applications/stats', authenticate, requireRole('executive'), async (_request, response, next) => {
  try {
    const result = await query(
      `SELECT COUNT(*)::integer AS total, COUNT(*) FILTER (WHERE status = 'submitted')::integer AS submitted,
       COUNT(*) FILTER (WHERE status = 'shortlisted')::integer AS shortlisted,
       COUNT(*) FILTER (WHERE status = 'rejected')::integer AS rejected,
       COUNT(DISTINCT applicant_id)::integer AS "totalApplicants" FROM applications`,
      []
    );
    response.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

router.use(applicationsListRouter);

router.get('/api/notifications', authenticate, requireRole('applicant'), async (request, response, next) => {
  try {
    const result = await query(
      `SELECT id, application_id, message, read, created_at
       FROM notifications WHERE applicant_id = $1 ORDER BY created_at DESC, id DESC`,
      [request.user.id]
    );
    response.json({ items: result.rows.map(notificationView) });
  } catch (error) {
    next(error);
  }
});

router.patch('/api/notifications/:id/read', authenticate, requireRole('applicant'), async (request, response, next) => {
  try {
    const found = await query('SELECT id, applicant_id, application_id, message, read, created_at FROM notifications WHERE id = $1', [request.params.id]);
    const notification = found.rows[0];
    if (!notification) throw apiError(404, 'NOT_FOUND', `Notification ${request.params.id} was not found.`);
    if (notification.applicant_id !== request.user.id) throw apiError(403, 'FORBIDDEN', 'You are not allowed to do that.');
    const updated = await query('UPDATE notifications SET read = TRUE WHERE id = $1 RETURNING id, application_id, message, read, created_at', [notification.id]);
    response.json(notificationView(updated.rows[0]));
  } catch (error) {
    next(error);
  }
});

router.post('/api/applications', authenticate, requireRole('applicant'), upload.single('cv'), async (request, response, next) => {
  let storedFilename;
  try {
    const body = request.body ?? {};
    const campaignResult = await query('SELECT id, opens_at, closes_at, status FROM campaigns WHERE id = $1', [body.campaignId]);
    const campaign = campaignResult.rows[0];
    if (!campaign) throw apiError(400, 'VALIDATION', 'Please fix the invalid fields.', { campaignId: 'Campaign must be the current campaign.' });
    const positionResult = await query('SELECT 1 FROM positions WHERE campaign_id = $1 AND id = $2', [campaign.id, body.positionId]);
    const slotResult = await query('SELECT id FROM slots WHERE campaign_id = $1', [campaign.id]);
    const { fields, availability } = validationFields(body, request.file, new Set(slotResult.rows.map(({ id }) => id)), Boolean(positionResult.rows[0]));
    if (Object.keys(fields).length) throw apiError(400, 'VALIDATION', 'Please fix the invalid fields.', fields);
    if (!isAcceptingApplications({ status: campaign.status, opensAt: campaign.opens_at, closesAt: campaign.closes_at })) {
      throw apiError(409, 'CONFLICT', 'This campaign is no longer accepting applications.');
    }
    await mkdir(uploadDirectory, { recursive: true });
    storedFilename = `${randomUUID()}.pdf`;
    await writeFile(join(uploadDirectory, storedFilename), request.file.buffer, { flag: 'wx' });
    const inserted = await query(
      `INSERT INTO applications (campaign_id, position_id, applicant_id, student_id, student_email, phone, statement, availability, submitted_at, status, note, cv_filename)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'submitted', NULL, $10)
       ON CONFLICT (campaign_id, position_id, applicant_id) DO NOTHING RETURNING id`,
      [
        campaign.id,
        body.positionId,
        request.user.id,
        body.studentId,
        body.studentEmail,
        body.phone,
        body.statement,
        JSON.stringify(availability),
        new Date().toISOString(),
        storedFilename
      ]
    );
    if (!inserted.rows[0]) {
      const existing = await query('SELECT id FROM applications WHERE campaign_id = $1 AND position_id = $2 AND applicant_id = $3', [
        campaign.id,
        body.positionId,
        request.user.id
      ]);
      throw apiError(409, 'CONFLICT', 'You already have an application for this position.', undefined, existing.rows[0]?.id);
    }
    storedFilename = undefined;
    response.status(201).json(applicationView(await rowForId(inserted.rows[0].id)));
  } catch (error) {
    const handledError = error.code === '23505' ? apiError(409, 'CONFLICT', 'You already have an application for this position.') : error;
    if (storedFilename) {
      await rm(join(uploadDirectory, storedFilename), { force: true }).catch(() => {});
      storedFilename = undefined;
    }
    next(handledError);
  } finally {
    if (storedFilename) await rm(join(uploadDirectory, storedFilename), { force: true }).catch(() => {});
  }
});

router.get('/api/applications/:id/cv', authenticate, async (request, response, next) => {
  try {
    const application = await rowForId(request.params.id);
    if (!application) throw apiError(404, 'NOT_FOUND', 'Application CV was not found.');
    const interview = request.user.role === 'interviewer' ? await confirmedInterview(application.id) : undefined;
    if (!mayViewApplication(request.user, application, interview)) throw apiError(403, 'FORBIDDEN', 'You are not allowed to do that.');
    if (!application.cv_filename) throw apiError(404, 'NOT_FOUND', 'Application CV was not found.');
    const filename = application.cv_filename;
    if (filename !== basename(filename)) throw apiError(404, 'NOT_FOUND', 'Application CV was not found.');
    let file;
    try {
      file = await readFile(join(uploadDirectory, filename));
    } catch {
      throw apiError(404, 'NOT_FOUND', 'Application CV was not found.');
    }
    response.type('application/pdf').set('Content-Disposition', `attachment; filename="cv-${application.id}.pdf"`).send(file);
  } catch (error) {
    next(error);
  }
});

router.get('/api/applications/:id', authenticate, async (request, response, next) => {
  try {
    const application = await rowForId(request.params.id);
    if (!application) throw apiError(404, 'NOT_FOUND', 'Application was not found.');
    const interview = await confirmedInterview(application.id);
    if (!mayViewApplication(request.user, application, interview)) {
      throw apiError(403, 'FORBIDDEN', 'You are not allowed to do that.');
    }
    response.json(applicationDetailView(application, request.user.role, interview));
  } catch (error) {
    next(error);
  }
});

router.put('/api/applications/:id/result', authenticate, requireRole('executive'), async (request, response, next) => {
  try {
    const application = await rowForId(request.params.id);
    if (!application) throw apiError(404, 'NOT_FOUND', 'Application was not found.');
    const fields = {};
    if (request.body?.result !== 'pass' && request.body?.result !== 'fail') fields.result = 'Must be pass or fail.';
    if (Object.keys(fields).length) throw apiError(400, 'VALIDATION', 'The result has invalid fields.', fields);
    if (application.status !== 'shortlisted') throw apiError(409, 'CONFLICT', 'Only shortlisted applications can receive a result.');
    if (!(await isScheduleConfirmed(application.campaign_id))) throw apiError(409, 'CONFLICT', 'The schedule is not confirmed.');
    if (application.result_published) throw apiError(409, 'CONFLICT', 'Results have already been published.');
    await query('UPDATE applications SET result = $1 WHERE id = $2', [request.body.result, application.id]);
    response.json(applicationDetailView(await rowForId(application.id), 'executive', await confirmedInterview(application.id)));
  } catch (error) {
    next(error);
  }
});

router.post('/api/campaigns/:id/results/publish', authenticate, requireRole('executive'), async (request, response, next) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const campaign = await client.query('SELECT id FROM campaigns WHERE id = $1 FOR UPDATE', [request.params.id]);
    if (!campaign.rows[0]) throw apiError(404, 'NOT_FOUND', `Campaign ${request.params.id} was not found.`);
    const applications = await client.query(
      `SELECT a.id, a.applicant_id, a.result, a.result_published, p.title AS position_title
       FROM applications a JOIN positions p ON p.campaign_id = a.campaign_id AND p.id = a.position_id
       WHERE a.campaign_id = $1 AND a.status = 'shortlisted' ORDER BY a.id FOR UPDATE`,
      [request.params.id]
    );
    if (applications.rows.some((application) => application.result_published)) {
      throw apiError(409, 'CONFLICT', 'Results have already been published.');
    }
    const missing = applications.rows.filter((application) => application.result === null).map((application) => application.id);
    if (missing.length) throw apiError(409, 'CONFLICT', `Results are missing for shortlisted applications ${missing.join(', ')}.`);
    const createdAt = new Date().toISOString();
    for (const application of applications.rows) {
      const resultName = application.result === 'pass' ? 'Pass' : 'Fail';
      await client.query('UPDATE applications SET result_published = TRUE WHERE id = $1', [application.id]);
      await client.query('INSERT INTO notifications (applicant_id, application_id, message, created_at) VALUES ($1, $2, $3, $4)', [
        application.applicant_id,
        application.id,
        `Your result for ${application.position_title} is ${resultName}.`,
        createdAt
      ]);
    }
    await client.query('COMMIT');
    response.json({ campaignId: request.params.id, published: applications.rows.length });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    next(error);
  } finally {
    client.release();
  }
});

router.post('/api/applications/:id/note', authenticate, requireRole('executive'), async (request, response, next) => {
  try {
    const body = request.body ?? {};
    const fields = {};
    if (!Object.hasOwn(body, 'note') || (body.note !== null && typeof body.note !== 'string')) {
      fields.note = 'Note must be a string or null.';
    }
    if (Object.keys(fields).length) throw apiError(400, 'VALIDATION', 'Please fix the invalid fields.', fields);
    const updated = await query('UPDATE applications SET note = $1 WHERE id = $2 RETURNING id', [body.note, request.params.id]);
    if (!updated.rows[0]) throw apiError(404, 'NOT_FOUND', 'Application was not found.');
    response.json(applicationView(await rowForId(request.params.id), 'executive'));
  } catch (error) {
    next(error);
  }
});

router.post('/api/applications/:id/decision', authenticate, requireRole('executive'), async (request, response, next) => {
  try {
    const application = await rowForId(request.params.id);
    if (!application) throw apiError(404, 'NOT_FOUND', 'Application was not found.');
    const body = request.body ?? {};
    const fields = {};
    if (body.status !== 'shortlisted' && body.status !== 'rejected') {
      fields.status = 'Status must be shortlisted or rejected.';
    }
    if (Object.keys(fields).length) throw apiError(400, 'VALIDATION', 'Please fix the invalid fields.', fields);
    if (await isScheduleConfirmed(application.campaign_id)) {
      throw apiError(409, 'CONFLICT', 'The schedule has been confirmed; decisions are locked.');
    }
    const updated = await query('UPDATE applications SET status = $1 WHERE id = $2 RETURNING id', [body.status, request.params.id]);
    if (!updated.rows[0]) throw apiError(404, 'NOT_FOUND', 'Application was not found.');
    response.json(applicationView(await rowForId(request.params.id), 'executive'));
  } catch (error) {
    next(error);
  }
});
