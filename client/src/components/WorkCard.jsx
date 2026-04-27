import { Link } from 'react-router-dom';
import ChipType from './ui/ChipType.jsx';
import StarRating from './ui/StarRating.jsx';
import { TYPE_COLORS } from '../utils/typeColors.js';

const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p/w500';

function workTypeToChip(workType) {
  return workType === 'movie' ? 'film' : workType;
}

function detailPath(workType, id) {
  if (workType === 'book') return `/books/${id}`;
  if (workType === 'anime') return `/anime/${id}`;
  if (workType === 'tv') return `/tv/${id}`;
  return `/movies/${id}`;
}

// Shared poster card used by Home rows, SimilarWorks, and CategoryHomeLayout.
// `workType` is optional — falls back to item.workType, then 'movie' as a
// final default. Border picks up the type-specific accent at 30% alpha (8-
// digit hex `RRGGBBAA`); unrecognized workTypes get the default subtle
// border via Tailwind.
export default function WorkCard({ item, workType }) {
  const resolvedWorkType = workType ?? item.workType ?? 'movie';
  const title = item.title ?? item.name ?? item.title_english ?? '';
  const dateStr = item.release_date ?? item.first_air_date ?? item.aired?.from;
  const year = typeof dateStr === 'string' ? dateStr.slice(0, 4) : null;
  const rawRating = typeof item.vote_average === 'number' ? item.vote_average : null;
  const ratingLabel = rawRating ? rawRating.toFixed(1) : null;
  const stars = rawRating ? Math.max(0, Math.min(5, Math.round(rawRating / 2))) : 0;
  const to = detailPath(resolvedWorkType, item.id);
  const posterSrc = item.poster_url
    ?? (item.poster_path ? `${TMDB_IMG_BASE}${item.poster_path}` : null);

  const borderHex = TYPE_COLORS[resolvedWorkType]?.border;
  const borderStyle = borderHex ? { borderColor: `${borderHex}4D` } : undefined;

  return (
    <Link
      to={to}
      style={borderStyle}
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
        <ChipType type={workTypeToChip(resolvedWorkType)} />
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
