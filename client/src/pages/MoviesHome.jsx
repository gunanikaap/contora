import { useCallback, useEffect, useState } from 'react';
import { moviesApi } from '../api/movies.js';
import CategoryHomeLayout from '../components/CategoryHomeLayout.jsx';

export default function MoviesHome() {
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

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

  return (
    <CategoryHomeLayout
      kind="movie"
      eyebrow="Cinema archive"
      title="Films"
      tagline="A quiet archive of hours — the kind where time sits differently, and endings arrive on purpose."
      sections={[
        {
          heading: 'Trending this week',
          items: movies,
          loading,
          error,
          emptyMessage: 'No films to show right now.',
        },
      ]}
      onRetry={fetchAll}
    />
  );
}
