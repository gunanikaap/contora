import { Resend } from 'resend';
import { env } from '../config/env.js';

// Lazy-init the Resend client. Constructing at import-time would mean a
// missing RESEND_API_KEY brings down the entire server boot — instead we
// defer until the first send call, so the rest of the app stays operable
// (read flows, login, OAuth) and only the email path fails loudly.
let resendClient = null;

function getResendClient() {
  if (resendClient) return resendClient;
  if (!env.RESEND_API_KEY) {
    throw new Error('RESEND_API_KEY is not configured — cannot send email.');
  }
  resendClient = new Resend(env.RESEND_API_KEY);
  return resendClient;
}

// We accept `username` even though the current copy doesn't reference it,
// so callers don't need to change when we personalise the body later.
export async function sendVerificationEmail(toEmail, username, token) {
  const verificationUrl = `${env.FRONTEND_URL}/verify-email?token=${token}`;

  const subject = 'Verify your CineVerse email';

  const html = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Verify your CineVerse email</title>
  </head>
  <body style="margin:0;padding:0;background-color:#fafaf9;font-family:Georgia,'Times New Roman',serif;color:#1c1c1e;">
    <div style="max-width:520px;margin:0 auto;padding:48px 32px;">
      <h1 style="margin:0 0 32px 0;font-size:22px;font-weight:normal;letter-spacing:-0.01em;color:#1c1c1e;">CineVerse</h1>

      <p style="font-size:16px;line-height:1.6;color:#1c1c1e;margin:0 0 20px 0;">
        A new CineVerse account was created with this address.
      </p>

      <p style="font-size:16px;line-height:1.6;color:#1c1c1e;margin:0 0 32px 0;">
        To finish setting it up, verify your email:
      </p>

      <p style="margin:0 0 32px 0;">
        <a href="${verificationUrl}" style="display:inline-block;background-color:#1c1c1e;color:#fafaf9;padding:14px 28px;text-decoration:none;border-radius:6px;font-size:14px;font-family:Georgia,'Times New Roman',serif;letter-spacing:0.02em;">Verify email &rarr;</a>
      </p>

      <p style="font-size:14px;line-height:1.6;color:#6e6e73;margin:0;">
        This link expires in 24 hours. If you didn't sign up, you can safely ignore this message &mdash; no account will be created.
      </p>
    </div>
  </body>
</html>`;

  const text = `A new CineVerse account was created with this address.

To finish setting it up, verify your email:

${verificationUrl}

This link expires in 24 hours. If you didn't sign up, you can safely ignore
this message — no account will be created.`;

  const client = getResendClient();
  const { data, error } = await client.emails.send({
    from: 'CineVerse <onboarding@resend.dev>',
    to: toEmail,
    subject,
    html,
    text,
  });

  if (error) {
    const detail = typeof error === 'string' ? error : (error.message ?? JSON.stringify(error));
    throw new Error(`Resend send failed: ${detail}`);
  }

  return data;
}
