import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';

export default function SessionExpiredBanner() {
  const { sessionExpired, expiredFromPath } = useAuth();
  if (!sessionExpired) return null;

  const safeReturnTo =
    expiredFromPath && expiredFromPath.startsWith('/') && !expiredFromPath.startsWith('//')
      ? expiredFromPath
      : '/';
  const loginHref = `/login?returnTo=${encodeURIComponent(safeReturnTo)}`;

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-state-warning/10 border-b-[0.5px] border-state-warning/30 px-6 py-3 flex items-center justify-between gap-4"
    >
      <p className="font-body text-[14px] text-prose-primary">
        Your session expired. Sign in to continue.
      </p>
      <Link
        to={loginHref}
        className="font-body text-[13px] text-cyan-accent hover:underline whitespace-nowrap"
      >
        Sign in →
      </Link>
    </div>
  );
}
