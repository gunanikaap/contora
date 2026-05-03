import { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { feedApi } from '../api/feed.js';
import { usersApi } from '../api/users.js';
import FeedItem from '../components/FeedItem.jsx';
import UserRow from '../components/UserRow.jsx';
import Button from '../components/ui/Button.jsx';
import Spinner from '../components/ui/Spinner.jsx';

// Activity feed for the logged-in viewer. Cursor-based load-more — each
// fetch passes the prior response's `nextCursor` to grab the next batch
// older than the boundary timestamp. Server returns `isEmpty: true` when
// the viewer follows nobody; otherwise empty results just mean the
// followees haven't posted in this window.
//
// Empty state embeds an inline people-search so a fresh viewer can find
// folks to follow without leaving the page. Debounced 300ms with a
// 2-char minimum to keep request volume sane on rapid typing.

const SEARCH_DEBOUNCE_MS = 300;
const SEARCH_MIN_CHARS = 2;

export default function Feed() {
  const [items, setItems] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [isEmpty, setIsEmpty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);

  // Inline-search state. Only consulted by the empty state, but lives at
  // the top level so a successful follow can call loadFeed without
  // remounting an embedded child.
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [searched, setSearched] = useState(false);
  // Per-session record of who the viewer has followed via this surface.
  // Used to flip each result's button to "Following" without an extra
  // backend lookup per result. Resets on page reload — acceptable for
  // a transient empty-state interaction.
  const [followedInSession, setFollowedInSession] = useState(() => new Set());

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await feedApi.getFeed();
      setItems(res.data?.items ?? []);
      setNextCursor(res.data?.nextCursor ?? null);
      setIsEmpty(Boolean(res.data?.isEmpty));
    } catch (err) {
      if (err?.name === 'CanceledError' || err?.name === 'SessionExpiredError') return;
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  // Debounced search. Inline pattern — single consumer, no shared hook.
  // <2 chars clears results without firing; otherwise wait 300ms after
  // the last keystroke, then fetch. Cleanup cancels the pending timer
  // so a fast typist doesn't fan out a request per character.
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < SEARCH_MIN_CHARS) {
      setSearchResults([]);
      setSearched(false);
      setSearchError(false);
      return undefined;
    }
    const handle = setTimeout(async () => {
      setSearchLoading(true);
      setSearchError(false);
      try {
        const res = await usersApi.searchUsers(q);
        setSearchResults(res.data?.users ?? []);
        setSearched(true);
      } catch {
        setSearchError(true);
      } finally {
        setSearchLoading(false);
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [searchQuery]);

  function handleFollowChange(userId, nextIsFollowing) {
    setFollowedInSession((prev) => {
      const next = new Set(prev);
      if (nextIsFollowing) next.add(userId);
      else next.delete(userId);
      return next;
    });
    // Refetch only on follow — the new followee may have activity worth
    // surfacing, which would lift the page out of the empty state. On
    // unfollow there's nothing new to show; we'd just be re-running the
    // same query for no reason.
    if (nextIsFollowing) {
      loadFeed();
    }
  }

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
        <div className="py-12 max-w-[480px] mx-auto space-y-6">
          <p className="text-prose-secondary font-body italic text-[14px] leading-relaxed text-center">
            Your feed is quiet — follow some people to see their ratings and
            variations here.
          </p>

          <div className="space-y-3">
            <div className="relative">
              <Search
                size={16}
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-prose-tertiary pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search for people to follow…"
                aria-label="Search users"
                className="w-full bg-bg-elevated border-[0.5px] border-border-subtle rounded-lg pl-10 pr-4 py-3 text-[14px] text-prose-primary placeholder:text-prose-tertiary focus:outline-none focus:border-lavender transition-colors duration-200"
              />
            </div>

            {searchLoading && (
              <p className="text-[12px] text-prose-tertiary font-body italic px-2">
                Searching…
              </p>
            )}

            {searchError && (
              <p className="text-[13px] text-state-danger font-body italic px-2">
                Couldn&rsquo;t search right now.
              </p>
            )}

            {!searchLoading && !searchError && searchResults.length > 0 && (
              <ul className="space-y-3">
                {searchResults.map((u) => (
                  <UserRow
                    key={u._id}
                    user={u}
                    bio={u.bio}
                    showFollow
                    isFollowing={followedInSession.has(u._id)}
                    onFollowChange={(next) => handleFollowChange(u._id, next)}
                  />
                ))}
              </ul>
            )}

            {!searchLoading
              && !searchError
              && searched
              && searchResults.length === 0
              && searchQuery.trim().length >= SEARCH_MIN_CHARS && (
              <p className="text-[13px] text-prose-tertiary font-body italic px-2 text-center">
                No users found for &ldquo;{searchQuery.trim()}&rdquo;.
              </p>
            )}
          </div>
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
