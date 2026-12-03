import express from 'express';

export function createApp() {
  const app = express();

  app.get('/api/health', (_request, response) => {
    response.status(200).json({ status: 'ok' });
  });

  app.use((error, _request, response, _next) => {
    const status = Number.isInteger(error.status) ? error.status : 500;
    const code = error.code ?? 'INTERNAL';
    const message = error.message ?? 'An unexpected error occurred.';
    const body = { error: { code, message } };

    if (code === 'VALIDATION' && error.fields) {
      body.error.fields = error.fields;
    }

    response.status(status).json(body);
  });

  return app;
}
