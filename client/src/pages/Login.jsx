import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { authApi } from '../api/auth.js';
import Card from '../components/ui/Card.jsx';
import Input from '../components/ui/Input.jsx';
import Button from '../components/ui/Button.jsx';

const RESEND_COOLDOWN_S = 60;

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Only accept relative paths to avoid an open-redirect via the query param.
  const rawReturnTo = searchParams.get('returnTo');
  const returnTo =
    rawReturnTo && rawReturnTo.startsWith('/') && !rawReturnTo.startsWith('//')
      ? rawReturnTo
      : '/';

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Inline panel state — populated when the server responds 403 with
  // EMAIL_NOT_VERIFIED. Kept independent of the form so the user can still
  // try a different account without losing the resend affordance.
  const [unverifiedEmail, setUnverifiedEmail] = useState(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [resendConfirmation, setResendConfirmation] = useState('');

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setInterval(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [resendCooldown]);

  function validate() {
    const e = {};
    if (!form.email) e.email = 'Email is required';
    if (!form.password) e.password = 'Password is required';
    return e;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const e2 = validate();
    if (Object.keys(e2).length) { setErrors(e2); return; }
    setErrors({});
    setServerError('');
    setUnverifiedEmail(null);
    setResendConfirmation('');
    setSubmitting(true);
    try {
      await login(form);
      navigate(returnTo, { replace: true });
    } catch (err) {
      if (err.response?.status === 403 && err.response.data?.code === 'EMAIL_NOT_VERIFIED') {
        setUnverifiedEmail(err.response.data.email);
        return;
      }
      setServerError(err.response?.data?.error ?? 'Couldn’t sign you in. Check your details and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendVerification() {
    if (!unverifiedEmail) return;
    setResending(true);
    setResendConfirmation('');
    try {
      await authApi.resendVerification(unverifiedEmail);
    } catch {
      // Server returns 200 generic for every real outcome; only network
      // errors land here. Message stays generic regardless.
    }
    setResendConfirmation('Sent.');
    setResendCooldown(RESEND_COOLDOWN_S);
    setResending(false);
  }

  function handleChange(e) {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  }

  return (
    <div className="max-w-[440px] mx-auto px-5 py-16">
      <header className="mb-8 text-center">
        <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-4">
          Welcome back
        </p>
        <h1 className="font-display font-normal text-[32px] text-prose-primary tracking-[-0.01em] leading-[1.1]">
          Sign in
        </h1>
        <p className="text-body text-prose-secondary font-body mt-3">
          Pick up where you left off.
        </p>
      </header>

      <Card padding="lg">
        <form onSubmit={handleSubmit} className="space-y-5">
          {serverError && (
            <p className="text-[14px] text-state-danger font-body">{serverError}</p>
          )}

          <Input
            label="Email"
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            placeholder="you@example.com"
            error={errors.email}
            autoComplete="email"
          />

          <Input
            label="Password"
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            placeholder="••••••"
            error={errors.password}
            autoComplete="current-password"
          />

          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={submitting}
            className="w-full"
          >
            {submitting ? 'Signing in…' : 'Sign in'}
          </Button>

          <div className="flex items-center gap-3 text-[11px] text-prose-tertiary uppercase tracking-[0.1em] font-body">
            <span className="flex-1 h-px bg-border-subtle" />
            <span>or</span>
            <span className="flex-1 h-px bg-border-subtle" />
          </div>

          <Button
            as="a"
            href={authApi.googleLoginUrl()}
            variant="secondary"
            size="md"
            className="w-full gap-2"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            Sign in with Google
          </Button>
        </form>
      </Card>

      {unverifiedEmail && (
        <Card variant="elevated" padding="md" className="mt-4">
          <p className="text-[14px] text-prose-secondary font-body leading-[1.5] mb-3">
            This email isn’t verified yet. Check your inbox or send a new link.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleResendVerification}
              disabled={resendCooldown > 0 || resending}
            >
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend verification email'}
            </Button>
            {resendConfirmation && (
              <span className="text-[13px] text-prose-tertiary font-body">
                {resendConfirmation}
              </span>
            )}
          </div>
        </Card>
      )}

      <p className="text-center text-[14px] text-prose-tertiary font-body mt-6">
        Don't have an account?{' '}
        <Link
          to="/register"
          className="text-lavender hover:text-lavender-hover hover:underline transition-colors duration-200"
        >
          Create one
        </Link>
      </p>
    </div>
  );
}
