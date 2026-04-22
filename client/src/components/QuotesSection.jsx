import { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth.js';
import { quotesApi } from '../api/quotes.js';
import QuoteModal from './QuoteModal.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';

function formatAttribution(speaker, context) {
  const parts = [];
  if (speaker) parts.push(speaker);
  if (context) parts.push(context);
  return parts.length ? `— ${parts.join(', ')}` : '';
}

function extractErrorMessage(err, fallback) {
  return (
    err?.response?.data?.message ??
    err?.response?.data?.error ??
    fallback
  );
}

export default function QuotesSection({ workType, workId }) {
  const { user } = useAuth();
  const [quotes, setQuotes] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingQuote, setEditingQuote] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!user || !workType || !workId) return undefined;
    let cancelled = false;
    setError(null);
    quotesApi
      .listMine({ workType, workId: String(workId) })
      .then((res) => {
        if (cancelled) return;
        setQuotes(res.data.items ?? []);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(extractErrorMessage(err, 'Could not load your quotes.'));
      });
    return () => {
      cancelled = true;
    };
  }, [user, workType, workId]);

  if (!user) return null;

  function openAddModal() {
    setEditingQuote(null);
    setError(null);
    setShowModal(true);
  }

  function openEditModal(quote) {
    setEditingQuote(quote);
    setError(null);
    setShowModal(true);
  }

  function closeModal() {
    setShowModal(false);
    setEditingQuote(null);
  }

  async function handleSave({ text, context, speaker }) {
    setError(null);
    try {
      if (editingQuote) {
        const res = await quotesApi.update(editingQuote._id, { text, context, speaker });
        const updated = res.data.quote;
        setQuotes((prev) => prev.map((q) => (q._id === updated._id ? updated : q)));
      } else {
        const res = await quotesApi.create({
          workType,
          workId: String(workId),
          text,
          context,
          speaker,
        });
        const created = res.data.quote;
        setQuotes((prev) => [created, ...prev]);
      }
      closeModal();
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not save the quote.'));
      // Re-throw so QuoteModal catches and keeps itself open with the typed text.
      throw err;
    }
  }

  async function handleConfirmDelete() {
    const id = confirmDeleteId;
    setConfirmDeleteId(null);
    setError(null);
    try {
      await quotesApi.delete(id);
      setQuotes((prev) => prev.filter((q) => q._id !== id));
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not delete the quote.'));
    }
  }

  return (
    <div className="mt-8 max-w-xl space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Your quotes</h2>
        <button
          onClick={openAddModal}
          className="text-sm bg-indigo-700 hover:bg-indigo-600 text-white font-medium px-3 py-1.5 rounded transition-colors"
        >
          + Add a quote
        </button>
      </div>

      {error && (
        <p className="text-sm text-red-400 bg-red-950/40 border border-red-900/50 rounded px-3 py-2">
          {error}
        </p>
      )}

      {quotes.length === 0 ? (
        <p className="text-sm text-gray-500 italic">
          No quotes saved yet. Save your favorite lines.
        </p>
      ) : (
        <ul className="space-y-3">
          {quotes.map((quote) => (
            <li
              key={quote._id}
              className="bg-gray-900 border border-gray-800 rounded-lg p-4 space-y-2"
            >
              <blockquote className="text-gray-200 italic leading-relaxed whitespace-pre-wrap">
                “{quote.text}”
              </blockquote>
              {(quote.speaker || quote.context) && (
                <p className="text-xs text-gray-500">
                  {formatAttribution(quote.speaker, quote.context)}
                </p>
              )}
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
          ))}
        </ul>
      )}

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
