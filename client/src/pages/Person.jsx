import { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { personApi } from '../api/person.js';

const SECTION_LABELS = { movie: 'Films', tv: 'TV', anime: 'Anime', book: 'Books' };

const DETAIL_PATH = {
  movie: (id) => `/movies/${id}`,
  tv: (id) => `/tv/${id}`,
  anime: (id) => `/anime/${id}`,
  book: (id) => `/books/${encodeURIComponent(id)}`,
};

function formatLifespan(birthday, deathday) {
  const b = birthday?.slice(0, 4);
  const d = deathday?.slice(0, 4);
  if (b && d) return `${b} – ${d}`;
  if (b) return `Born ${birthday}`;
  if (d) return `Died ${deathday}`;
  return null;
}

function Avatar({ photoUrl, name }) {
  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={name}
        className="w-32 h-32 rounded-full object-cover shrink-0"
      />
    );
  }
  const initial = (name || '?').trim().charAt(0).toUpperCase() || '?';
  return (
    <div className="w-32 h-32 rounded-full bg-gray-800 flex items-center justify-center shrink-0 text-gray-500 text-3xl font-bold">
      {initial}
    </div>
  );
}

export default function Person() {
  const { provider, id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    personApi
      .get(provider, id)
      .then((res) => setData(res.data))
      .catch((err) => setError(err.response?.data?.error ?? err.message))
      .finally(() => setLoading(false));
  }, [provider, id]);

  useEffect(load, [load]);

  if (loading) {
    return (
      <div className="bg-gray-950 min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-gray-950 min-h-screen flex flex-col items-center justify-center gap-4 text-gray-400 px-4 text-center">
        <p>Couldn&apos;t load this person&apos;s details. They may be temporarily unavailable.</p>
        <button
          onClick={load}
          className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  const person = data?.person;
  const works = data?.works ?? { movie: [], tv: [], anime: [], book: [] };
  const lifespan = formatLifespan(person?.birthday, person?.deathday);
  const allEmpty = ['movie', 'tv', 'anime', 'book'].every((k) => (works[k] ?? []).length === 0);

  return (
    <div className="bg-gray-950 min-h-screen text-gray-100">
      <div className="max-w-screen-xl mx-auto px-4 py-10 space-y-8">
        <div className="flex flex-col sm:flex-row gap-6 items-start">
          <Avatar photoUrl={person?.photoUrl} name={person?.name} />
          <div className="space-y-3 min-w-0">
            <div>
              <h1 className="text-3xl font-bold">{person?.name || 'Unknown'}</h1>
              {lifespan && <p className="text-sm text-gray-400 mt-1">{lifespan}</p>}
            </div>
            {person?.bio && (
              <p className="text-gray-300 leading-relaxed max-w-3xl whitespace-pre-line">
                {person.bio}
              </p>
            )}
          </div>
        </div>

        {allEmpty ? (
          <p className="text-gray-500 text-center py-16">
            No works found under this name.{' '}
            <Link to="/" className="text-indigo-400 hover:text-indigo-300">
              Back to home
            </Link>
          </p>
        ) : (
          ['movie', 'tv', 'anime', 'book'].map((kind) => {
            const list = works[kind] ?? [];
            if (list.length === 0) return null;
            return (
              <section key={kind} className="space-y-3">
                <h2 className="text-xl font-semibold">{SECTION_LABELS[kind]}</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                  {list.map((work) => (
                    <Link
                      key={work.workId}
                      to={DETAIL_PATH[kind](work.workId)}
                      className="block bg-gray-900 rounded-lg overflow-hidden hover:ring-1 hover:ring-indigo-500 transition"
                    >
                      {work.posterUrl ? (
                        <img
                          src={work.posterUrl}
                          alt={work.title}
                          className="w-full aspect-[2/3] object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full aspect-[2/3] bg-gray-800 flex items-center justify-center text-gray-600 text-sm">
                          No poster
                        </div>
                      )}
                      <div className="p-2 space-y-0.5">
                        <p className="text-white text-sm font-medium leading-tight line-clamp-2">
                          {work.title}
                        </p>
                        {work.year && <p className="text-xs text-gray-500">{work.year}</p>}
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}
