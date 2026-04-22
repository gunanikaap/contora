import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { quotesApi } from '../api/quotes.js';
import QuoteModal from '../components/QuoteModal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { TYPE_PILL, TYPE_LABEL } from '../utils/typeColors.js';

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

function formatAttribution(speaker, context) {
  const parts = [];
  if (speaker) parts.push(speaker);
  if (context) parts.push(context);
  return parts.length ? `— ${parts.join(', ')}` : '';
}

function formatRelativeDate(dateString) {
  const date = new Date(dateString);
  const diffMs = Date.now() - date.getTime();
  const sec = Math.round(diffMs / 1000);
  const min = Math.round(sec / 60);
  const hour = Math.round(min / 60);
  const day = Math.round(hour / 24);

  if (sec < 60) return 'Just now';
  if (min < 60) return `${min} minute${min === 1 ? '' : 's'} ago`;
  if (hour < 24) return `${hour} hour${hour === 1 ? '' : 's'} ago`;
  if (day === 1) return 'Yesterday';
  if (day < 7) return `${day} days ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function extractErrorMessage(err, fallback) {
  return err?.response?.data?.message ?? err?.response?.data?.error ?? fallback;
}

export default function Profile() {
  const { user } = useAuth();
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editingQuote, setEditingQuote] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    quotesApi
      .listMine({})
      .then((res) => {
        if (cancelled) return;
        setQuotes(res.data.items ?? []);
      })
      .catch(() => {
        if (cancelled) return;
        setError('Couldn’t load quotes. Try refreshing.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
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
      setError(extractErrorMessage(err, 'Could not save the quote.'));
      throw err;
    }
  }

  async function handleConfirmDelete() {
    const id = confirmDeleteId;
    setConfirmDeleteId(null);
    try {
      await quotesApi.delete(id);
      setQuotes((prev) => prev.filter((q) => q._id !== id));
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not delete the quote.'));
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-screen-xl mx-auto px-4 py-8 space-y-10">
        {/* User card — kept at its existing compact width, top-left of the widened container. */}
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-8 w-full max-w-sm space-y-4">
          <div className="flex items-center gap-4">
            {user.avatar ? (
              <img src={user.avatar} alt={user.username} className="w-14 h-14 rounded-full" />
            ) : (
              <div className="w-14 h-14 rounded-full bg-indigo-700 flex items-center justify-center text-xl font-bold">
                {user.username[0].toUpperCase()}
              </div>
            )}
            <div>
              <p className="font-semibold text-lg">{user.username}</p>
              <span
                className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                  user.role === 'admin'
                    ? 'bg-indigo-700 text-indigo-200'
                    : 'bg-gray-700 text-gray-300'
                }`}
              >
                {user.role}
              </span>
            </div>
          </div>

          <div className="space-y-2 text-sm text-gray-400">
            <div className="flex justify-between">
              <span>Email</span>
              <span className="text-gray-200">{user.email}</span>
            </div>
            <div className="flex justify-between">
              <span>Member since</span>
              <span className="text-gray-200">
                {new Date(user.createdAt).toLocaleDateString()}
              </span>
            </div>
          </div>
        </div>

        {/* Favorite quotes */}
        <section className="max-w-3xl space-y-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-semibold">Favorite quotes</h2>
            <p className="text-sm text-gray-400">
              Lines you&rsquo;ve saved from works you&rsquo;ve watched and read
            </p>
          </div>

          {loading && <p className="text-sm text-gray-500">Loading your quotes&hellip;</p>}

          {!loading && error && (
            <p className="text-sm text-red-400 bg-red-950/40 border border-red-900/50 rounded px-3 py-2">
              {error}
            </p>
          )}

          {!loading && !error && quotes.length === 0 && (
            <p className="text-sm text-gray-500 italic">
              No quotes saved yet. When you add quotes from a movie, show, anime, or book,
              they&rsquo;ll appear here.
            </p>
          )}

          {!loading && quotes.length > 0 && (
            <ul className="space-y-3">
              {quotes.map((quote) => {
                const path = workDetailPath(quote.workType, quote.workId);
                const label = TYPE_LABEL[quote.workType];
                const pill = TYPE_PILL[quote.workType];
                const isKnownType = Boolean(path && label && pill);

                return (
                  <li
                    key={quote._id}
                    className="relative bg-gray-900 border border-gray-800 rounded-lg p-4 pr-24 space-y-2"
                  >
                    <span
                      className="absolute top-3 right-3 text-xs text-gray-500"
                      title={new Date(quote.createdAt).toLocaleString()}
                    >
                      {formatRelativeDate(quote.createdAt)}
                    </span>

                    <blockquote className="text-gray-200 italic leading-relaxed whitespace-pre-wrap">
                      &ldquo;{quote.text}&rdquo;
                    </blockquote>

                    {(quote.speaker || quote.context) && (
                      <p className="text-xs text-gray-500">
                        {formatAttribution(quote.speaker, quote.context)}
                      </p>
                    )}

                    <p className="text-sm text-gray-400 flex flex-wrap items-center gap-2">
                      <span>From</span>
                      {isKnownType ? (
                        <>
                          <Link
                            to={path}
                            className="text-indigo-400 hover:text-indigo-300 font-medium"
                          >
                            {quote.workTitle}
                          </Link>
                          <span className={pill}>{label}</span>
                        </>
                      ) : (
                        <>
                          <span className="text-gray-300 font-medium">{quote.workTitle}</span>
                          <span className="text-xs text-gray-500">Unknown work type</span>
                        </>
                      )}
                    </p>

                    <div className="flex gap-3 pt-1">
                      <button
                        onClick={() => openEditModal(quote)}
                        className="text-xs text-gray-400 hover:text-indigo-300 transition-colors"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(quote._id)}
                        className="text-xs text-gray-400 hover:text-red-400 transition-colors"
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
      </div>

      <QuoteModal
        open={showModal}
        initialQuote={editingQuote}
        onSave={handleSave}
        onClose={closeModal}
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
