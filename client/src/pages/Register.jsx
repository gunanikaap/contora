import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import Card from '../components/ui/Card.jsx';
import Input from '../components/ui/Input.jsx';
import Button from '../components/ui/Button.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: '', username: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    const e = {};
    if (!form.email) e.email = 'Email is required';
    if (form.username.length < 3) e.username = 'Username must be at least 3 characters';
    if (form.password.length < 6) e.password = 'Password must be at least 6 characters';
    if (form.password !== form.confirm) e.confirm = 'Passwords do not match';
    return e;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const e2 = validate();
    if (Object.keys(e2).length) { setErrors(e2); return; }
    setErrors({});
    setServerError('');
    setSubmitting(true);
    try {
      const data = await register({ email: form.email, username: form.username, password: form.password });
      // Branch on the server's verification mode. When the
      // REQUIRE_EMAIL_VERIFICATION flag is on, the new account starts
      // unverified and we route to /verify-email-sent (the address goes
      // into route state so the next page can show it without refetching,
      // and survives a hard refresh via the page's own redirect-to-login
      // fallback when state is missing). When the flag is off, the new
      // account is already verified — skip the inbox-check page and
      // route straight to /login.
      if (data.requiresVerification) {
        navigate('/verify-email-sent', { state: { email: data.email } });
      } else {
        navigate('/login', { state: { registered: true } });
      }
    } catch (err) {
      const data = err.response?.data;
      setServerError(data?.error ?? data?.errors?.[0]?.msg ?? 'Couldn’t create the account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleChange(e) {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  }

  return (
    <div className="max-w-[440px] mx-auto px-5 py-16">
      <header className="mb-8 text-center">
        <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-4">
          Get started
        </p>
        <h1 className="font-display font-normal text-[32px] text-prose-primary tracking-[-0.01em] leading-[1.1]">
          Create your account
        </h1>
        <p className="text-body text-prose-secondary font-body mt-3">
          Begin collecting the stories that stay with you.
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
            label="Username"
            type="text"
            name="username"
            value={form.username}
            onChange={handleChange}
            placeholder="cooluser"
            error={errors.username}
            autoComplete="username"
          />

          <Input
            label="Password"
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            placeholder="••••••"
            error={errors.password}
            autoComplete="new-password"
          />

          <Input
            label="Confirm password"
            type="password"
            name="confirm"
            value={form.confirm}
            onChange={handleChange}
            placeholder="••••••"
            error={errors.confirm}
            autoComplete="new-password"
          />

          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={submitting}
            className="w-full"
          >
            {submitting ? 'Creating account…' : 'Create account'}
          </Button>
        </form>
      </Card>

      <p className="text-center text-[14px] text-prose-tertiary font-body mt-6">
        Already have an account?{' '}
        <Link
          to="/login"
          className="text-lavender hover:text-lavender-hover hover:underline transition-colors duration-200"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
