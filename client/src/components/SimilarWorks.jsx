import { useEffect, useState } from 'react';
import { moviesApi } from '../api/movies.js';
import { tvApi } from '../api/tv.js';
import { animeApi } from '../api/anime.js';
import { booksApi } from '../api/books.js';
import WorkCard from './WorkCard.jsx';

const API_BY_TYPE = {
  movie: moviesApi,
  tv: tvApi,
  anime: animeApi,
  book: booksApi,
};

function SkeletonCard() {
  return (
    <div className="bg-bg-surface/50 border-[0.5px] border-border-subtle rounded-xl overflow-hidden">
      <div className="w-full aspect-[2/3] bg-bg-elevated/40" />
      <div className="p-4 md:p-3 space-y-2">
        <div className="h-3 w-12 bg-bg-elevated/40 rounded" />
        <div className="h-4 w-3/4 bg-bg-elevated/40 rounded" />
        <div className="h-3 w-1/2 bg-bg-elevated/40 rounded" />
      </div>
    </div>
  );
}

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

  if (loading) {
    return (
      <div className="space-y-6">
        <h3 className="font-display italic text-[22px] leading-[1.3] text-prose-primary">
          Similar works
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-5">
          {Array.from({ length: 6 }, (_, i) => <SkeletonCard key={i} />)}
        </div>
      </div>
    );
  }

  // Empty (post-fetch) and error both render nothing — restraint over a half-broken section.
  if (error || items.length === 0) return null;

  return (
    <div className="space-y-6">
      <h3 className="font-display italic text-[22px] leading-[1.3] text-prose-primary">
        Similar works
      </h3>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-5">
        {items.map((item) => (
          <WorkCard key={`${item.workType ?? workType}:${item.id}`} item={item} workType={item.workType ?? workType} />
        ))}
      </div>
    </div>
  );
}
