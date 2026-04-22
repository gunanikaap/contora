import { Link } from 'react-router-dom';

const IMG_BASE = 'https://image.tmdb.org/t/p/w500';

const TYPE_BORDER = {
  movie: 'border-l-4 border-l-red-500',
  tv:    'border-l-4 border-l-blue-500',
  anime: 'border-l-4 border-l-purple-500',
  book:  'border-l-4 border-l-amber-500',
};

const TYPE_PILL = {
  movie: { label: 'Movie', bg: 'bg-red-500/90' },
  tv:    { label: 'TV',    bg: 'bg-blue-500/90' },
  anime: { label: 'Anime', bg: 'bg-purple-500/90' },
  book:  { label: 'Book',  bg: 'bg-amber-500/90' },
};

export default function MovieCard({ movie, workType = 'movie' }) {
  const title = movie.title ?? movie.name ?? movie.title_english ?? '';
  const dateStr = movie.release_date ?? movie.first_air_date ?? movie.aired?.from;
  const year = dateStr?.slice(0, 4) ?? '—';
  const rating = movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A';
  const to =
    workType === 'book'
      ? `/books/${movie.id}`
      : workType === 'anime'
        ? `/anime/${movie.id}`
        : workType === 'tv'
          ? `/tv/${movie.id}`
          : `/movies/${movie.id}`;
  const posterSrc = movie.poster_url
    ?? (movie.poster_path ? `${IMG_BASE}${movie.poster_path}` : null);
  const pill = TYPE_PILL[workType] ?? null;

  return (
    <Link
      to={to}
      className={`group relative block bg-gray-900 rounded-lg overflow-hidden hover:ring-2 hover:ring-indigo-500 transition-all ${TYPE_BORDER[workType] ?? ''}`}
    >
      {pill && (
        <span
          className={`absolute top-2 right-2 z-10 text-xs px-2 py-0.5 rounded font-medium text-white ${pill.bg}`}
        >
          {pill.label}
        </span>
      )}
      {posterSrc ? (
        <img
          src={posterSrc}
          alt={title}
          className="w-full aspect-[2/3] object-cover group-hover:opacity-90 transition-opacity"
          loading="lazy"
        />
      ) : (
        <div className="w-full aspect-[2/3] bg-gray-800 flex items-center justify-center text-gray-600 text-sm">
          No poster
        </div>
      )}
      <div className="p-3 space-y-1">
        <p className="text-white text-sm font-medium leading-tight line-clamp-2">{title}</p>
        <div className="flex items-center justify-between text-xs text-gray-400">
          <span>{year}</span>
          <span className="flex items-center gap-1">
            <span className="text-yellow-400">★</span>
            {rating}
          </span>
        </div>
      </div>
    </Link>
  );
}
