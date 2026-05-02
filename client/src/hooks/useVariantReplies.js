import { useCallback, useEffect, useRef, useState } from 'react';
import { variantRepliesApi } from '../api/variantReplies.js';

const PAGE_SIZE = 20;

// Mirrors useComments with the cuts:
//   - flat list (no topLevel/replies split — single-level threading)
//   - no addReply nested under top-level (replies parent on the variant
//     directly, not on another reply)
//   - no editReply (server has no edit endpoint)
//   - no toggleLike (no like model)
//
// addReply waits for the server response and appends the returned wire
// format. Not optimistic — so the React-18 setState-callback closure trap
// the Comments hook documents at lines 124-165 doesn't apply here.
//
// `enabled` lets the consumer (VariantCard) gate the fetch so collapsed
// cards on a long hub feed don't all eagerly fan out reply requests on
// mount. Fetch fires only when the user expands the section.

export function useVariantReplies(variantId, { enabled = true } = {}) {
  const [replies, setReplies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const abortRef = useRef(null);

  const fetchPage = useCallback(async (pageNum, { append = false } = {}) => {
    if (!variantId) return;
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(false);
    try {
      const res = await variantRepliesApi.list(variantId, {
        page: pageNum,
        pageSize: PAGE_SIZE,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      const incoming = Array.isArray(res.data?.replies) ? res.data.replies : [];
      const total = res.data?.total ?? 0;
      setReplies((prev) => (append ? [...prev, ...incoming] : incoming));
      setHasMore(pageNum * PAGE_SIZE < total);
      setPage(pageNum);
    } catch (err) {
      if (err?.name === 'CanceledError' || err?.name === 'SessionExpiredError') return;
      setError(true);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [variantId]);

  useEffect(() => {
    if (!enabled || !variantId) return undefined;
    fetchPage(1);
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [variantId, enabled, fetchPage]);

  const refresh = useCallback(() => fetchPage(1), [fetchPage]);

  const loadMore = useCallback(() => {
    if (loading || !hasMore) return;
    fetchPage(page + 1, { append: true });
  }, [loading, hasMore, page, fetchPage]);

  const addReply = useCallback(async (body) => {
    const res = await variantRepliesApi.create(variantId, { body });
    const created = res.data?.reply;
    if (created) {
      // Backend returns oldest-first; append the new reply chronologically.
      setReplies((prev) => [...prev, created]);
    }
    return created;
  }, [variantId]);

  const deleteReply = useCallback(async (replyId) => {
    await variantRepliesApi.remove(replyId);
    setReplies((prev) => prev.filter((r) => r.id !== replyId));
  }, []);

  const reportReply = useCallback(async (replyId, { reason, note }) => {
    const res = await variantRepliesApi.report(replyId, { reason, note });
    const autoHidden = res.data?.autoHidden ?? false;
    if (autoHidden) {
      // Mark hidden locally so the reporter sees the immediate effect —
      // the server's visibility filter would also drop it from a refetch.
      setReplies((prev) =>
        prev.map((r) => (r.id === replyId ? { ...r, isHidden: true } : r))
      );
    }
    return { autoHidden };
  }, []);

  return {
    replies,
    loading,
    error,
    hasMore,
    loadMore,
    refresh,
    addReply,
    deleteReply,
    reportReply,
  };
}
