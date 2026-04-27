import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../api/admin.js';
import { useToast } from '../components/ui/Toast.jsx';
import Button from '../components/ui/Button.jsx';
import ChipType from '../components/ui/ChipType.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';

const PAGE_SIZE = 20;

const REASON_LABELS = {
  spam: 'Spam or self-promotion',
  offensive: 'Offensive language',
  hateful: 'Hateful content',
  sexual: 'Sexual content',
  other: 'Something else',
};

function workTypeToChip(wt) {
  return wt === 'movie' ? 'film' : wt;
}

function detailPathFor(workType, id) {
  if (workType === 'book')  return `/books/${id}`;
  if (workType === 'anime') return `/anime/${id}`;
  if (workType === 'tv')    return `/tv/${id}`;
  return `/movies/${id}`;
}

function formatTimestamp(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  const diffMs = Date.now() - d.getTime();
  const days = Math.round(diffMs / (1000 * 60 * 60 * 24));
  if (days < 1) {
    const hours = Math.round(diffMs / (1000 * 60 * 60));
    if (hours < 1) return 'just now';
    return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  }
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return d.toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
}

function FlaggedEntry({ variant, busy, onRestore, onRequestDelete }) {
  const workPath = detailPathFor(variant.workType, variant.workId);
  const statusLabel = variant.isHidden ? 'Hidden pending review' : 'Reported';
  const statusClass = variant.isHidden
    ? 'text-state-warning border-state-warning/40 bg-state-warning/10'
    : 'text-prose-secondary border-border-muted bg-bg-elevated';

  return (
    <li className="bg-bg-surface border-[0.5px] border-border-subtle rounded-xl p-5 md:p-6 space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <span
          className={`text-[11px] uppercase tracking-[0.12em] font-body font-medium px-[9px] py-[3px] rounded-full border-[0.5px] ${statusClass}`}
        >
          {statusLabel}
        </span>
        <span className="text-[12px] text-prose-tertiary font-body">
          {variant.reportCount ?? 0} {variant.reportCount === 1 ? 'report' : 'reports'}
        </span>
        <span aria-hidden="true" className="text-prose-muted">·</span>
        <ChipType type={workTypeToChip(variant.workType)} />
        <Link
          to={workPath}
          className="text-[13px] text-prose-secondary hover:text-prose-primary font-body transition-colors duration-200"
        >
          {variant.workTitle}
        </Link>
      </div>

      <p className="font-display italic text-[18px] text-prose-primary leading-tight">
        {variant.prompt}
      </p>

      <p className="text-body text-prose-secondary font-body whitespace-pre-wrap">
        {variant.content}
      </p>

      <p className="text-[12px] text-prose-tertiary font-body">
        by @{variant.author?.username ?? 'unknown'}
        {variant.createdAt && (
          <>
            <span aria-hidden="true" className="mx-2 text-prose-muted">·</span>
            <span>{formatTimestamp(variant.createdAt)}</span>
          </>
        )}
      </p>

      {Array.isArray(variant.reports) && variant.reports.length > 0 && (
        <div className="border-t-[0.5px] border-border-subtle pt-4 space-y-2">
          <p className="text-[12px] text-prose-tertiary uppercase tracking-[0.1em] font-body font-medium">
            Latest reports
          </p>
          <ul className="space-y-2">
            {variant.reports.map((r) => (
              <li key={r.id} className="text-[13px] font-body">
                <p className="text-prose-secondary">
                  <span className="text-prose-primary">@{r.reporter?.username ?? 'unknown'}</span>
                  <span aria-hidden="true" className="mx-2 text-prose-muted">·</span>
                  <span>{REASON_LABELS[r.reason] ?? r.reason}</span>
                  <span aria-hidden="true" className="mx-2 text-prose-muted">·</span>
                  <span className="text-prose-tertiary">{formatTimestamp(r.createdAt)}</span>
                </p>
                {r.note && (
                  <p className="text-[12px] text-prose-tertiary italic mt-1 pl-3 border-l-2 border-border-subtle">
                    {r.note}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center justify-end gap-3 pt-2 border-t-[0.5px] border-border-subtle/60">
        {variant.isHidden && (
          <Button
            variant="secondary"
            size="sm"
            onClick={onRestore}
            disabled={busy}
          >
            Restore
          </Button>
        )}
        <Button
          variant="destructive"
          size="sm"
          onClick={onRequestDelete}
          disabled={busy}
        >
          Delete
        </Button>
      </div>
    </li>
  );
}

export default function AdminFlagged() {
  const [variants, setVariants] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const { showSuccess, showError } = useToast();
  const abortRef = useRef(null);

  const fetchPage = useCallback((pageNum, signal) => {
    return adminApi.listFlaggedVariants({ page: pageNum, pageSize: PAGE_SIZE }, { signal });
  }, []);

  useEffect(() => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(false);
    fetchPage(1, controller.signal)
      .then((res) => {
        setVariants(res.data?.variants ?? []);
        setHasMore(Boolean(res.data?.hasMore));
        setPage(1);
      })
      .catch((err) => {
        if (err?.name === 'CanceledError' || err?.name === 'SessionExpiredError') return;
        setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [fetchPage]);

  async function handleLoadMore() {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const res = await fetchPage(page + 1);
      setVariants((prev) => [...prev, ...(res.data?.variants ?? [])]);
      setPage(page + 1);
      setHasMore(Boolean(res.data?.hasMore));
    } catch {
      showError('Couldn’t load more. Try again.');
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleRestore(variant) {
    setBusyId(variant.id);
    try {
      const res = await adminApi.restoreVariant(variant.id);
      const updated = res.data?.variant;
      setVariants((prev) =>
        prev.map((v) =>
          v.id === variant.id
            ? { ...updated, reports: v.reports }  // preserve report list locally
            : v
        )
      );
      showSuccess('Variation restored.');
    } catch {
      showError('Couldn’t restore. Try again.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!confirmDeleteId) return;
    const id = confirmDeleteId;
    setConfirmDeleteId(null);
    setBusyId(id);
    try {
      await adminApi.deleteVariant(id);
      setVariants((prev) => prev.filter((v) => v.id !== id));
      showSuccess('Variation deleted.');
    } catch {
      showError('Couldn’t delete. Try again.');
    } finally {
      setBusyId(null);
    }
  }

  const showLoadMore = !loading && !error && hasMore && variants.length > 0;

  return (
    <div className="max-w-[1100px] mx-auto px-5 md:px-8 py-10 md:py-14">
      <header className="mb-8 space-y-3">
        <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium">
          Admin
        </p>
        <h1 className="font-display font-light text-[36px] md:text-[44px] tracking-[-0.01em] text-prose-primary leading-[1.1]">
          Flagged variations
        </h1>
        <p className="font-display italic text-body-l text-prose-secondary max-w-[560px]">
          Review variations that have been reported by readers.
        </p>
      </header>

      {loading && (
        <div className="flex justify-center py-16">
          <Spinner label="Loading flagged variations" />
        </div>
      )}

      {!loading && error && (
        <div className="text-center py-16" role="status" aria-live="polite">
          <p className="text-state-danger font-body italic">
            Couldn’t load flagged variations. Try again in a moment.
          </p>
        </div>
      )}

      {!loading && !error && variants.length === 0 && (
        <div className="py-12">
          <p className="text-prose-secondary font-body italic text-[15px]">
            No flagged variations. The archive is calm.
          </p>
        </div>
      )}

      {!loading && !error && variants.length > 0 && (
        <ul className="space-y-4">
          {variants.map((variant) => (
            <FlaggedEntry
              key={variant.id}
              variant={variant}
              busy={busyId === variant.id}
              onRestore={() => handleRestore(variant)}
              onRequestDelete={() => setConfirmDeleteId(variant.id)}
            />
          ))}
        </ul>
      )}

      {showLoadMore && (
        <div className="flex justify-center mt-8">
          <Button
            variant="secondary"
            size="md"
            onClick={handleLoadMore}
            disabled={loadingMore}
          >
            {loadingMore ? 'Loading…' : 'Load more'}
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        title="Delete this variation?"
        message="It will be permanently removed for all readers. This can’t be undone."
        confirmLabel="Delete"
        cancelLabel="Keep"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}
