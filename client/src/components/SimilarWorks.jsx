import { useEffect, useState } from 'react';
import { moviesApi } from '../api/movies.js';
import { tvApi } from '../api/tv.js';
import { animeApi } from '../api/anime.js';
import { booksApi } from '../api/books.js';
import MovieGrid from './MovieGrid.jsx';

const API_BY_TYPE = {
  movie: moviesApi,
  tv: tvApi,
  anime: animeApi,
  book: booksApi,
};

export default function SimilarWorks({ workType, workId }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!workType || !workId) return undefined;
    const api = API_BY_TYPE[workType];
    if (!api) return undefined;

    let cancelled = false;
    setLoading(true);
    setError(false);
    api
      .getSimilar(String(workId))
      .then((res) => {
        if (cancelled) return;
        setItems(Array.isArray(res.data?.items) ? res.data.items : []);
      })
      .catch(() => {
        if (cancelled) return;
        setError(true);
      })
      .finally(() => {
        if (cancelled) return;
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [workType, workId]);

  if (!workType || !API_BY_TYPE[workType]) return null;

  if (loading) {
    return (
      <div className="mt-10">
        <p className="text-sm text-gray-500 italic">Loading similar works…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mt-10">
        <p className="text-sm text-gray-500 italic">Couldn’t load similar works.</p>
      </div>
    );
  }

  if (items.length === 0) return null;

  return (
    <div className="mt-10 space-y-4">
      <h2 className="text-xl font-semibold">Similar</h2>
      <MovieGrid movies={items} workType={workType} />
    </div>
  );
}
