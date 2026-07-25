import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// The server package is usually run from /server, while the shared .env lives
// at the project root. Load both locations without overriding real environment
// variables supplied by Docker or a hosting provider.
dotenv.config({ path: resolve(__dirname, '../../../.env') });
dotenv.config({ path: resolve(__dirname, '../../.env') });

function splitOrigins(value) {
  return String(value ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

const frontendUrl =
  process.env.FRONTEND_URL ||
  process.env.CLIENT_URL ||
  process.env.APP_URL ||
  'http://localhost:5173';

const clientUrl =
  process.env.CLIENT_URL ||
  process.env.APP_URL ||
  process.env.FRONTEND_URL ||
  frontendUrl;

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: process.env.SERVER_PORT || process.env.PORT || 5000,
  MONGO_URI: process.env.MONGO_URI,
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
  GOOGLE_CALLBACK_URL: process.env.GOOGLE_CALLBACK_URL,
  TMDB_API_KEY: process.env.TMDB_API_KEY,
  TMDB_BASE_URL: process.env.TMDB_BASE_URL || 'https://api.themoviedb.org/3',
  GOOGLE_BOOKS_API_KEY: process.env.GOOGLE_BOOKS_API_KEY,
  CLIENT_URL: clientUrl,
  CLIENT_ORIGINS: splitOrigins(clientUrl),
  FRONTEND_URL: frontendUrl,
  RESEND_API_KEY: process.env.RESEND_API_KEY,
  // Strict-string match: any value other than the literal 'true' (including
  // 'false', '1', or unset) resolves to false. Avoids the gotcha where a
  // bare !!process.env.X turns the string 'false' into truthy.
  REQUIRE_EMAIL_VERIFICATION: process.env.REQUIRE_EMAIL_VERIFICATION === 'true',
};
