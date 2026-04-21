import { useEffect, useState } from 'react';
import { watchlistApi } from '../api/watchlist.js';

export default function WatchlistButton({ movieId, movieSnapshot }) {
  const [inList, setInList] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    watchlistApi
      .contains(movieId)
      .then((res) => setInList(res.data.inList))
      .finally(() => setLoading(false));
  }, [movieId]);

  async function toggle() {
    setBusy(true);
    try {
      if (inList) {
        await watchlistApi.remove(movieId);
        setInList(false);
      } else {
        await watchlistApi.add({ movieId, movieSnapshot });
        setInList(true);
      }
    } finally {
      setBusy(false);
    }
  }

  if (loading) return null;

  return (
    <button
      onClick={toggle}
      disabled={busy}
      className={`px-4 py-2 rounded text-sm font-medium transition-colors disabled:opacity-50 ${
        inList
          ? 'bg-indigo-700 hover:bg-indigo-600 text-white'
          : 'bg-gray-700 hover:bg-gray-600 text-gray-200'
      }`}
    >
      {inList ? '✓ In watchlist' : '+ Add to watchlist'}
    </button>
  );
}
