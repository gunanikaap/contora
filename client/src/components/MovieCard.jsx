import { Link } from 'react-router-dom';

const IMG_BASE = 'https://image.tmdb.org/t/p/w500';

export default function MovieCard({ movie, workType = 'movie' }) {
  const title = movie.title ?? movie.name ?? '';
  const dateStr = movie.release_date ?? movie.first_air_date;
  const year = dateStr?.slice(0, 4) ?? '—';
  const rating = movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A';
  const to = workType === 'tv' ? `/tv/${movie.id}` : `/movies/${movie.id}`;

  return (
    <Link
      to={to}
      className="group block bg-gray-900 rounded-lg overflow-hidden hover:ring-2 hover:ring-indigo-500 transition-all"
    >
      {movie.poster_path ? (
        <img
          src={`${IMG_BASE}${movie.poster_path}`}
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
