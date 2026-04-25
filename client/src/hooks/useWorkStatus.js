import { useState, useEffect, useCallback, useRef } from 'react';
import { worksApi } from '../api/works.js';

// Per-session cache keyed by "workType:workId" so MovieDetails doesn't re-fetch on every render.
const statusCache = new Map();

function cacheKey(workType, workId) {
  return `${workType}:${workId}`;
}

export function useWorkStatus(workId, workType = 'movie') {
  const key = cacheKey(workType, workId);
  // Aborts the 3-endpoint Promise.all when the user navigates to a different
  // work or unmounts mid-fetch.
  const abortRef = useRef(null);

  const [state, setState] = useState(() => {
    const cached = statusCache.get(key);
    return cached ?? { isSaved: false, isConsumed: false, rating: null, note: '', loading: true };
  });

  const fetchStatus = useCallback(async () => {
    if (!workId) return;
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;
    setState((s) => ({ ...s, loading: true }));
    try {
      const [savedRes, consumedRes, ratingRes] = await Promise.all([
        worksApi.checkSaved(workType, String(workId), { signal }),
        worksApi.checkConsumed(workType, String(workId), { signal }),
        worksApi.getMyRatingForWork(workType, String(workId), { signal }),
      ]);
      const next = {
        isSaved: savedRes.data.inList ?? false,
        isConsumed: consumedRes.data.isConsumed ?? false,
        rating: ratingRes.data.rating?.value ?? null,
        note: ratingRes.data.rating?.note ?? '',
        loading: false,
      };
      statusCache.set(key, next);
      setState(next);
    } catch (err) {
      if (err?.name === 'CanceledError') return;
      setState((s) => ({ ...s, loading: false }));
    }
  }, [workId, workType, key]);

  useEffect(() => {
    if (!statusCache.has(key)) {
      fetchStatus();
    } else {
      setState({ ...statusCache.get(key), loading: false });
    }
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [key, fetchStatus]);

  const save = useCallback(async (movieSnapshot) => {
    await worksApi.addToSaved({ workId: String(workId), workType, movieSnapshot });
    const next = { ...statusCache.get(key), isSaved: true };
    statusCache.set(key, next);
    setState((s) => ({ ...s, isSaved: true }));
  }, [workId, workType, key]);

  const unsave = useCallback(async () => {
    await worksApi.removeFromSaved({ workType, workId: String(workId) });
    const next = { ...statusCache.get(key), isSaved: false };
    statusCache.set(key, next);
    setState((s) => ({ ...s, isSaved: false }));
  }, [workId, workType, key]);

  const consume = useCallback(async (movieSnapshot) => {
    await worksApi.markConsumed({ workId: String(workId), workType, movieSnapshot });
    const next = { ...statusCache.get(key), isConsumed: true, isSaved: false };
    statusCache.set(key, next);
    setState((s) => ({ ...s, isConsumed: true, isSaved: false }));
  }, [workId, workType, key]);

  const unconsume = useCallback(async () => {
    await worksApi.removeFromConsumed({ workType, workId: String(workId) });
    // Removing from consumed cascades to rating deletion server-side, so reset note here too.
    const next = { ...statusCache.get(key), isConsumed: false, rating: null, note: '' };
    statusCache.set(key, next);
    setState((s) => ({ ...s, isConsumed: false, rating: null, note: '' }));
  }, [workId, workType, key]);

  const rate = useCallback(async (value, movieSnapshot) => {
    await worksApi.rate({ workId: String(workId), workType, value, movieSnapshot });
    const next = { ...statusCache.get(key), rating: value, isConsumed: true, isSaved: false };
    statusCache.set(key, next);
    setState((s) => ({ ...s, rating: value, isConsumed: true, isSaved: false }));
  }, [workId, workType, key]);

  const unrate = useCallback(async () => {
    await worksApi.removeRating({ workType, workId: String(workId) });
    const next = { ...statusCache.get(key), rating: null, note: '' };
    statusCache.set(key, next);
    setState((s) => ({ ...s, rating: null, note: '' }));
  }, [workId, workType, key]);

  const updateNote = useCallback(async (newNote) => {
    await worksApi.updateNote({ workType, workId: String(workId), note: newNote });
    const next = { ...statusCache.get(key), note: newNote };
    statusCache.set(key, next);
    setState((s) => ({ ...s, note: newNote }));
  }, [workId, workType, key]);

  return {
    ...state,
    refresh: fetchStatus,
    save,
    unsave,
    consume,
    unconsume,
    rate,
    unrate,
    updateNote,
  };
}
