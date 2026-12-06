const rawBcryptRounds = process.env.BCRYPT_ROUNDS;
let BCRYPT_ROUNDS = 12;
if (rawBcryptRounds !== undefined) {
  const parsedRounds = Number(rawBcryptRounds);
  if (!/^\d+$/.test(rawBcryptRounds) || !Number.isInteger(parsedRounds) || parsedRounds < 4 || parsedRounds > 14) {
    throw new Error(`BCRYPT_ROUNDS must be an integer from 4 to 14, got ${JSON.stringify(rawBcryptRounds)}.`);
  }
  BCRYPT_ROUNDS = parsedRounds;
}

export const PORT = Number(process.env.PORT ?? 3001);
export const DATABASE_URL = process.env.DATABASE_URL;
export const JWT_SECRET = process.env.JWT_SECRET;
export const UPLOAD_DIR = process.env.UPLOAD_DIR;
export const APP_TODAY = process.env.APP_TODAY;
export const CORS_ORIGIN = process.env.CORS_ORIGIN;
export { BCRYPT_ROUNDS };
