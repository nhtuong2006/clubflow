import http from 'node:http';
import { URL } from 'node:url';
import { resetState, state } from './state.mjs';
import { registerAuthRoutes } from './routes/auth.mjs';
import { registerCampaignRoutes } from './routes/campaigns.mjs';
import { registerSetupRoutes } from './routes/setup.mjs';
import { registerApplicationRoutes } from './routes/applications.mjs';
import { registerScheduleRoutes } from './routes/schedule.mjs';
import { registerAssessmentRoutes } from './routes/assessments.mjs';

const port = Number(process.env.PORT || 3001);
const mode = ['normal', 'slow', 'error', 'empty'].includes(process.env.MOCK_MODE) ? process.env.MOCK_MODE : 'normal';
const scenario = process.env.MOCK_SCENARIO === 'schedule' ? 'schedule' : null;
resetState({ empty: mode === 'empty', scenario });

class ApiError extends Error {
  constructor(status, code, message, fields, extra) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.extra = extra;
  }
}

const routes = [];
const router = {
  add(method, pattern, options, handler) {
    const names = [];
    const source = pattern.replace(/:[A-Za-z0-9_]+/g, (part) => {
      names.push(part.slice(1));
      return '([^/]+)';
    });
    routes.push({ method, pattern, options, handler, names, re: new RegExp(`^${source}$`) });
  }
};

// Adding another contract module is one import above and one registration here.
registerAuthRoutes(router);
registerCampaignRoutes(router);
registerSetupRoutes(router);
registerApplicationRoutes(router);
registerScheduleRoutes(router);
registerAssessmentRoutes(router);

const json = (response, status, body) => {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body));
};

const errorBody = (code, message, fields, extra) => ({ error: { code, message, ...(fields ? { fields } : {}), ...(extra || {}) } });
const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

function readJson(request) {
  return new Promise((resolve, reject) => {
    let text = '';
    request.setEncoding('utf8');
    request.on('data', (chunk) => { text += chunk; });
    request.on('end', () => {
      try {
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new ApiError(400, 'INVALID_JSON', 'The request body is not valid JSON.'));
      }
    });
    request.on('error', () => reject(new ApiError(400, 'INVALID_JSON', 'The request body is not valid JSON.')));
  });
}

function authenticatedUser(request) {
  const match = /^Bearer (token-[^\s]+)$/.exec(request.headers.authorization || '');
  if (!match) throw new ApiError(401, 'UNAUTHENTICATED', 'Authentication is required.');
  const id = match[1].slice('token-'.length);
  const user = state.auth.users.find((candidate) => candidate.id === id);
  if (!user) throw new ApiError(401, 'UNAUTHENTICATED', 'Authentication is required.');
  return user;
}

function publicUser(user) {
  return { id: user.id, name: user.name, role: user.role };
}

function requestContext(request, route, params) {
  return {
    request,
    state,
    params,
    readJson: () => readJson(request),
    publicUser,
    requireUser: () => authenticatedUser(request),
    requireRole: (user, role) => {
      if (user.role !== role) throw new ApiError(403, 'FORBIDDEN', `You may not ${role === 'executive' ? 'create campaigns' : 'call this endpoint'}.`);
    },
    fail: (status, code, message, fields, extra) => { throw new ApiError(status, code, message, fields, extra); },
    validation: (fields, message) => { throw new ApiError(400, 'VALIDATION', message, fields); }
  };
}

const server = http.createServer(async (request, response) => {
  const started = Date.now();
  const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
  let status = 500;
  try {
    const route = routes.find((candidate) => candidate.method === request.method && candidate.re.test(url.pathname));
    if (!route) {
      if (url.pathname.startsWith('/api/')) throw new ApiError(404, 'NOT_FOUND', 'The API path was not found.');
      throw new ApiError(404, 'NOT_FOUND', 'The path was not found.');
    }
    if (route.options.data && mode === 'error') throw new ApiError(500, 'INTERNAL', 'The mock is in error mode.');
    const match = route.re.exec(url.pathname);
    const params = Object.fromEntries(route.names.map((name, index) => [name, decodeURIComponent(match[index + 1])]));
    const result = await route.handler(requestContext(request, route, params));
    if (route.options.data && mode === 'slow') await delay(2000);
    status = result.status;
    if (result.csv) {
      response.writeHead(status, { 'Content-Type': 'text/csv; charset=utf-8' });
      response.end(result.body);
    } else if (result.pdf) {
      response.writeHead(status, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="cv-${result.id}.pdf"`
      });
      response.end(result.body);
    } else {
      json(response, status, result.body);
    }
  } catch (error) {
    const apiError = error instanceof ApiError ? error : new ApiError(500, 'INTERNAL', 'An unexpected server error occurred.');
    if (!response.headersSent && mode === 'slow') {
      const route = routes.find((candidate) => candidate.method === request.method && candidate.re.test(url.pathname));
      if (route?.options.data) await delay(2000);
    }
    status = apiError.status;
    json(response, status, errorBody(apiError.code, apiError.message, apiError.fields, apiError.extra));
  } finally {
    console.log(`${request.method} ${url.pathname} ${status} ${Date.now() - started}ms`);
  }
});

server.listen(port, () => console.log(`ClubFlow mock listening on port ${port} (mode: ${mode}${scenario ? `, scenario: ${scenario}` : ''})`));
