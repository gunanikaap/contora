import { useState, useEffect } from 'react';
import { useLocation, Link, Navigate } from 'react-router-dom';
import { authApi } from '../api/auth.js';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';

const COOLDOWN_S = 60;

export default function VerifyEmailSent() {
  const location = useLocation();
  const email = location.state?.email;

  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [confirmation, setConfirmation] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  // Direct visit without route state has nothing to resend to. Send the
  // user back to login rather than rendering a page that can't function.
  if (!email) {
    return <Navigate to="/login" replace />;
  }

  async function handleResend() {
    setSending(true);
    setConfirmation('');
    try {
      await authApi.resendVerification(email);
    } catch {
      // Server returns a generic 200 for every real outcome; only network
      // errors land here. Confirmation stays generic regardless.
    }
    setConfirmation('Sent.');
    setCooldown(COOLDOWN_S);
    setSending(false);
  }

  const buttonLabel = cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend verification email';

  return (
    <div className="max-w-[440px] mx-auto px-5 py-16">
      <header className="mb-8 text-center">
        <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-4">
          Verification sent
        </p>
        <h1 className="font-display font-normal text-[32px] text-prose-primary tracking-[-0.01em] leading-[1.1]">
          Check your email
        </h1>
        <p className="text-body text-prose-secondary font-body mt-3">
          We sent a verification link to{' '}
          <span className="text-prose-primary">{email}</span>. Click it to finish creating your account.
        </p>
      </header>

      <Card padding="lg">
        <div className="space-y-4">
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={handleResend}
            disabled={cooldown > 0 || sending}
            className="w-full"
          >
            {buttonLabel}
          </Button>
          {confirmation && (
            <p className="text-[13px] text-prose-tertiary font-body text-center">
              {confirmation}
            </p>
          )}
        </div>
      </Card>

      <p className="text-center text-[14px] text-prose-tertiary font-body mt-6">
        <Link
          to="/login"
          className="text-lavender hover:text-lavender-hover hover:underline transition-colors duration-200"
        >
          Back to login
        </Link>
      </p>
    </div>
  );
}
