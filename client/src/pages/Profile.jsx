import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { quotesApi } from '../api/quotes.js';
import Avatar from '../components/ui/Avatar.jsx';
import Button from '../components/ui/Button.jsx';
import Chip from '../components/ui/Chip.jsx';
import ChipType from '../components/ui/ChipType.jsx';
import QuoteModal from '../components/QuoteModal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';

const DETAIL_PATH = {
  movie: (id) => `/movies/${id}`,
  tv: (id) => `/tv/${id}`,
  anime: (id) => `/anime/${id}`,
  book: (id) => `/books/${id}`,
};

function workDetailPath(workType, workId) {
  const build = DETAIL_PATH[workType];
  return build ? build(workId) : null;
}

function workTypeToChip(wt) {
  return wt === 'movie' ? 'film' : wt;
}

function formatAttribution(speaker, context) {
  const parts = [];
  if (speaker) parts.push(speaker);
  if (context) parts.push(context);
  return parts.length ? `— ${parts.join(', ')}` : '';
}

function formatRelativeDate(dateString) {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return null;
  const diffMs = Date.now() - date.getTime();
  const sec = Math.max(0, Math.round(diffMs / 1000));
  const min = Math.round(sec / 60);
  const hour = Math.round(min / 60);
  const day = Math.round(hour / 24);
  const month = Math.round(day / 30);
  const year = Math.round(day / 365);

  if (sec < 60) return 'just now';
  if (min < 60) return `${min} minute${min === 1 ? '' : 's'} ago`;
  if (hour < 24) return `${hour} hour${hour === 1 ? '' : 's'} ago`;
  if (day === 1) return 'yesterday';
  if (day < 30) return `${day} days ago`;
  if (month < 12) return `${month} month${month === 1 ? '' : 's'} ago`;
  return `${year} year${year === 1 ? '' : 's'} ago`;
}

function formatMemberSince(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

function extractErrorMessage(err, fallback) {
  return err?.response?.data?.message ?? err?.response?.data?.error ?? fallback;
}

export default function Profile() {
  const { user } = useAuth();
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [editingQuote, setEditingQuote] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deleteError, setDeleteError] = useState(null);
  // Holds the pending auto-clear for deleteError so a stale timer from a prior
  // failure can't fire and blank out a fresh failure's message.
  const deleteErrorTimerRef = useRef(null);

  const loadQuotes = useCallback(() => {
    setLoading(true);
    setError(false);
    quotesApi
      .listMine({})
      .then((res) => setQuotes(res.data.items ?? []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadQuotes();
  }, [loadQuotes]);

  useEffect(() => {
    return () => {
      if (deleteErrorTimerRef.current) clearTimeout(deleteErrorTimerRef.current);
    };
  }, []);

  function openEditModal(quote) {
    setEditingQuote(quote);
    setShowModal(true);
  }

  function closeModal() {
    setShowModal(false);
    setEditingQuote(null);
  }

  async function handleSave({ text, context, speaker }) {
    if (!editingQuote) return;
    try {
      const res = await quotesApi.update(editingQuote._id, { text, context, speaker });
      const updated = res.data.quote;
      setQuotes((prev) => prev.map((q) => (q._id === updated._id ? updated : q)));
      closeModal();
    } catch (err) {
      console.warn('[profile] quote save failed:', extractErrorMessage(err, 'Could not save the quote.'));
      throw err;
    }
  }

  async function handleConfirmDelete() {
    const id = confirmDeleteId;
    setConfirmDeleteId(null);
    if (deleteErrorTimerRef.current) {
      clearTimeout(deleteErrorTimerRef.current);
      deleteErrorTimerRef.current = null;
    }
    setDeleteError(null);
    try {
      await quotesApi.delete(id);
      setQuotes((prev) => prev.filter((q) => q._id !== id));
    } catch (err) {
      console.warn('[profile] quote delete failed:', extractErrorMessage(err, 'Could not delete the quote.'));
      setDeleteError('Couldn’t remove that quote. Try again.');
      deleteErrorTimerRef.current = setTimeout(() => {
        setDeleteError(null);
        deleteErrorTimerRef.current = null;
      }, 3500);
    }
  }

  const memberSince = formatMemberSince(user?.createdAt);

  return (
    <div className="max-w-[1100px] mx-auto px-5 md:px-8 py-10 md:py-14">
      {/* Identity */}
      <header className="mb-12 flex items-start gap-5 md:gap-6">
        <Avatar
          src={user.avatar}
          initials={user.username}
          alt={user.username}
          size="lg"
        />
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-[26px] text-prose-primary tracking-[-0.01em]">
              {user.username}
            </h1>
            {user.role === 'admin' && <Chip variant="lavender">Admin</Chip>}
          </div>
          <p className="text-[13px] text-prose-tertiary tracking-[0.03em] font-body">
            {user.email}
            {memberSince && (
              <>
                <span className="text-prose-muted mx-2">·</span>
                Member since {memberSince}
              </>
            )}
          </p>
          <div className="flex flex-wrap gap-3 pt-1 text-[13px] font-body">
            <Link
              to="/stats"
              className="text-lavender hover:text-lavender-hover transition-colors duration-200"
            >
              Your tracker →
            </Link>
            <Link
              to="/my-ratings"
              className="text-lavender hover:text-lavender-hover transition-colors duration-200"
            >
              Your ratings →
            </Link>
            <Link
              to={`/year/${new Date().getFullYear()}`}
              className="text-lavender hover:text-lavender-hover transition-colors duration-200"
            >
              Year in review →
            </Link>
            <Link
              to="/settings"
              className="text-lavender hover:text-lavender-hover transition-colors duration-200"
            >
              Settings →
            </Link>
          </div>
        </div>
      </header>

      {/* Favourite quotes aggregation */}
      <section className="space-y-6 max-w-2xl">
        <div>
          <h2 className="font-display italic text-[22px] leading-[1.3] text-prose-primary">
            Favourite quotes
          </h2>
          <p className="text-[13px] text-prose-tertiary tracking-[0.03em] font-body mt-1">
            Lines you've saved across everything.
          </p>
        </div>

        {deleteError && (
          <p className="text-state-danger text-[13px] font-body italic" role="alert">
            {deleteError}
          </p>
        )}

        {loading && (
          <p className="text-prose-tertiary font-body italic text-[14px]">
            Loading your quotes…
          </p>
        )}

        {!loading && error && (
          <div className="space-y-3" role="status" aria-live="polite">
            <p className="text-prose-secondary font-body italic text-[14px]">
              Couldn&rsquo;t load your quotes. Try again in a moment.
            </p>
            <Button variant="secondary" size="sm" onClick={loadQuotes}>
              Try again
            </Button>
          </div>
        )}

        {!loading && !error && quotes.length === 0 && (
          <p className="text-prose-secondary font-body italic text-[14px]">
            No quotes saved yet. They'll appear here as you collect lines from works.
          </p>
        )}

        {!loading && quotes.length > 0 && (
          <ul className="space-y-7">
            {quotes.map((quote) => {
              const path = workDetailPath(quote.workType, quote.workId);
              return (
                <li
                  key={quote._id}
                  className="relative group pl-6 border-l-2 border-lavender"
                >
                  <p className="font-display italic font-light text-[18px] md:text-[22px] leading-[1.4] text-prose-primary whitespace-pre-wrap">
                    {quote.text}
                  </p>
                  {(quote.speaker || quote.context) && (
                    <p className="text-[12px] text-prose-secondary tracking-[0.03em] font-body mt-1.5">
                      {formatAttribution(quote.speaker, quote.context)}
                    </p>
                  )}
                  <p className="text-[12px] text-prose-tertiary font-body mt-2 flex flex-wrap items-center gap-2">
                    <span>From</span>
                    {path ? (
                      <Link
                        to={path}
                        className="text-prose-secondary hover:text-lavender transition-colors duration-200"
                      >
                        {quote.workTitle}
                      </Link>
                    ) : (
                      <span className="text-prose-secondary">{quote.workTitle}</span>
                    )}
                    {quote.workType && <ChipType type={workTypeToChip(quote.workType)} />}
                  </p>
                  {quote.createdAt && formatRelativeDate(quote.createdAt) && (
                    <p className="text-[11px] text-prose-muted font-body mt-1">
                      Saved {formatRelativeDate(quote.createdAt)}
                    </p>
                  )}
                  <div className="absolute top-0 right-0 flex gap-3 text-[11px] font-body opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity duration-200 ease-gentle">
                    <button
                      type="button"
                      onClick={() => openEditModal(quote)}
                      className="text-prose-tertiary hover:text-prose-primary transition-colors duration-200"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(quote._id)}
                      className="text-prose-tertiary hover:text-state-danger transition-colors duration-200"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <QuoteModal
        open={showModal}
        initialQuote={editingQuote}
        onSave={handleSave}
        onClose={closeModal}
        onDelete={
          editingQuote
            ? () => {
                const id = editingQuote._id;
                closeModal();
                setConfirmDeleteId(id);
              }
            : undefined
        }
      />

      <ConfirmDialog
        open={confirmDeleteId !== null}
        title="Delete this quote?"
        message="This can't be undone."
        confirmLabel="Delete"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}
