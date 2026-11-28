import { ApiError } from './api';

// Retrieve the current token from sessionStorage (the same key AuthContext uses).
const TOKEN_KEY = 'clubflow-token';

/**
 * downloadFile(path, filename)
 *
 * GETs a relative /api path with the current Bearer token, reads the response
 * as a Blob, and starts a browser download from a temporary object URL.
 *
 * On a non-2xx response it reads the JSON error shape and throws an ApiError
 * exactly like api.js does.
 *
 * @param {string} path      - Relative path, e.g. '/api/applications/export'
 * @param {string} filename  - Suggested download filename shown to the user.
 */
export async function downloadFile(path, filename) {
  const token = sessionStorage.getItem(TOKEN_KEY);
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(path, { headers });

  if (!response.ok) {
    // Try to read the JSON error shape just like api.js does.
    const text = await response.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        throw new ApiError(response.status, 'INTERNAL', 'The server returned invalid JSON.');
      }
    }
    const error = data?.error;
    throw new ApiError(
      response.status,
      error?.code || 'INTERNAL',
      error?.message || 'The download failed.',
      error?.fields || {},
      error || {},
    );
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } finally {
    // Always revoke the object URL to free memory.
    URL.revokeObjectURL(url);
  }
}
