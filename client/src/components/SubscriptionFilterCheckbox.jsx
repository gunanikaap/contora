import { Link } from 'react-router-dom';
import { useSubscriptionFilter } from '../hooks/useSubscriptionFilter.js';

// Shared checkbox UI for the "Available on my subscriptions" filter.
// The filter state itself lives in useSubscriptionFilter (module-level
// singleton), so multiple mounts of this checkbox stay in sync — toggle
// it on Home, navigate to Watchlist, the box is checked there too.

export default function SubscriptionFilterCheckbox() {
  const { subFilter, setSubFilter, hasNoSubscriptions } = useSubscriptionFilter();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="inline-flex items-center gap-2 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={subFilter}
          onChange={(e) => setSubFilter(e.target.checked)}
          className="w-4 h-4 accent-lavender"
        />
        <span className="text-[13px] text-prose-secondary font-body">
          Available on my subscriptions
        </span>
      </label>
      {subFilter && hasNoSubscriptions && (
        <p className="text-[12px] text-prose-tertiary font-body italic">
          You haven&rsquo;t set any subscriptions yet.{' '}
          <Link
            to="/profile"
            className="text-lavender hover:text-lavender-hover transition-colors duration-200"
          >
            Set them in Profile
          </Link>{' '}
          to filter by what you can stream.
        </p>
      )}
    </div>
  );
}
