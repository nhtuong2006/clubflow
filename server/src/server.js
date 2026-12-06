import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createApp } from './app.js';
import { DATABASE_URL, JWT_SECRET, PORT, UPLOAD_DIR } from './config.js';

const missing = !DATABASE_URL ? 'DATABASE_URL' : !JWT_SECRET ? 'JWT_SECRET' : undefined;

if (missing) {
  process.stderr.write(`${missing} is required.\n`);
  process.exitCode = 1;
} else {
  if (UPLOAD_DIR) await mkdir(resolve(UPLOAD_DIR), { recursive: true });
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`ClubFlow server listening on port ${PORT}`);
  });
}
