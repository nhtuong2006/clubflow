let tokenGetter = () => null;
let sessionExpiredHandler = () => {};

export class ApiError extends Error {
  constructor(status, code, message, fields = {}, details = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
    Object.assign(this, details);
  }
}

export function setTokenGetter(getter) {
  tokenGetter = getter;
}

export function setSessionExpiredHandler(handler) {
  sessionExpiredHandler = handler;
}

export async function request(path, { method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' };
  const token = tokenGetter();
  if (token) headers.Authorization = `Bearer ${token}`;

  let requestBody;
  if (body instanceof FormData) {
    requestBody = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    requestBody = JSON.stringify(body);
  }

  const response = await fetch(path, { method, headers, body: requestBody, signal });
  if (response.status === 204) return undefined;
  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new ApiError(response.status, 'INTERNAL', 'The server returned invalid JSON.');
    }
  }
  if (!response.ok) {
    const error = data?.error;
    if (response.status === 401 && token) sessionExpiredHandler();
    throw new ApiError(response.status, error?.code || 'INTERNAL', error?.message || 'The request failed.', error?.fields || {}, error || {});
  }
  return data;
}
