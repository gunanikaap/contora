import { useState, useEffect, useCallback, useRef } from 'react';
import { commentsApi } from '../api/comments.js';

const PAGE_SIZE = 20;

// Hook contract:
//   const {
//     topLevel, replies, loading, error, hasMore,
//     loadMore, refresh,
//     addComment, addReply, editComment, deleteComment,
//     toggleLike, reportComment,
//   } = useComments(workType, workId);
//
// State shape:
//   topLevel: Array<Comment>  (newest first)
//   replies:  Array<Comment>  (oldest first within each thread; multiple threads flat)
//   loading:  boolean         (true on initial fetch and during loadMore)
//   error:    boolean         (sticky until next refresh)
//   hasMore:  boolean         (derived from nextCursor !== null)
//
// Mutator behavior:
//   addComment / addReply     — fire API, prepend/insert returned doc into local arrays.
//   editComment               — fire API, replace doc in whichever array it lives.
//   deleteComment             — fire API; if response is a tombstone (200), replace in
//                               place; if 204 (leaf), remove from array.
//   toggleLike                — OPTIMISTIC. Flip likedByMe + likeCount immediately,
//                               fire API, on rejection roll back.
//   reportComment             — fire API; if autoHidden, mark hidden locally so guest
//                               viewers and the reporter lose visibility immediately.

export function useComments(workType, workId) {
  const [topLevel, setTopLevel] = useState([]);
  const [replies, setReplies] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const abortRef = useRef(null);

  const fetchPage = useCallback(async ({ cursor = null, append = false } = {}) => {
    if (!workType || !workId) return;
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(false);
    try {
      const res = await commentsApi.listForWork(
        { workType, workId, cursor },
        { signal: controller.signal }
      );
      const { topLevel: newTopLevel, replies: newReplies, nextCursor: newCursor } = res.data;

      if (append) {
        setTopLevel((prev) => [...prev, ...newTopLevel]);
        setReplies((prev) => [...prev, ...newReplies]);
      } else {
        setTopLevel(newTopLevel);
        setReplies(newReplies);
      }
      setNextCursor(newCursor);
    } catch (err) {
      if (err?.name === 'CanceledError') return;
      if (err?.name === 'SessionExpiredError') return; // global handler picks it up
      setError(true);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [workType, workId]);

  useEffect(() => {
    fetchPage();
    return () => { if (abortRef.current) abortRef.current.abort(); };
  }, [fetchPage]);

  const loadMore = useCallback(() => {
    if (nextCursor) fetchPage({ cursor: nextCursor, append: true });
  }, [nextCursor, fetchPage]);

  const refresh = useCallback(() => fetchPage(), [fetchPage]);

  // ─── Mutators ─────────────────────────────────────────────────────

  const addComment = useCallback(async (body) => {
    const res = await commentsApi.create({ workType, workId, body });
    const created = res.data.comment;
    setTopLevel((prev) => [created, ...prev]);
    return created;
  }, [workType, workId]);

  const addReply = useCallback(async (parentId, body) => {
    const res = await commentsApi.create({ workType, workId, body, parentId });
    const created = res.data.comment;
    setReplies((prev) => [...prev, created]);
    return created;
  }, [workType, workId]);

  const editComment = useCallback(async (id, body) => {
    const res = await commentsApi.update(id, { body });
    const updated = res.data.comment;
    const replaceById = (prev) => prev.map((c) => (c.id === id ? updated : c));
    setTopLevel(replaceById);
    setReplies(replaceById);
    return updated;
  }, []);

  const deleteComment = useCallback(async (id) => {
    const res = await commentsApi.remove(id);
    if (res.status === 200 && res.data?.comment) {
      // Tombstone (parent with replies) — replace in place.
      const tombstone = res.data.comment;
      const replaceById = (prev) => prev.map((c) => (c.id === id ? tombstone : c));
      setTopLevel(replaceById);
      setReplies(replaceById);
      return tombstone;
    }
    // 204 — leaf hard-delete. Remove from arrays.
    const filterOut = (prev) => prev.filter((c) => c.id !== id);
    setTopLevel(filterOut);
    setReplies(filterOut);
    return null;
  }, []);

  const toggleLike = useCallback(async (id) => {
    // Capture pre-state from this render's closure. The previous version
    // tried to capture inside the setState updater callback, but those
    // callbacks don't run synchronously in React 18 — by the next line,
    // the captured vars were still undefined, the spread crashed with a
    // TypeError, and the catch-block rollback set state to undefined,
    // breaking the entire comments list.
    const prevTopLevel = topLevel;
    const prevReplies = replies;

    // Optimistic update — flip likedByMe + likeCount immediately.
    setTopLevel((curr) =>
      curr.map((c) => (c.id === id ? optimisticToggle(c) : c))
    );
    setReplies((curr) =>
      curr.map((c) => (c.id === id ? optimisticToggle(c) : c))
    );

    try {
      const target = [...prevTopLevel, ...prevReplies].find((c) => c.id === id);
      const wasLiked = target?.likedByMe;
      const res = wasLiked
        ? await commentsApi.unlike(id)
        : await commentsApi.like(id);
      // Reconcile with the server's authoritative count (handles concurrent
      // likes from elsewhere).
      const serverState = res.data;
      const reconcile = (prev) =>
        prev.map((c) =>
          c.id === id
            ? { ...c, likedByMe: serverState.liked, likeCount: serverState.likeCount }
            : c
        );
      setTopLevel(reconcile);
      setReplies(reconcile);
    } catch (err) {
      // Roll back to pre-optimistic state.
      setTopLevel(prevTopLevel);
      setReplies(prevReplies);
      throw err;
    }
  }, [topLevel, replies]);

  const reportComment = useCallback(async (id, { reason, note }) => {
    const res = await commentsApi.report(id, { reason, note });
    if (res.data.autoHidden) {
      // Comment crossed threshold. Mark hidden locally so guest viewers
      // (and the reporter, who isn't the owner) lose visibility immediately.
      const markHidden = (prev) => prev.map((c) => (c.id === id ? { ...c, isHidden: true } : c));
      setTopLevel(markHidden);
      setReplies(markHidden);
    }
    return res.data;
  }, []);

  return {
    topLevel,
    replies,
    loading,
    error,
    hasMore: nextCursor !== null,
    loadMore,
    refresh,
    addComment,
    addReply,
    editComment,
    deleteComment,
    toggleLike,
    reportComment,
  };
}

function optimisticToggle(comment) {
  return {
    ...comment,
    likedByMe: !comment.likedByMe,
    likeCount: comment.likedByMe
      ? Math.max(0, comment.likeCount - 1)
      : comment.likeCount + 1,
  };
}
