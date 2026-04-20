import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { moviesApi } from '../api/movies.js';

const IMG_BASE = 'https://image.tmdb.org/t/p/';

export default function MovieDetails() {
  const { movieId } = useParams();
  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setLoading(true);
    moviesApi
      .getDetails(movieId)
      .then((res) => setMovie(res.data))
      .catch((err) => setError(err.response?.data?.error ?? err.message))
      .finally(() => setLoading(false));
  }, [movieId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !movie) {
    return (
      <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center gap-4 text-gray-400">
        <p>{error ?? 'Movie not found.'}</p>
        <Link to="/" className="text-indigo-400 hover:text-indigo-300">← Back home</Link>
      </div>
    );
  }

  const trailer = movie.videos?.results?.find(
    (v) => v.site === 'YouTube' && v.type === 'Trailer'
  );

  const cast = movie.credits?.cast?.slice(0, 10) ?? [];

  const runtime = movie.runtime
    ? `${Math.floor(movie.runtime / 60)}h ${movie.runtime % 60}m`
    : null;

  return (
    <div className="bg-gray-950 min-h-screen text-gray-100">
      {/* Backdrop */}
      {movie.backdrop_path && (
        <div className="relative h-72 sm:h-96 overflow-hidden">
          <img
            src={`${IMG_BASE}original${movie.backdrop_path}`}
            alt=""
            className="w-full h-full object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-gray-950/60 to-gray-950" />
        </div>
      )}

      <div className="max-w-screen-xl mx-auto px-4 py-8">
        {/* Poster + info */}
        <div className="flex flex-col sm:flex-row gap-8">
          {movie.poster_path ? (
            <img
              src={`${IMG_BASE}w342${movie.poster_path}`}
              alt={movie.title}
              className="w-44 rounded-lg shrink-0 self-start shadow-xl -mt-24 relative z-10 hidden sm:block"
            />
          ) : (
            <div className="w-44 shrink-0 hidden sm:flex items-center justify-center bg-gray-800 rounded-lg aspect-[2/3] text-gray-600 text-sm -mt-24 relative z-10">
              No poster
            </div>
          )}

          <div className="space-y-4 min-w-0">
            <div>
              <h1 className="text-3xl font-bold">{movie.title}</h1>
              {movie.tagline && (
                <p className="text-gray-400 italic mt-1">{movie.tagline}</p>
              )}
            </div>

            <div className="flex flex-wrap gap-3 text-sm text-gray-300">
              {movie.release_date && <span>{movie.release_date.slice(0, 4)}</span>}
              {runtime && <span>· {runtime}</span>}
              {movie.vote_average > 0 && (
                <span className="flex items-center gap-1">
                  · <span className="text-yellow-400">★</span>
                  {movie.vote_average.toFixed(1)}
                </span>
              )}
            </div>

            {movie.genres?.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {movie.genres.map((g) => (
                  <span key={g.id} className="bg-gray-800 text-gray-300 text-xs px-2 py-1 rounded-full">
                    {g.name}
                  </span>
                ))}
              </div>
            )}

            {movie.overview && (
              <p className="text-gray-300 leading-relaxed max-w-2xl">{movie.overview}</p>
            )}
          </div>
        </div>

        {/* Trailer */}
        {trailer && (
          <div className="mt-10 space-y-3">
            <h2 className="text-xl font-semibold">Trailer</h2>
            <div className="relative aspect-video max-w-3xl rounded-lg overflow-hidden">
              <iframe
                src={`https://www.youtube.com/embed/${trailer.key}`}
                title={trailer.name}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="absolute inset-0 w-full h-full"
              />
            </div>
          </div>
        )}

        {/* Cast */}
        {cast.length > 0 && (
          <div className="mt-10 space-y-4">
            <h2 className="text-xl font-semibold">Cast</h2>
            <div className="flex gap-4 overflow-x-auto pb-2">
              {cast.map((member) => (
                <div key={member.cast_id ?? member.id} className="shrink-0 w-20 text-center space-y-1">
                  {member.profile_path ? (
                    <img
                      src={`${IMG_BASE}w185${member.profile_path}`}
                      alt={member.name}
                      className="w-16 h-16 rounded-full object-cover mx-auto"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-gray-800 flex items-center justify-center mx-auto text-gray-600 text-lg font-bold">
                      {member.name[0]}
                    </div>
                  )}
                  <p className="text-xs text-gray-200 leading-tight">{member.name}</p>
                  <p className="text-xs text-gray-500 leading-tight">{member.character}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
