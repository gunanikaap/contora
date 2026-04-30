import { useEffect, useState } from 'react';
import { moviesApi } from '../api/movies.js';
import { tvApi } from '../api/tv.js';
import { animeApi } from '../api/anime.js';
import { booksApi } from '../api/books.js';
import HorizontalRow from './HorizontalRow.jsx';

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

    // Replaces the previous `cancelled` boolean — AbortController does the
    // same setState-after-unmount guard plus actually cancels the outbound
    // request when the user navigates between works.
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    api
      .getSimilar(String(workId), { signal: controller.signal })
      .then((res) => {
        setItems(Array.isArray(res.data?.items) ? res.data.items : []);
      })
      .catch((err) => {
        if (err.name === 'CanceledError') return;
        setError(true);
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [workType, workId]);

  if (!workType || !API_BY_TYPE[workType]) return null;

  // Empty/error post-fetch → render nothing (restraint over a half-broken section).
  // `!loading` gate keeps the initial-fetch state flowing through to HorizontalRow's
  // skeletons; without it, items=[] would null the section before the request resolves.
  if (!loading && (error || items.length === 0)) return null;

  // Preserve previous behavior: parent's workType is the per-item fallback for border color.
  const itemsWithType = items.map((item) => ({
    ...item,
    workType: item.workType ?? workType,
  }));

  return (
    <HorizontalRow
      title="Similar works"
      items={itemsWithType}
      loading={loading}
    />
  );
}
