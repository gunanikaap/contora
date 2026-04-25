import { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth.js';
import { quotesApi } from '../api/quotes.js';
import { shareApi } from '../api/share.js';
import { shareOrCopy } from '../utils/share.js';
import QuoteModal from './QuoteModal.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import ShareLinkModal from './ShareLinkModal.jsx';
import Button from './ui/Button.jsx';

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
  const [sharingQuote, setSharingQuote] = useState(null);

  const sharingQuoteUrl = sharingQuote?.shareToken
    ? `${window.location.origin}/share/quote/${sharingQuote.shareToken}`
    : null;

  function applyShareTokenLocally(quoteId, shareToken) {
    setQuotes((prev) => prev.map((q) => (q._id === quoteId ? { ...q, shareToken } : q)));
    setSharingQuote((prev) => (prev && prev._id === quoteId ? { ...prev, shareToken } : prev));
  }

  async function handleQuickShare(quote) {
    let token = quote.shareToken;
    if (!token) {
      const res = await shareApi.generateQuote(quote._id);
      token = res.data.token;
      applyShareTokenLocally(quote._id, token);
    }
    const url = `${window.location.origin}/share/quote/${token}`;
    try {
      await shareOrCopy({ title: 'A quote I saved', url });
    } catch {
      // ignore
    }
  }

  async function handleGenerateQuoteShare() {
    if (!sharingQuote) return;
    const res = await shareApi.generateQuote(sharingQuote._id);
    applyShareTokenLocally(sharingQuote._id, res.data.token);
  }

  async function handleRevokeQuoteShare() {
    if (!sharingQuote) return;
    await shareApi.revokeQuote(sharingQuote._id);
    applyShareTokenLocally(sharingQuote._id, null);
  }

  useEffect(() => {
    if (!user || !workType || !workId) return undefined;
    // Replaces the previous `cancelled` boolean — AbortController does the
    // same setState-after-unmount guard plus actually cancels the outbound
    // request when the user navigates between works.
    const controller = new AbortController();
    setError(null);
    quotesApi
      .listMine(
        { workType, workId: String(workId) },
        { signal: controller.signal }
      )
      .then((res) => {
        setQuotes(res.data.items ?? []);
      })
      .catch((err) => {
        if (err.name === 'CanceledError') return;
        setError(extractErrorMessage(err, 'Could not load your quotes.'));
      });
    return () => {
      controller.abort();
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
    <div className="space-y-5 max-w-2xl">
      <h3 className="font-display italic text-[22px] leading-[1.3] text-prose-primary">
        Favourite quotes
      </h3>

      {error && (
        <p className="text-[13px] text-state-danger font-body">{error}</p>
      )}

      {quotes.length === 0 ? (
        <p className="text-[14px] italic text-prose-secondary font-body">
          No quotes saved yet.
        </p>
      ) : (
        <ul className="space-y-7">
          {quotes.map((quote) => (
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
              <div className="absolute top-0 right-0 flex gap-3 text-[11px] font-body opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity duration-200 ease-gentle">
                <button
                  type="button"
                  onClick={() => handleQuickShare(quote)}
                  className="text-prose-tertiary hover:text-prose-primary transition-colors duration-200"
                >
                  Share
                </button>
                <button
                  type="button"
                  onClick={() => setSharingQuote(quote)}
                  className="text-prose-tertiary hover:text-prose-primary transition-colors duration-200"
                >
                  Manage
                </button>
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
          ))}
        </ul>
      )}

      <Button variant="secondary" size="sm" onClick={openAddModal}>
        Add a favourite quote
      </Button>

      <ShareLinkModal
        open={sharingQuote !== null}
        title="Share quote"
        itemLabel="quote"
        url={sharingQuoteUrl}
        onGenerate={handleGenerateQuoteShare}
        onRevoke={handleRevokeQuoteShare}
        onClose={() => setSharingQuote(null)}
      />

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
