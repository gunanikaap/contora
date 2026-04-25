import crypto from 'crypto';

// 22-character base64url string. Unguessable, URL-safe, no '+' or '/' that
// would need URL-encoding when pasted into a chat.
export function generateShareToken() {
  return crypto.randomBytes(16).toString('base64url');
}
