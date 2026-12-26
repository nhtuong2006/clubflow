import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { BCRYPT_ROUNDS, CORS_ORIGIN, JWT_SECRET } from './config.js';
import { isAcceptingApplications } from './campaign-state.js';
import { pool, query } from './db.js';
import { authenticate, requireRole } from './middleware.js';
import { router as setupRouter } from './routes/setup.js';
import { router as scheduleRouter } from './routes/schedule.js';
import { router as applicationsRouter } from './routes/applications.js';
import { router as assessmentsRouter } from './routes/assessments.js';

const dummyPasswordHash = await bcrypt.hash('clubflow-dummy-password', BCRYPT_ROUNDS);

function apiError(status, code, message, fields) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  error.fields = fields;
  return error;
}

function cors(request, response, next) {
  if (request.get('origin') !== CORS_ORIGIN || !CORS_ORIGIN) {
    next();
    return;
  }

  response.set('Access-Control-Allow-Origin', CORS_ORIGIN);
  response.set('Vary', 'Origin');
  if (request.method === 'OPTIONS') {
    response.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE');
    response.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    response.sendStatus(204);
    return;
  }
  next();
}

async function campaignById(id, database = query) {
  const campaignResult = await database('SELECT id, name, club, description, instructions, opens_at, closes_at, status FROM campaigns WHERE id = $1', [id]);
  const campaign = campaignResult.rows[0];
  if (!campaign) return undefined;
  const positionResult = await database(
    `SELECT p.id, d.name AS department, p.title, p.quota, p.description, p.requirements
     FROM positions p LEFT JOIN departments d ON d.id = p.department_id
     WHERE p.campaign_id = $1
     ORDER BY CASE p.id
       WHEN 'p-content' THEN 1
       WHEN 'p-events' THEN 2
       WHEN 'p-design' THEN 3
       WHEN 'p-communications' THEN 4
       ELSE 5
     END, p.id`,
    [id]
  );
  return {
    id: campaign.id,
    name: campaign.name,
    club: campaign.club,
    description: campaign.description,
    instructions: campaign.instructions,
    opensAt: campaign.opens_at,
    closesAt: campaign.closes_at,
    status: campaign.status,
    acceptingApplications: isAcceptingApplications({
      status: campaign.status,
      opensAt: campaign.opens_at,
      closesAt: campaign.closes_at
    }),
    positions: positionResult.rows
  };
}

function createFields(body) {
  const fields = {};
  if (typeof body?.name !== 'string' || body.name.length < 1 || body.name.length > 120) fields.name = 'Name must be 1–120 characters.';
  return fields;
}

function publishFields(campaign) {
  const fields = {};
  for (const field of ['name', 'club', 'description', 'instructions', 'opensAt', 'closesAt']) {
    if (typeof campaign[field] !== 'string' || campaign[field].length === 0) fields[field] = 'This field is required.';
  }
  if (!Array.isArray(campaign.positions) || campaign.positions.length === 0) {
    fields.positions = 'At least one position is required.';
  } else {
    campaign.positions.forEach((position, index) => {
      for (const field of ['id', 'department', 'title', 'description', 'requirements']) {
        if (typeof position[field] !== 'string' || position[field].length === 0) fields[`positions[${index}].${field}`] = 'This field is required.';
      }
      if (!Number.isInteger(position.quota) || position.quota <= 0) fields[`positions[${index}].quota`] = 'Quota must be a positive whole number.';
    });
  }
  if (!fields.opensAt && !fields.closesAt && !(Date.parse(campaign.opensAt) < Date.parse(campaign.closesAt))) {
    fields.closesAt = 'Closing date must be after opening date.';
  }
  return fields;
}

async function replaceCampaign(id, body) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const locked = await client.query('SELECT id FROM campaigns WHERE id = $1 FOR UPDATE', [id]);
    if (!locked.rows[0]) throw apiError(404, 'NOT_FOUND', `Campaign ${id} was not found.`);

    const inTransaction = client.query.bind(client);
    const existing = await campaignById(id, inTransaction);
    if (existing.status === 'draft') {
      const fields = createFields(body);
      if (Object.keys(fields).length) throw apiError(400, 'VALIDATION', 'Please fix the invalid fields.', fields);
      await replaceDraftCampaign(client, id, body);
    } else if (existing.status === 'published') {
      const fields = publishedCampaignFields(existing, body);
      if (Object.keys(fields).length) throw apiError(400, 'VALIDATION', 'Please fix the invalid fields.', fields);

      const confirmed = await client.query("SELECT 1 FROM schedules WHERE campaign_id = $1 AND state = 'confirmed'", [id]);
      if (confirmed.rows[0]) throw apiError(409, 'CONFLICT', `Campaign ${id} cannot be changed.`);

      const requestedIds = new Set(body.positions.map((position) => position.id));
      const removed = existing.positions.filter((position) => !requestedIds.has(position.id));
      if (removed.length > 0) {
        const applications = await client.query('SELECT position_id FROM applications WHERE campaign_id = $1 AND position_id = ANY($2::text[])', [
          id,
          removed.map((position) => position.id)
        ]);
        if (applications.rows[0]) {
          throw apiError(409, 'CONFLICT', `Position ${applications.rows[0].position_id} cannot be removed because it has applications.`);
        }
        throw apiError(400, 'VALIDATION', 'Please fix the invalid fields.', {
          positions: 'Existing positions cannot be removed from a published campaign.'
        });
      }

      await replacePublishedCampaign(client, id, existing, body);
    } else {
      throw apiError(409, 'CONFLICT', `Campaign ${id} cannot be changed.`);
    }

    await client.query('COMMIT');
    return campaignById(id);
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

function publishedCampaignFields(existing, body) {
  const fields = publishFields(body);
  if (Object.keys(fields).length) return fields;

  for (const field of ['name', 'club', 'description', 'instructions']) {
    if (body[field] !== existing[field]) fields[field] = 'This field cannot be changed after publication.';
  }
  if (Date.parse(body.opensAt) !== Date.parse(existing.opensAt)) {
    fields.opensAt = 'This field cannot be changed after publication.';
  }

  const existingById = new Map(existing.positions.map((position) => [position.id, position]));
  body.positions.forEach((position, index) => {
    const stored = existingById.get(position.id);
    if (!stored) return;
    for (const field of ['department', 'title', 'description', 'requirements']) {
      if (position[field] !== stored[field]) {
        fields[`positions[${index}].${field}`] = 'This field cannot be changed after publication.';
      }
    }
    if (position.quota < stored.quota) {
      fields[`positions[${index}].quota`] = 'Quota cannot be decreased after publication.';
    }
  });
  return fields;
}

async function replaceDraftCampaign(client, id, body) {
  await client.query('UPDATE campaigns SET name = $1, club = $2, description = $3, instructions = $4, opens_at = $5, closes_at = $6 WHERE id = $7', [
    body.name,
    body.club ?? null,
    body.description ?? null,
    body.instructions ?? null,
    body.opensAt ?? null,
    body.closesAt ?? null,
    id
  ]);
  await client.query('DELETE FROM positions WHERE campaign_id = $1', [id]);
  await client.query('DELETE FROM departments WHERE campaign_id = $1', [id]);
  for (const position of body.positions ?? []) {
    // A draft position may have no department yet; publishFields requires it.
    const departmentId = position.department ? `${id}:${position.department}` : null;
    if (departmentId) {
      await client.query('INSERT INTO departments (id, campaign_id, name) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING', [departmentId, id, position.department]);
    }
    await client.query('INSERT INTO positions (id, campaign_id, department_id, title, quota, description, requirements) VALUES ($1, $2, $3, $4, $5, $6, $7)', [
      position.id,
      id,
      departmentId,
      position.title ?? null,
      position.quota ?? null,
      position.description ?? null,
      position.requirements ?? null
    ]);
  }
}

async function replacePublishedCampaign(client, id, existing, body) {
  await client.query('UPDATE campaigns SET closes_at = $1 WHERE id = $2', [body.closesAt, id]);
  const existingById = new Map(existing.positions.map((position) => [position.id, position]));
  for (const position of body.positions) {
    const stored = existingById.get(position.id);
    if (stored) {
      if (position.quota !== stored.quota) {
        await client.query('UPDATE positions SET quota = $1 WHERE campaign_id = $2 AND id = $3', [position.quota, id, position.id]);
      }
      continue;
    }
    const departmentId = `${id}:${position.department}`;
    await client.query('INSERT INTO departments (id, campaign_id, name) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING', [departmentId, id, position.department]);
    await client.query('INSERT INTO positions (id, campaign_id, department_id, title, quota, description, requirements) VALUES ($1, $2, $3, $4, $5, $6, $7)', [
      position.id,
      id,
      departmentId,
      position.title,
      position.quota,
      position.description,
      position.requirements
    ]);
  }
}

export function createApp() {
  const app = express();
  app.use(cors);
  app.use(express.json());

  app.get('/api/health', (_request, response) => {
    response.status(200).json({ status: 'ok' });
  });

  app.post('/api/auth/login', async (request, response, next) => {
    const { email, password } = request.body ?? {};
    const fields = {};
    if (typeof email !== 'string' || email.length === 0) {
      fields.email = 'E-mail is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      fields.email = 'E-mail must be a valid e-mail address.';
    }
    if (typeof password !== 'string' || password.length === 0) {
      fields.password = 'Password is required.';
    }
    if (Object.keys(fields).length > 0) {
      next(apiError(400, 'VALIDATION', 'Please fix the invalid fields.', fields));
      return;
    }

    try {
      const result = await query('SELECT id, name, role, password_hash FROM users WHERE email = $1', [email]);
      const user = result.rows[0];
      const passwordMatches = await bcrypt.compare(password, user?.password_hash ?? dummyPasswordHash);
      if (!user || !passwordMatches) {
        next(apiError(401, 'UNAUTHENTICATED', 'Invalid e-mail or password.'));
        return;
      }
      const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { algorithm: 'HS256', expiresIn: '8h' });
      response.status(200).json({
        token,
        user: { id: user.id, name: user.name, role: user.role }
      });
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/auth/me', authenticate, async (request, response, next) => {
    try {
      const result = await query('SELECT id, name FROM users WHERE id = $1', [request.user.id]);
      const user = result.rows[0];
      if (!user) {
        next(apiError(401, 'UNAUTHENTICATED', 'Authentication is required.'));
        return;
      }
      response.status(200).json({ ...user, role: request.user.role });
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/campaigns/current', async (_request, response, next) => {
    try {
      const result = await query("SELECT id FROM campaigns WHERE status = 'published' ORDER BY id LIMIT 1");
      const campaign = result.rows[0] && (await campaignById(result.rows[0].id));
      if (!campaign) throw apiError(404, 'NOT_FOUND', 'No current campaign was found.');
      response.status(200).json(campaign);
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/campaigns', authenticate, requireRole('executive'), async (request, response, next) => {
    try {
      const fields = createFields(request.body);
      if (Object.keys(fields).length) throw apiError(400, 'VALIDATION', 'Please fix the invalid fields.', fields);
      const count = await query("SELECT COUNT(*)::integer AS count FROM campaigns WHERE id ~ '^c-[0-9]+$'");
      const id = `c-${2026 + count.rows[0].count}`;
      await query('INSERT INTO campaigns (id, name, club, description, instructions, opens_at, closes_at, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)', [
        id,
        request.body.name,
        request.body.club ?? null,
        request.body.description ?? null,
        request.body.instructions ?? null,
        request.body.opensAt ?? null,
        request.body.closesAt ?? null,
        'draft'
      ]);
      if (request.body.positions) await replaceCampaign(id, request.body);
      response.status(201).json(await campaignById(id));
    } catch (error) {
      next(error);
    }
  });

  app.put('/api/campaigns/:id', authenticate, requireRole('executive'), async (request, response, next) => {
    try {
      response.status(200).json(await replaceCampaign(request.params.id, request.body));
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/campaigns/:id/publish', authenticate, requireRole('executive'), async (request, response, next) => {
    try {
      const campaign = await campaignById(request.params.id);
      if (!campaign) throw apiError(404, 'NOT_FOUND', `Campaign ${request.params.id} was not found.`);
      if (campaign.status !== 'draft') throw apiError(409, 'CONFLICT', `Campaign ${campaign.id} is already ${campaign.status}.`);
      const fields = publishFields(campaign);
      if (Object.keys(fields).length) throw apiError(400, 'VALIDATION', 'Please fix the invalid fields.', fields);
      const active = await query("SELECT 1 FROM campaigns WHERE status = 'published' LIMIT 1");
      const status = active.rowCount ? 'queued' : 'published';
      await query('UPDATE campaigns SET status = $1 WHERE id = $2', [status, campaign.id]);
      response.status(200).json(await campaignById(campaign.id));
    } catch (error) {
      next(error);
    }
  });

  app.use(setupRouter);
  app.use(scheduleRouter);
  app.use(applicationsRouter);
  app.use(assessmentsRouter);

  app.use((_request, _response, next) => {
    next(apiError(404, 'NOT_FOUND', 'The API endpoint was not found.'));
  });

  app.use((error, _request, response, _next) => {
    if (error?.code === 'LIMIT_FILE_SIZE') {
      response.status(400).json({ error: { code: 'VALIDATION', message: 'Please fix the invalid fields.', fields: { cv: 'CV must be a PDF file no larger than 5 MB.' } } });
      return;
    }
    if (error instanceof SyntaxError && error.status === 400) {
      response.status(400).json({
        error: { code: 'INVALID_JSON', message: 'The request body is not valid JSON.' }
      });
      return;
    }
    const status = Number.isInteger(error.status) ? error.status : 500;
    const code = error.code ?? 'INTERNAL';
    const message = status === 500 ? 'An unexpected error occurred.' : error.message;
    const body = { error: { code, message } };
    if (code === 'VALIDATION' && error.fields) body.error.fields = error.fields;
    if (code === 'CONFLICT' && error.existingId) body.error.existingId = error.existingId;
    response.status(status).json(body);
  });

  return app;
}
