import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { quotesApi } from '../api/quotes.js';
import { shareApi } from '../api/share.js';
import { shareOrCopy } from '../utils/share.js';
import Button from '../components/ui/Button.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import ChipType from '../components/ui/ChipType.jsx';
import QuoteModal from '../components/QuoteModal.jsx';
import ShareLinkModal from '../components/ShareLinkModal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { relativeTime } from '../utils/relativeTime.js';

// Per-user board of all saved quotes. Backend at /api/quotes/mine
// already supports the workType filter. Masonry via CSS columns —
// honours the natural variation in quote length without truncating
// long ones (option 2's uniform-grid line-clamp would defeat the
// point of saving a paragraph from a book).

const FILTERS = [
  { value: 'all',   label: 'All' },
  { value: 'movie', label: 'Films' },
  { value: 'tv',    label: 'Series' },
  { value: 'anime', label: 'Anime' },
  { value: 'book',  label: 'Books' },
];

// ChipType's enum is film|tv|anime|book — Quote.workType is movie|tv|
// anime|book, so map movie→film at the boundary. Matches Profile's
// existing workTypeToChip helper.
function workTypeToChip(wt) {
  return wt === 'movie' ? 'film' : wt;
}

function detailsPathFor(workType, workId) {
  if (workType === 'tv')    return `/tv/${workId}`;
  if (workType === 'anime') return `/anime/${workId}`;
  if (workType === 'book')  return `/books/${workId}`;
  return `/movies/${workId}`;
}

export default function MyQuotes() {
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState('all');

  const [editingQuote, setEditingQuote] = useState(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [sharingQuote, setSharingQuote] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const abortRef = useRef(null);
  const { showSuccess, showError } = useToast();

  const sharingQuoteUrl = sharingQuote?.shareToken
    ? `${window.location.origin}/share/quote/${sharingQuote.shareToken}`
    : null;

  // ── data fetch ──────────────────────────────────────────────
  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(false);
    const params = filter === 'all' ? {} : { workType: filter };
    quotesApi
      .listMine(params, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        const list = Array.isArray(res.data?.items) ? res.data.items : [];
        setQuotes(list);
      })
      .catch((err) => {
        if (err?.name === 'CanceledError' || err?.name === 'SessionExpiredError') return;
        setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [filter]);

  // ── share-token sync helper (mirrors Profile's pattern) ─────
  function applyQuoteShareToken(quoteId, shareToken) {
    setQuotes((prev) => prev.map((q) => (q._id === quoteId ? { ...q, shareToken } : q)));
    setSharingQuote((prev) => (prev && prev._id === quoteId ? { ...prev, shareToken } : prev));
  }

  // ── handlers ────────────────────────────────────────────────
  function openEditModal(quote) {
    setEditingQuote(quote);
    setEditModalOpen(true);
  }

  function closeEditModal() {
    setEditModalOpen(false);
    setEditingQuote(null);
  }

  async function handleSaveEdit({ text, context, speaker }) {
    if (!editingQuote) return;
    try {
      const res = await quotesApi.update(editingQuote._id, { text, context, speaker });
      const updated = res.data?.quote;
      if (updated) {
        setQuotes((prev) => prev.map((q) => (q._id === updated._id ? updated : q)));
      }
      closeEditModal();
      showSuccess('Quote updated.');
    } catch (err) {
      showError("Couldn't save. Try again.");
      throw err;
    }
  }

  async function handleConfirmDelete() {
    const id = confirmDeleteId;
    if (!id) return;
    setConfirmDeleteId(null);
    setBusyId(id);
    try {
      await quotesApi.delete(id);
      setQuotes((prev) => prev.filter((q) => q._id !== id));
      showSuccess('Quote removed.');
    } catch {
      showError("Couldn't remove. Try again.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleQuickShareQuote(quote) {
    let token = quote.shareToken;
    if (!token) {
      try {
        const res = await shareApi.generateQuote(quote._id);
        token = res.data.token;
        applyQuoteShareToken(quote._id, token);
      } catch {
        showError("Couldn't create the share link. Try again.");
        return;
      }
    }
    const url = `${window.location.origin}/share/quote/${token}`;
    try {
      const result = await shareOrCopy({ title: 'A quote I saved', url });
      if (result === 'copied') showSuccess('Link copied.');
    } catch {
      // user dismissed share sheet — silent
    }
  }

  async function handleGenerateShareLink() {
    if (!sharingQuote) return;
    const res = await shareApi.generateQuote(sharingQuote._id);
    applyQuoteShareToken(sharingQuote._id, res.data.token);
  }

  async function handleRevokeShareLink() {
    if (!sharingQuote) return;
    await shareApi.revokeQuote(sharingQuote._id);
    applyQuoteShareToken(sharingQuote._id, null);
  }

  // ── render ──────────────────────────────────────────────────
  const filterCounts = useMemo(() => {
    // Server returns the filtered list, so counts here only reflect the
    // current view. We don't surface per-filter counts in the chip labels
    // (would need a second always-all fetch); chips are uniform.
    return null;
  }, [quotes, filter]);

  return (
    <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-10 md:py-14 space-y-8">
      <header className="space-y-3">
        <h1 className="font-display text-[28px] md:text-[32px] text-prose-primary tracking-[-0.01em]">
          Favourite quotes
        </h1>
        <p className="text-[14px] md:text-[15px] text-prose-secondary font-body italic leading-relaxed max-w-[640px]">
          Lines worth keeping. Pinned from films, series, anime, and books.
        </p>
      </header>

      {/* Filter chips */}
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => {
          const active = filter === f.value;
          return (
            <button
              key={f.value}
              type="button"
              onClick={() => setFilter(f.value)}
              className={`px-4 py-1.5 rounded-full border-[0.5px] font-body text-[13px] transition-colors duration-200 ${
                active
                  ? 'bg-lavender border-lavender text-bg-base'
                  : 'bg-bg-elevated border-border-subtle text-prose-secondary hover:text-prose-primary'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Body states */}
      {loading && (
        <div className="py-16 flex justify-center">
          <Spinner label="Loading your quotes" />
        </div>
      )}

      {!loading && error && (
        <p className="text-state-danger font-body italic text-[14px] text-center py-12">
          Couldn&rsquo;t load your quotes. Refresh and try again.
        </p>
      )}

      {!loading && !error && quotes.length === 0 && (
        <div className="py-12 md:py-16 text-center space-y-4 max-w-[480px] mx-auto">
          <p className="text-prose-secondary font-body italic text-[14px] leading-relaxed">
            {filter === 'all'
              ? 'No quotes saved yet. Open any film, series, anime, or book and click “Add a favourite quote” to start collecting.'
              : `No quotes from ${FILTERS.find((f) => f.value === filter)?.label.toLowerCase()} yet.`}
          </p>
          {filter === 'all' && (
            <Button as={Link} to="/search" variant="primary" size="md">
              Find something to read or watch &rarr;
            </Button>
          )}
        </div>
      )}

      {/* Masonry board */}
      {!loading && !error && quotes.length > 0 && (
        <div className="columns-1 md:columns-2 lg:columns-3 gap-5 [&>*]:mb-5">
          {quotes.map((quote) => (
            <QuoteCard
              key={quote._id}
              quote={quote}
              busy={busyId === quote._id}
              onEdit={() => openEditModal(quote)}
              onShare={() => handleQuickShareQuote(quote)}
              onShareManage={() => setSharingQuote(quote)}
              onDelete={() => setConfirmDeleteId(quote._id)}
            />
          ))}
        </div>
      )}

      {/* Modals + dialogs */}
      <QuoteModal
        open={editModalOpen}
        initialQuote={editingQuote}
        onSave={handleSaveEdit}
        onClose={closeEditModal}
      />

      <ShareLinkModal
        open={sharingQuote !== null}
        title="Share quote"
        itemLabel="quote"
        url={sharingQuoteUrl}
        onGenerate={handleGenerateShareLink}
        onRevoke={handleRevokeShareLink}
        onClose={() => setSharingQuote(null)}
      />

      <ConfirmDialog
        open={confirmDeleteId !== null}
        title="Remove this quote?"
        message="This can't be undone."
        confirmLabel="Remove"
        cancelLabel="Keep"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}

// ── QuoteCard subcomponent ───────────────────────────────────
function QuoteCard({ quote, busy, onEdit, onShare, onShareManage, onDelete }) {
  const detailsHref = detailsPathFor(quote.workType, quote.workId);
  const attribution = [quote.speaker, quote.context].filter(Boolean).join(' · ');

  return (
    <article className="group break-inside-avoid bg-bg-surface border-[0.5px] border-border-subtle rounded-xl p-5 hover:border-border-muted transition-colors duration-200">
      <blockquote className="font-display italic text-[16px] md:text-[17px] text-prose-primary leading-[1.55] whitespace-pre-wrap break-words">
        &ldquo;{quote.text}&rdquo;
      </blockquote>

      {attribution && (
        <p className="mt-3 text-[12px] text-prose-tertiary font-body">
          &mdash; {attribution}
        </p>
      )}

      <div className="mt-4 pt-4 border-t-[0.5px] border-border-subtle/60 flex items-center justify-between gap-3">
        <Link
          to={detailsHref}
          className="flex items-center gap-2 min-w-0 hover:opacity-80 transition-opacity"
        >
          <ChipType type={workTypeToChip(quote.workType)} />
          <span className="text-[12px] text-prose-secondary font-body truncate">
            {quote.workTitle}
          </span>
        </Link>
        {quote.createdAt && (
          <span className="text-[11px] text-prose-tertiary font-body whitespace-nowrap">
            {relativeTime(quote.createdAt)}
          </span>
        )}
      </div>

      {/* Hover-revealed actions on desktop; always visible on mobile */}
      <div className="mt-3 flex items-center gap-3 text-[12px] text-prose-tertiary font-body opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity duration-200">
        <button
          type="button"
          onClick={onShare}
          disabled={busy}
          className="hover:text-prose-secondary transition-colors disabled:opacity-50"
        >
          Share
        </button>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={onShareManage}
          disabled={busy}
          className="hover:text-prose-secondary transition-colors disabled:opacity-50"
        >
          Manage link
        </button>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={onEdit}
          disabled={busy}
          className="hover:text-prose-secondary transition-colors disabled:opacity-50"
        >
          Edit
        </button>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={onDelete}
          disabled={busy}
          className="hover:text-state-danger transition-colors disabled:opacity-50"
        >
          Delete
        </button>
      </div>
    </article>
  );
}
