import { useCallback, useEffect, useState } from 'react';
import { tvApi } from '../api/tv.js';
import { useAuth } from '../hooks/useAuth.js';
import { useSubscriptionFilter } from '../hooks/useSubscriptionFilter.js';
import CategoryHomeLayout from '../components/CategoryHomeLayout.jsx';
import SubscriptionFilterCheckbox from '../components/SubscriptionFilterCheckbox.jsx';

export default function TVHome() {
  const [shows, setShows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const { user } = useAuth();
  const { subFilter, ensureFetched, filterItems } = useSubscriptionFilter();

  const fetchAll = useCallback(() => {
    setLoading(true);
    setError(false);
    tvApi
      .getTrending()
      .then((res) => setShows(res.data.results ?? []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Populate the shared provider cache when the filter is on.
  useEffect(() => {
    if (subFilter && shows.length > 0) ensureFetched(shows, 'tv');
  }, [subFilter, shows, ensureFetched]);

  const sections = [
    {
      heading: 'Trending this week',
      items: filterItems(shows, 'tv'),
      loading,
      error,
      emptyMessage: subFilter
        ? 'Nothing on your subscriptions matches.'
        : 'No series to show right now.',
    },
  ];

  return (
    <CategoryHomeLayout
      kind="tv"
      eyebrow="Serial stories"
      title="Series"
      tagline="Stories that take seasons to tell — patience, accumulation, the slow shape of a life."
      sections={sections}
      onRetry={fetchAll}
      filterSlot={user ? <SubscriptionFilterCheckbox /> : null}
    />
  );
}
