import { useCallback, useEffect, useState } from 'react';
import { moviesApi } from '../api/movies.js';
import { tvApi } from '../api/tv.js';
import { animeApi } from '../api/anime.js';
import { booksApi } from '../api/books.js';
import MovieGrid from '../components/MovieGrid.jsx';

const MAX_ITEMS = 24;

const PROVIDER_LABELS = ['movie', 'tv', 'anime', 'book'];

function tagWorkType(list, workType) {
  return list.map((item) => ({ ...item, workType }));
}

// Round-robin across N lists. First pass picks index 0 from each list, then
// index 1, etc. Lists that have run out are skipped in later passes, so
// uneven lengths degrade gracefully rather than stalling.
function interleave(lists) {
  const out = [];
  const lens = lists.map((l) => l.length);
  const maxLen = Math.max(0, ...lens);
  for (let i = 0; i < maxLen; i++) {
    for (let j = 0; j < lists.length; j++) {
      if (i < lens[j]) out.push(lists[j][i]);
    }
  }
  return out;
}

function extractList(result, providerIndex) {
  if (result.status !== 'fulfilled') return null;
  const payload = result.value?.data;
  if (!payload) return [];
  if (providerIndex === 2) return Array.isArray(payload.data)    ? payload.data    : [];
  if (providerIndex === 3) return Array.isArray(payload.items)   ? payload.items   : [];
  return Array.isArray(payload.results) ? payload.results : [];
}

export default function Home() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failedProviders, setFailedProviders] = useState([]);
  const [allFailed, setAllFailed] = useState(false);

  const fetchAll = useCallback(() => {
    setLoading(true);
    setFailedProviders([]);
    setAllFailed(false);
    Promise.allSettled([
      moviesApi.getTrending(),
      tvApi.getTrending(),
      animeApi.getTrending(),
      booksApi.getNewReleases(),
    ]).then((settled) => {
      const perProvider = [];
      const failed = [];
      settled.forEach((result, i) => {
        const list = extractList(result, i);
        if (list === null) {
          failed.push(PROVIDER_LABELS[i]);
          console.warn(
            `[home] provider "${PROVIDER_LABELS[i]}" failed: `
            + `${result.reason?.message ?? result.reason}`
          );
          perProvider.push([]);
        } else {
          perProvider.push(tagWorkType(list, PROVIDER_LABELS[i]));
        }
      });
      const mixed = interleave(perProvider).slice(0, MAX_ITEMS);
      setItems(mixed);
      setFailedProviders(failed);
      setAllFailed(failed.length === PROVIDER_LABELS.length);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  return (
    <div className="bg-gray-950 min-h-screen text-gray-100">
      <div className="max-w-screen-xl mx-auto px-4 py-10 space-y-10">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold tracking-tight">CineVerse</h1>
          <p className="text-gray-400">Discover movies, TV, anime, and books</p>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-gray-200">Trending across CineVerse</h2>
            <p className="text-sm text-gray-500">
              What's hot across movies, TV, anime, and books
            </p>
          </div>

          {loading && (
            <div className="flex justify-center py-16 text-gray-400">
              Loading CineVerse...
            </div>
          )}

          {!loading && allFailed && (
            <div className="text-center py-16 space-y-3">
              <p className="text-red-400">Could not load trending content right now.</p>
              <button
                onClick={fetchAll}
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded transition-colors"
              >
                Retry
              </button>
            </div>
          )}

          {!loading && !allFailed && (
            <>
              {failedProviders.length > 0 && (
                <p className="text-xs text-gray-500">
                  Some sources are unavailable right now ({failedProviders.join(', ')}).
                </p>
              )}
              <MovieGrid movies={items} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
