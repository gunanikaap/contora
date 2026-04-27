import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { variantsApi } from '../api/variants.js';
import { useToast } from '../components/ui/Toast.jsx';
import Button from '../components/ui/Button.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import ParallelUniverseModal from '../components/ParallelUniverseModal.jsx';
import ReportVariantDialog from '../components/ReportVariantDialog.jsx';
import VariantCard from '../components/VariantCard.jsx';

const PAGE_SIZE = 20;

function authorLinkFor(username) {
  const params = new URLSearchParams({ tab: 'community', author: username });
  return `/parallel?${params.toString()}`;
}

export default function ParallelUniverse() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') === 'community' ? 'community' : 'yours';
  const authorFilter = tab === 'community' ? searchParams.get('author') : null;

  const [variants, setVariants] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const [editingVariant, setEditingVariant] = useState(null);
  const [reportingVariantId, setReportingVariantId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const { showSuccess, showError } = useToast();
  const abortRef = useRef(null);

  const fetchPage = useCallback(
    (pageNum, signal) => {
      if (tab === 'yours') {
        return variantsApi.listMine({ page: pageNum, pageSize: PAGE_SIZE }, { signal });
      }
      return variantsApi.listCommunity(
        { page: pageNum, pageSize: PAGE_SIZE, ...(authorFilter ? { author: authorFilter } : {}) },
        { signal }
      );
    },
    [tab, authorFilter]
  );

  // Reset + fetch page 1 whenever tab or author filter changes.
  useEffect(() => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(false);
    setErrorMessage(null);
    setVariants([]);
    setPage(1);

    fetchPage(1, controller.signal)
      .then((res) => {
        setVariants(res.data?.variants ?? []);
        setHasMore(Boolean(res.data?.hasMore));
      })
      .catch((err) => {
        if (err?.name === 'CanceledError' || err?.name === 'SessionExpiredError') return;
        setError(true);
        const serverMsg =
          err?.response?.data?.errors?.[0]?.msg
          ?? err?.response?.data?.error
          ?? null;
        setErrorMessage(serverMsg);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [fetchPage]);

  function handleTabChange(nextTab) {
    if (nextTab === tab) return;
    const next = new URLSearchParams();
    if (nextTab === 'community') next.set('tab', 'community');
    setSearchParams(next);
  }

  function clearAuthorFilter() {
    const next = new URLSearchParams();
    next.set('tab', 'community');
    setSearchParams(next);
  }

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

  async function handleTogglePrivacy(variant) {
    setBusyId(variant.id);
    try {
      const res = await variantsApi.update(variant.id, { isPublic: !variant.isPublic });
      const updated = res.data?.variant;
      setVariants((prev) => prev.map((v) => (v.id === variant.id ? updated : v)));
    } catch {
      showError('Couldn’t update privacy. Try again.');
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
      await variantsApi.remove(id);
      setVariants((prev) => prev.filter((v) => v.id !== id));
      showSuccess('Variation deleted.');
    } catch {
      showError('Couldn’t delete. Try again.');
    } finally {
      setBusyId(null);
    }
  }

  function handleEditSaved(updated) {
    if (!updated) return;
    if (tab === 'community' && !updated.isPublic) {
      // Variant was edited from public to private while on the community tab —
      // it shouldn't show here anymore. Drop it from the local list.
      setVariants((prev) => prev.filter((v) => v.id !== updated.id));
    } else {
      setVariants((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
    }
  }

  const tabLabelClass = (active) =>
    `pb-2 border-b-2 transition-colors duration-200 font-body text-[14px] ${
      active
        ? 'border-lavender text-prose-primary'
        : 'border-transparent text-prose-secondary hover:text-prose-primary'
    }`;

  const showLoadMore = !loading && !error && hasMore && variants.length > 0;

  return (
    <div className="max-w-[1100px] mx-auto px-5 md:px-8 py-10 md:py-14">
      <header className="mb-8 space-y-3">
        <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium">
          Parallel universe
        </p>
        <h1 className="font-display font-light text-[36px] md:text-[44px] tracking-[-0.01em] text-prose-primary leading-[1.1]">
          Imagine variations
        </h1>
        <p className="font-display italic text-body-l text-prose-secondary max-w-[560px]">
          What if these stories went a different way?
        </p>
      </header>

      <div
        className="flex items-center gap-6 border-b-[0.5px] border-border-subtle mb-8"
        role="tablist"
        aria-label="Variations view"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'yours'}
          onClick={() => handleTabChange('yours')}
          className={tabLabelClass(tab === 'yours')}
        >
          Your variations
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'community'}
          onClick={() => handleTabChange('community')}
          className={tabLabelClass(tab === 'community')}
        >
          Community
        </button>
      </div>

      {tab === 'community' && authorFilter && (
        <div className="mb-6 flex items-center gap-3 flex-wrap">
          <p className="text-[14px] text-prose-secondary font-body">
            Variations by{' '}
            <span className="text-prose-primary">@{authorFilter}</span>
          </p>
          <button
            type="button"
            onClick={clearAuthorFilter}
            className="text-[13px] text-lavender hover:text-lavender-hover font-body transition-colors duration-200"
          >
            Show all →
          </button>
        </div>
      )}

      {loading && (
        <div className="flex justify-center py-16">
          <Spinner label="Loading variations" />
        </div>
      )}

      {!loading && error && (
        <div className="text-center py-16 space-y-3" role="status" aria-live="polite">
          <p className="text-state-danger font-body italic">
            {errorMessage ?? 'Couldn’t load variations. Try again in a moment.'}
          </p>
        </div>
      )}

      {!loading && !error && variants.length === 0 && (
        <div className="py-12 max-w-[520px]">
          {tab === 'yours' && (
            <>
              <p className="text-prose-secondary font-body italic text-[15px]">
                No variations yet. Try imagining one on a film or book you love.
              </p>
              <button
                type="button"
                onClick={() => handleTabChange('community')}
                className="mt-3 text-[13px] text-lavender hover:text-lavender-hover font-body transition-colors duration-200"
              >
                or browse the Community →
              </button>
            </>
          )}
          {tab === 'community' && !authorFilter && (
            <p className="text-prose-secondary font-body italic text-[15px]">
              No community variations yet. Be the first to share one.
            </p>
          )}
          {tab === 'community' && authorFilter && (
            <p className="text-prose-secondary font-body italic text-[15px]">
              No public variations from @{authorFilter} yet.
            </p>
          )}
        </div>
      )}

      {!loading && !error && variants.length > 0 && (
        <ul className="space-y-3">
          {variants.map((variant) => (
            <VariantCard
              key={variant.id}
              variant={variant}
              showWorkLink
              authorLinkBuilder={tab === 'community' ? authorLinkFor : null}
              busy={busyId === variant.id}
              onEdit={variant.isMine ? () => setEditingVariant(variant) : undefined}
              onTogglePrivacy={variant.isMine ? () => handleTogglePrivacy(variant) : undefined}
              onDelete={variant.isMine ? () => setConfirmDeleteId(variant.id) : undefined}
              onReport={
                !variant.isMine && tab === 'community'
                  ? () => setReportingVariantId(variant.id)
                  : undefined
              }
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

      {reportingVariantId && (
        <ReportVariantDialog
          variantId={reportingVariantId}
          onClose={() => setReportingVariantId(null)}
          onReported={({ autoHidden }) => {
            if (autoHidden) {
              // Auto-hidden variants disappear from the community feed.
              setVariants((prev) => prev.filter((v) => v.id !== reportingVariantId));
            }
          }}
        />
      )}

      {editingVariant && (
        <ParallelUniverseModal
          workType={editingVariant.workType}
          workId={editingVariant.workId}
          workTitle={editingVariant.workTitle}
          initialVariant={editingVariant}
          onSaved={handleEditSaved}
          onClose={() => setEditingVariant(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        title="Delete this variation?"
        message="It can’t be undone."
        confirmLabel="Delete"
        cancelLabel="Keep"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}
