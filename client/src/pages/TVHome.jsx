import { useCallback, useEffect, useState } from 'react';
import { tvApi } from '../api/tv.js';
import CategoryHomeLayout from '../components/CategoryHomeLayout.jsx';

export default function TVHome() {
  const [shows, setShows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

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

  return (
    <CategoryHomeLayout
      kind="tv"
      eyebrow="Serial stories"
      title="Series"
      tagline="Stories that take seasons to tell — patience, accumulation, the slow shape of a life."
      sections={[
        {
          heading: 'Trending this week',
          items: shows,
          loading,
          error,
          emptyMessage: 'No series to show right now.',
        },
      ]}
      onRetry={fetchAll}
    />
  );
}
