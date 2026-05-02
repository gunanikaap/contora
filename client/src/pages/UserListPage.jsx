import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { usersApi } from '../api/users.js';
import Button from '../components/ui/Button.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import UserRow from '../components/UserRow.jsx';
import { relativeTime } from '../utils/relativeTime.js';

const PAGE_SIZE = 50;

const COPY = {
  followers: {
    title: 'Followers',
    subtitle: (username) => `People who follow @${username}.`,
    empty: 'No followers yet.',
    fetcher: 'getFollowers',
  },
  following: {
    title: 'Following',
    subtitle: (username) => `People @${username} follows.`,
    empty: 'Not following anyone yet.',
    fetcher: 'getFollowing',
  },
};

export default function UserListPage({ mode }) {
  // mode: 'followers' | 'following' — passed in via the route declaration.
  const { username } = useParams();
  const copy = COPY[mode];

  const [users, setUsers] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const abortRef = useRef(null);

  // Initial fetch + reset on username/mode change.
  useEffect(() => {
    if (!username || !copy) return undefined;
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setNotFound(false);
    setUsers([]);
    setPage(1);

    usersApi[copy.fetcher](username, { page: 1, pageSize: PAGE_SIZE }, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        setUsers(res.data?.users ?? []);
        setTotal(res.data?.total ?? 0);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err?.name === 'CanceledError' || err?.name === 'SessionExpiredError') return;
        setNotFound(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [username, mode, copy]);

  async function loadMore() {
    if (loadingMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const res = await usersApi[copy.fetcher](username, { page: nextPage, pageSize: PAGE_SIZE });
      const incoming = res.data?.users ?? [];
      setUsers((prev) => [...prev, ...incoming]);
      setPage(nextPage);
    } catch {
      // Silent — viewer can click again or refresh.
    } finally {
      setLoadingMore(false);
    }
  }

  const hasMore = users.length < total;

  if (notFound) {
    return (
      <div className="max-w-[760px] mx-auto px-5 md:px-8 py-10 md:py-14">
        <div className="py-20 text-center max-w-[480px] mx-auto space-y-3">
          <h1 className="font-display text-[24px] text-prose-primary">Profile not found</h1>
          <Link
            to="/"
            className="inline-block text-lavender hover:text-lavender-hover transition-colors duration-200 font-body text-[14px]"
          >
            Back to CineVerse →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[760px] mx-auto px-5 md:px-8 py-10 md:py-14 space-y-8">
      <header className="space-y-2">
        <Link
          to={`/users/${username}`}
          className="inline-flex items-center gap-1 text-[13px] text-prose-tertiary hover:text-prose-secondary font-body transition-colors duration-200"
        >
          ← Back to @{username}
        </Link>
        <h1 className="font-display text-[28px] md:text-[32px] text-prose-primary tracking-[-0.01em]">
          {copy.title}
          {!loading && total > 0 && (
            <span className="text-prose-tertiary font-body text-[16px] ml-2 font-normal">
              ({total})
            </span>
          )}
        </h1>
        <p className="text-[14px] text-prose-secondary font-body italic">
          {copy.subtitle(username)}
        </p>
      </header>

      {loading && (
        <div className="py-12 flex justify-center">
          <Spinner label="Loading" />
        </div>
      )}

      {!loading && users.length === 0 && (
        <p className="text-prose-tertiary font-body italic text-[14px] py-12 text-center">
          {copy.empty}
        </p>
      )}

      {!loading && users.length > 0 && (
        <ul className="space-y-3">
          {users.map((u) => (
            <UserRow
              key={u.id}
              user={u}
              meta={u.followedAt ? relativeTime(u.followedAt) : null}
            />
          ))}
        </ul>
      )}

      {!loading && hasMore && (
        <div className="flex justify-center pt-2">
          <Button
            variant="secondary"
            size="md"
            onClick={loadMore}
            disabled={loadingMore}
          >
            {loadingMore ? 'Loading…' : `Load more (${total - users.length} left)`}
          </Button>
        </div>
      )}
    </div>
  );
}
