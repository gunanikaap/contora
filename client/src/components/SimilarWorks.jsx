import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { moviesApi } from '../api/movies.js';
import { tvApi } from '../api/tv.js';
import { animeApi } from '../api/anime.js';
import { booksApi } from '../api/books.js';
import ChipType from './ui/ChipType.jsx';
import StarRating from './ui/StarRating.jsx';

const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p/w500';

const API_BY_TYPE = {
  movie: moviesApi,
  tv: tvApi,
  anime: animeApi,
  book: booksApi,
};

function workTypeToChip(workType) {
  return workType === 'movie' ? 'film' : workType;
}

function detailPath(workType, id) {
  if (workType === 'book') return `/books/${id}`;
  if (workType === 'anime') return `/anime/${id}`;
  if (workType === 'tv') return `/tv/${id}`;
  return `/movies/${id}`;
}

function SimilarCard({ item }) {
  const workType = item.workType ?? 'movie';
  const title = item.title ?? item.name ?? item.title_english ?? '';
  const dateStr = item.release_date ?? item.first_air_date ?? item.aired?.from;
  const year = typeof dateStr === 'string' ? dateStr.slice(0, 4) : null;
  const rawRating = typeof item.vote_average === 'number' ? item.vote_average : null;
  const ratingLabel = rawRating ? rawRating.toFixed(1) : null;
  const stars = rawRating ? Math.max(0, Math.min(5, Math.round(rawRating / 2))) : 0;
  const to = detailPath(workType, item.id);
  const posterSrc = item.poster_url
    ?? (item.poster_path ? `${TMDB_IMG_BASE}${item.poster_path}` : null);

  return (
    <Link
      to={to}
      className="group block bg-bg-surface border-[0.5px] border-border-subtle rounded-xl overflow-hidden transition-[transform,border-color] duration-300 ease-gentle hover:-translate-y-[3px] hover:border-border-muted focus:outline-none focus-visible:-translate-y-[3px] focus-visible:border-lavender"
    >
      {posterSrc ? (
        <img
          src={posterSrc}
          alt={title}
          className="w-full aspect-[2/3] object-cover"
          loading="lazy"
        />
      ) : (
        <div className="w-full aspect-[2/3] bg-bg-elevated flex items-center justify-center text-prose-muted text-[12px] font-body">
          No poster
        </div>
      )}
      <div className="p-4 md:p-3 space-y-2">
        <ChipType type={workTypeToChip(workType)} />
        <p className="font-display text-[16px] leading-[1.25] text-prose-primary line-clamp-2">
          {title}
        </p>
        <p className="text-[12px] text-prose-tertiary font-body">{year ?? '—'}</p>
        {ratingLabel && (
          <div className="flex items-center gap-2 pt-1">
            <StarRating value={stars} size="sm" readOnly />
            <span className="text-[12px] text-prose-secondary font-body">{ratingLabel}</span>
          </div>
        )}
      </div>
    </Link>
  );
}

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
          <SimilarCard key={`${item.workType ?? workType}:${item.id}`} item={item} />
        ))}
      </div>
    </div>
  );
}
