import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { CORS_ORIGIN, JWT_SECRET } from './config.js';
import { query } from './db.js';

const dummyPasswordHash = await bcrypt.hash('clubflow-dummy-password', 12);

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

function authenticate(request, _response, next) {
  const authorization = request.get('authorization');
  const match = authorization?.match(/^Bearer (.+)$/);
  if (!match) {
    next(apiError(401, 'UNAUTHENTICATED', 'Authentication is required.'));
    return;
  }

  try {
    const token = jwt.verify(match[1], JWT_SECRET, { algorithms: ['HS256'] });
    if (typeof token !== 'object' || typeof token.id !== 'string' || typeof token.role !== 'string') {
      throw new Error('Invalid token payload');
    }
    request.user = { id: token.id, role: token.role };
    next();
  } catch {
    next(apiError(401, 'UNAUTHENTICATED', 'Authentication is required.'));
  }
}

export function requireRole(...roles) {
  return (request, _response, next) => {
    if (!roles.includes(request.user.role)) {
      next(apiError(403, 'FORBIDDEN', 'You are not allowed to do that.'));
      return;
    }
    next();
  };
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
      const result = await query(
        'SELECT id, name, role, password_hash FROM users WHERE email = $1',
        [email],
      );
      const user = result.rows[0];
      const passwordMatches = await bcrypt.compare(password, user?.password_hash ?? dummyPasswordHash);
      if (!user || !passwordMatches) {
        next(apiError(401, 'UNAUTHENTICATED', 'Invalid e-mail or password.'));
        return;
      }
      const token = jwt.sign(
        { id: user.id, role: user.role },
        JWT_SECRET,
        { algorithm: 'HS256', expiresIn: '8h' },
      );
      response.status(200).json({
        token,
        user: { id: user.id, name: user.name, role: user.role },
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

  app.use((_request, _response, next) => {
    next(apiError(404, 'NOT_FOUND', 'The API endpoint was not found.'));
  });

  app.use((error, _request, response, _next) => {
    if (error instanceof SyntaxError && error.status === 400) {
      response.status(400).json({
        error: { code: 'INVALID_JSON', message: 'The request body is not valid JSON.' },
      });
      return;
    }
    const status = Number.isInteger(error.status) ? error.status : 500;
    const code = error.code ?? 'INTERNAL';
    const message = status === 500 ? 'An unexpected error occurred.' : error.message;
    const body = { error: { code, message } };
    if (code === 'VALIDATION' && error.fields) body.error.fields = error.fields;
    response.status(status).json(body);
  });

  return app;
}
