import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { authApi } from '../api/auth.js';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Input from '../components/ui/Input.jsx';
import Spinner from '../components/ui/Spinner.jsx';

const COOLDOWN_S = 60;

export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token');

  // 'loading' | 'success' | 'failure'
  const [status, setStatus] = useState('loading');

  const [resendEmail, setResendEmail] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [confirmation, setConfirmation] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('failure');
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        await authApi.verifyEmail(token);
        if (!cancelled) setStatus('success');
      } catch {
        if (!cancelled) setStatus('failure');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  async function handleResend(e) {
    e.preventDefault();
    if (!resendEmail) return;
    setResending(true);
    setConfirmation('');
    try {
      await authApi.resendVerification(resendEmail);
    } catch {
      // Server returns 200 generic for every real outcome; only network
      // errors land here. Confirmation stays generic regardless.
    }
    setConfirmation('Sent.');
    setCooldown(COOLDOWN_S);
    setResending(false);
  }

  return (
    <div className="max-w-[440px] mx-auto px-5 py-16">
      {status === 'loading' && (
        <Card padding="lg">
          <div className="flex flex-col items-center gap-4">
            <Spinner size="sm" label="Verifying" />
            <p className="text-body text-prose-secondary font-body">Verifying…</p>
          </div>
        </Card>
      )}

      {status === 'success' && (
        <>
          <header className="mb-8 text-center">
            <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-4">
              Verified
            </p>
            <h1 className="font-display font-normal text-[32px] text-prose-primary tracking-[-0.01em] leading-[1.1]">
              Email verified.
            </h1>
            <p className="text-body text-prose-secondary font-body mt-3">
              You can now sign in.
            </p>
          </header>
          <Card padding="lg">
            <Button
              type="button"
              variant="primary"
              size="md"
              className="w-full"
              onClick={() => navigate('/login')}
            >
              Continue to login
            </Button>
          </Card>
        </>
      )}

      {status === 'failure' && (
        <>
          <header className="mb-8 text-center">
            <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-4">
              Verification
            </p>
            <h1 className="font-display font-normal text-[28px] text-prose-primary tracking-[-0.01em] leading-[1.15]">
              This link has expired or has already been used.
            </h1>
            <p className="text-body text-prose-secondary font-body mt-3">
              Send a new link to your email and try again.
            </p>
          </header>
          <Card padding="lg">
            <form onSubmit={handleResend} className="space-y-4">
              <Input
                label="Email"
                type="email"
                name="email"
                value={resendEmail}
                onChange={(e) => setResendEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
              <Button
                type="submit"
                variant="primary"
                size="md"
                className="w-full"
                disabled={cooldown > 0 || resending || !resendEmail}
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Send a new link'}
              </Button>
              {confirmation && (
                <p className="text-[13px] text-prose-tertiary font-body text-center">
                  {confirmation}
                </p>
              )}
            </form>
          </Card>
        </>
      )}
    </div>
  );
}
