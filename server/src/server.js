import { createApp } from './app.js';
import { DATABASE_URL, JWT_SECRET, PORT } from './config.js';

const missing = !DATABASE_URL ? 'DATABASE_URL' : !JWT_SECRET ? 'JWT_SECRET' : undefined;

if (missing) {
  process.stderr.write(`${missing} is required.\n`);
  process.exitCode = 1;
} else {
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`ClubFlow server listening on port ${PORT}`);
  });
}
