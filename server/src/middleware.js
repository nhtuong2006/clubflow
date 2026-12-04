import jwt from 'jsonwebtoken';
import { JWT_SECRET } from './config.js';

function apiError(status, code, message, fields) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  error.fields = fields;
  return error;
}

export function authenticate(request, _response, next) {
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
