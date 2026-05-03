import { useEffect, useState } from 'react';
import { feedApi } from '../api/feed.js';
import FeedItem from '../components/FeedItem.jsx';
import Button from '../components/ui/Button.jsx';
import Spinner from '../components/ui/Spinner.jsx';

// Activity feed for the logged-in viewer. Cursor-based load-more — each
// fetch passes the prior response's `nextCursor` to grab the next batch
// older than the boundary timestamp. Server returns `isEmpty: true` when
// the viewer follows nobody; otherwise empty results just mean the
// followees haven't posted in this window.

export default function Feed() {
  const [items, setItems] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [isEmpty, setIsEmpty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    feedApi
      .getFeed()
      .then((res) => {
        if (cancelled) return;
        setItems(res.data?.items ?? []);
        setNextCursor(res.data?.nextCursor ?? null);
        setIsEmpty(Boolean(res.data?.isEmpty));
      })
      .catch((err) => {
        if (cancelled || err?.name === 'CanceledError' || err?.name === 'SessionExpiredError') {
          return;
        }
        setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function loadMore() {
    if (loadingMore || !nextCursor) return;
    setLoadingMore(true);
    try {
      const res = await feedApi.getFeed({ cursor: nextCursor });
      setItems((prev) => [...prev, ...(res.data?.items ?? [])]);
      setNextCursor(res.data?.nextCursor ?? null);
    } catch {
      // Silent — viewer can click again or refresh.
    } finally {
      setLoadingMore(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-[760px] mx-auto px-5 md:px-8 py-10 md:py-14">
        <header className="mb-8">
          <h1 className="font-display text-[28px] md:text-[32px] text-prose-primary tracking-[-0.01em]">
            Feed
          </h1>
        </header>
        <div className="py-20 flex justify-center">
          <Spinner label="Loading feed" />
        </div>
      </div>
    );
  }

  // Empty state: server-flagged (no followees) OR no items returned on
  // the first page. Same copy for both — the viewer's action ("follow
  // some people") is what fixes either case.
  const showEmpty = !error && (isEmpty || items.length === 0);

  return (
    <div className="max-w-[760px] mx-auto px-5 md:px-8 py-10 md:py-14 space-y-8">
      <header>
        <h1 className="font-display text-[28px] md:text-[32px] text-prose-primary tracking-[-0.01em]">
          Feed
        </h1>
        <p className="text-[14px] text-prose-secondary font-body italic mt-1">
          Recent activity from people you follow.
        </p>
      </header>

      {error && (
        <p className="text-[13px] text-state-danger font-body italic" role="status">
          Couldn&rsquo;t load feed. Try again in a moment.
        </p>
      )}

      {showEmpty && (
        <div className="py-16 text-center max-w-[480px] mx-auto">
          <p className="text-prose-secondary font-body italic text-[14px] leading-relaxed">
            Your feed is quiet — follow some people to see their ratings and
            variations here.
          </p>
        </div>
      )}

      {!error && items.length > 0 && (
        <>
          <div className="space-y-8">
            {items.map((item) => (
              <FeedItem key={`${item._feedType}-${item._id}`} item={item} />
            ))}
          </div>

          {nextCursor && (
            <div className="flex justify-center pt-2">
              <Button
                variant="secondary"
                size="md"
                onClick={loadMore}
                disabled={loadingMore}
              >
                {loadingMore ? 'Loading…' : 'Load more'}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
