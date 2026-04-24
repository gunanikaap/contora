import { useCallback, useEffect, useState } from 'react';
import { animeApi } from '../api/anime.js';
import CategoryHomeLayout from '../components/CategoryHomeLayout.jsx';

export default function AnimeHome() {
  const [animes, setAnimes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchAll = useCallback(() => {
    setLoading(true);
    setError(false);
    animeApi
      .getTrending()
      .then((res) => setAnimes(res.data.data ?? []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  return (
    <CategoryHomeLayout
      kind="anime"
      eyebrow="Animated worlds"
      title="Anime"
      tagline="Frames worth returning to — drawn worlds that hold their weight in stillness and motion both."
      sections={[
        {
          heading: 'Currently airing',
          items: animes,
          loading,
          error,
          emptyMessage: 'Nothing airing to show right now.',
        },
      ]}
      onRetry={fetchAll}
    />
  );
}
