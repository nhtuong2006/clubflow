import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pool } from '../db.js';

const seedDirectory = dirname(fileURLToPath(import.meta.url));
const sourceDirectory = dirname(seedDirectory);
const schemaDirectory = join(sourceDirectory, '..', 'schema');

async function sortedFiles(directory, matches) {
  return (await readdir(directory)).filter(matches).sort();
}

const client = await pool.connect();
try {
  await client.query('BEGIN');
  for (const filename of await sortedFiles(schemaDirectory, (name) => name.endsWith('.sql'))) {
    await client.query(await readFile(join(schemaDirectory, filename), 'utf8'));
  }
  for (const filename of await sortedFiles(seedDirectory, (name) => name.endsWith('.js') && name !== 'run.js')) {
    const module = await import(pathToFileURL(join(seedDirectory, filename)).href);
    await module.default(client);
  }
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  client.release();
  await pool.end();
}
