import express from 'express';
import { query } from '../db.js';
import { authenticate, requireRole } from '../middleware.js';

function apiError(status, code, message, fields) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  error.fields = fields;
  return error;
}

function summaryView(row) {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    positionId: row.position_id,
    positionTitle: row.position_title,
    applicantId: row.applicant_id,
    applicantName: row.applicant_name,
    submittedAt: row.submitted_at,
    status: row.status
  };
}

function validationFields(queryValues, list) {
  const fields = {};
  const { status, sortBy, sortDir, page, limit } = queryValues;
  if (status !== undefined && (typeof status !== 'string' || !['submitted', 'shortlisted', 'rejected'].includes(status)))
    fields.status = 'Must be submitted, shortlisted, or rejected.';
  if (list && sortBy !== undefined && (typeof sortBy !== 'string' || !['submittedAt', 'applicantName', 'positionTitle'].includes(sortBy)))
    fields.sortBy = 'Must be submittedAt, applicantName, or positionTitle.';
  if (list && sortDir !== undefined && (typeof sortDir !== 'string' || !['asc', 'desc'].includes(sortDir))) fields.sortDir = 'Must be asc or desc.';
  if (list && page !== undefined && (typeof page !== 'string' || !/^[1-9]\d*$/.test(page))) fields.page = 'Must be a whole number of 1 or more.';
  if (list && limit !== undefined && (typeof limit !== 'string' || !/^(?:[1-9]|[1-4]\d|50)$/.test(limit))) fields.limit = 'Must be a whole number from 1 to 50.';
  return fields;
}

function filteredApplications(queryValues) {
  const conditions = [];
  const params = [];
  const add = (value) => {
    params.push(value);
    return `$${params.length}`;
  };
  if (typeof queryValues.positionId === 'string') conditions.push(`a.position_id = ${add(queryValues.positionId)}`);
  if (typeof queryValues.status === 'string') conditions.push(`a.status = ${add(queryValues.status)}`);
  if (typeof queryValues.q === 'string') {
    const escaped = queryValues.q.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
    const placeholder = add(`%${escaped}%`);
    conditions.push(`(u.name ILIKE ${placeholder} ESCAPE '\\' OR a.student_id ILIKE ${placeholder} ESCAPE '\\' OR p.title ILIKE ${placeholder} ESCAPE '\\')`);
  }
  return { params, where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '' };
}

function csvValue(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export const applicationsListRouter = express.Router();

applicationsListRouter.get('/api/applications/export', authenticate, requireRole('executive'), async (request, response, next) => {
  try {
    const fields = validationFields(request.query, false);
    if (Object.keys(fields).length) throw apiError(400, 'VALIDATION', 'Please fix the invalid fields.', fields);
    const { where, params } = filteredApplications(request.query);
    const result = await query(
      `SELECT a.id, p.title AS position_title, u.name AS applicant_name, a.student_id, a.student_email, a.phone, a.submitted_at, a.status
      FROM applications a JOIN positions p ON p.campaign_id = a.campaign_id AND p.id = a.position_id JOIN users u ON u.id = a.applicant_id
      ${where} ORDER BY a.submitted_at ASC, a.id ASC`,
      params
    );
    const headers = ['id', 'positionTitle', 'applicantName', 'studentId', 'studentEmail', 'phone', 'submittedAt', 'status'];
    const rows = result.rows.map((row) =>
      [row.id, row.position_title, row.applicant_name, row.student_id, row.student_email, row.phone, row.submitted_at, row.status].map(csvValue).join(',')
    );
    response.type('text/csv').send(`${headers.join(',')}\n${rows.join('\n')}\n`);
  } catch (error) {
    next(error);
  }
});

applicationsListRouter.get('/api/applications', authenticate, requireRole('executive'), async (request, response, next) => {
  try {
    const fields = validationFields(request.query, true);
    if (Object.keys(fields).length) throw apiError(400, 'VALIDATION', 'Please fix the invalid fields.', fields);
    const page = Number(request.query.page ?? 1);
    const limit = Number(request.query.limit ?? 10);
    const sortColumn = { submittedAt: 'submitted_at', applicantName: 'applicant_name', positionTitle: 'position_title' }[request.query.sortBy ?? 'submittedAt'];
    const sortDirection = { asc: 'ASC', desc: 'DESC' }[request.query.sortDir ?? 'asc'];
    const { where, params } = filteredApplications(request.query);
    const filterSql = `FROM applications a JOIN positions p ON p.campaign_id = a.campaign_id AND p.id = a.position_id JOIN users u ON u.id = a.applicant_id ${where}`;
    const [items, counts] = await Promise.all([
      query(
        `SELECT a.*, p.title AS position_title, u.name AS applicant_name ${filterSql} ORDER BY ${sortColumn} ${sortDirection}, a.id ASC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, (page - 1) * limit]
      ),
      query(
        `SELECT COUNT(*)::integer AS total, COUNT(*) FILTER (WHERE a.status = 'submitted')::integer AS submitted, COUNT(*) FILTER (WHERE a.status = 'shortlisted')::integer AS shortlisted, COUNT(*) FILTER (WHERE a.status = 'rejected')::integer AS rejected ${filterSql}`,
        params
      )
    ]);
    const summary = counts.rows[0];
    response.json({
      items: items.rows.map(summaryView),
      page,
      limit,
      total: summary.total,
      summary: { submitted: summary.submitted, shortlisted: summary.shortlisted, rejected: summary.rejected }
    });
  } catch (error) {
    next(error);
  }
});
