import express from 'express';
import { query } from '../db.js';
import { authenticate, requireRole } from '../middleware.js';

export const router = express.Router();

function apiError(status, code, message, fields) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  error.fields = fields;
  return error;
}

// GET /api/interviews/mine
// Interviewer-only: returns confirmed schedule entries assigned to the caller,
// each with an assessment object or null, ordered by start_time ascending.
// The note field never appears in the answer.
router.get('/api/interviews/mine', authenticate, requireRole('interviewer'), async (request, response, next) => {
  try {
    const userId = request.user.id;

    const result = await query(
      `SELECT
         se.id,
         se.application_id      AS "applicationId",
         se.applicant_name      AS "applicantName",
         se.position_title      AS "positionTitle",
         se.room,
         se.start_time          AS start,
         se.end_time            AS "end",
         a.id                   AS assess_id,
         a.application_id       AS assess_app_id,
         a.comment,
         a.score,
         a.suggestion,
         a.submitted_at         AS "submittedAt"
       FROM schedule_entries se
       JOIN schedules s ON s.campaign_id = se.campaign_id AND s.state = 'confirmed'
       LEFT JOIN assessments a ON a.entry_id = se.id
       WHERE se.status = 'confirmed'
         AND se.interviewer_id = $1
       ORDER BY se.start_time ASC`,
      [userId],
    );

    const items = result.rows.map((row) => ({
      id: row.id,
      applicationId: row.applicationId,
      applicantName: row.applicantName,
      positionTitle: row.positionTitle,
      room: row.room,
      start: row.start,
      end: row.end,
      assessment: row.assess_id
        ? {
            interviewId: row.id,
            applicationId: row.assess_app_id,
            comment: row.comment,
            score: row.score,
            suggestion: row.suggestion,
            submittedAt: row.submittedAt,
          }
        : null,
    }));

    response.status(200).json({ items });
  } catch (error) {
    next(error);
  }
});

// POST /api/interviews/:id/assessment
// Only the Interviewer assigned to the confirmed entry may submit, once.
router.post('/api/interviews/:id/assessment', authenticate, requireRole('interviewer'), async (request, response, next) => {
  try {
    const entryId = request.params.id;
    const userId = request.user.id;

    // Look up the entry and check schedule state in one query to avoid TOCTOU
    const entryResult = await query(
      `SELECT se.id,
              se.application_id,
              se.interviewer_id,
              s.state AS schedule_state
       FROM schedule_entries se
       JOIN schedules s ON s.campaign_id = se.campaign_id
       WHERE se.id = $1`,
      [entryId],
    );

    if (entryResult.rows.length === 0) {
      throw apiError(404, 'NOT_FOUND', `Interview ${entryId} was not found.`);
    }

    const entry = entryResult.rows[0];

    // Check ownership (assigned interviewer only)
    if (entry.interviewer_id !== userId) {
      throw apiError(403, 'FORBIDDEN', 'You are not assigned to this interview.');
    }

    // Schedule must be confirmed
    if (entry.schedule_state !== 'confirmed') {
      throw apiError(409, 'CONFLICT', 'The schedule is not confirmed yet.');
    }

    // Check for existing assessment
    const existingResult = await query(
      'SELECT id FROM assessments WHERE entry_id = $1',
      [entryId],
    );
    if (existingResult.rows.length > 0) {
      throw apiError(409, 'CONFLICT', 'This interview already has an assessment.');
    }

    // Validate body fields
    const { comment, score, suggestion } = request.body ?? {};
    const fields = {};

    if (typeof comment !== 'string' || comment.length < 1 || comment.length > 2000) {
      fields.comment = 'Comment is required.';
    }
    if (score !== undefined && score !== null) {
      if (!Number.isInteger(score) || score < 1 || score > 5) {
        fields.score = 'Score must be an integer from 1 to 5.';
      }
    }
    if (suggestion !== undefined && suggestion !== null) {
      if (suggestion !== 'pass' && suggestion !== 'fail') {
        fields.suggestion = 'Suggestion must be pass or fail.';
      }
    }

    if (Object.keys(fields).length > 0) {
      throw apiError(400, 'VALIDATION', 'The assessment has invalid fields.', fields);
    }

    // Insert assessment
    const assessmentId = `asmnt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const submittedAt = new Date().toISOString();

    await query(
      `INSERT INTO assessments (id, entry_id, application_id, comment, score, suggestion, submitted_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        assessmentId,
        entryId,
        entry.application_id,
        comment,
        score ?? null,
        suggestion ?? null,
        submittedAt,
      ],
    );

    response.status(201).json({
      interviewId: entryId,
      applicationId: entry.application_id,
      comment,
      score: score ?? null,
      suggestion: suggestion ?? null,
      submittedAt,
    });
  } catch (error) {
    next(error);
  }
});
