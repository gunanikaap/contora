import { useCallback, useEffect, useState } from 'react';
import { moviesApi } from '../api/movies.js';
import { useAuth } from '../hooks/useAuth.js';
import { useSubscriptionFilter } from '../hooks/useSubscriptionFilter.js';
import CategoryHomeLayout from '../components/CategoryHomeLayout.jsx';
import SubscriptionFilterCheckbox from '../components/SubscriptionFilterCheckbox.jsx';

export default function MoviesHome() {
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const { user } = useAuth();
  const { subFilter, ensureFetched, filterItems } = useSubscriptionFilter();

  const fetchAll = useCallback(() => {
    setLoading(true);
    setError(false);
    moviesApi
      .getTrending()
      .then((res) => setMovies(res.data.results ?? []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Populate the shared provider cache when the filter is on.
  useEffect(() => {
    if (subFilter && movies.length > 0) ensureFetched(movies, 'movie');
  }, [subFilter, movies, ensureFetched]);

  const sections = [
    {
      heading: 'Trending this week',
      items: filterItems(movies, 'movie'),
      loading,
      error,
      emptyMessage: subFilter
        ? 'Nothing on your subscriptions matches.'
        : 'No films to show right now.',
    },
  ];

  return (
    <CategoryHomeLayout
      kind="movie"
      eyebrow="Cinema archive"
      title="Films"
      tagline="A quiet archive of hours — the kind where time sits differently, and endings arrive on purpose."
      sections={sections}
      onRetry={fetchAll}
      filterSlot={user ? <SubscriptionFilterCheckbox /> : null}
    />
  );
}
