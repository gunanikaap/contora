import { useState } from 'react';
import { Link } from 'react-router-dom';
import ChipType from './ui/ChipType.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useVariantReplies } from '../hooks/useVariantReplies.js';
import VariantReplyComposer from './variants/VariantReplyComposer.jsx';
import VariantReplyCard from './variants/VariantReplyCard.jsx';

const CONTENT_LINE_LIMIT = 4;

function workTypeToChip(wt) {
  return wt === 'movie' ? 'film' : wt;
}

function detailPathFor(workType, id) {
  if (workType === 'book')  return `/books/${id}`;
  if (workType === 'anime') return `/anime/${id}`;
  if (workType === 'tv')    return `/tv/${id}`;
  return `/movies/${id}`;
}

// Relative for under a week, absolute month-day for older. Same shape used
// across the modal (which always shows recent-first lists for one work) and
// the hub feeds (which can include items from months ago).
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

export default function VariantCard({
  variant,
  showWorkLink = false,
  authorLinkBuilder = null,
  busy = false,
  onEdit,
  onTogglePrivacy,
  onDelete,
  onReport,
}) {
  const [expanded, setExpanded] = useState(false);
  const lineCount = (variant.content.match(/\n/g)?.length ?? 0) + 1;
  const looksLong = variant.content.length > 280 || lineCount > CONTENT_LINE_LIMIT;
  const showToggle = looksLong;

  // Reply section — collapsed by default. Lazy fetch via the `enabled`
  // gate on the hook: a long hub feed of variants doesn't fan out reply
  // requests for every card on mount, only for the ones the user
  // actually expands.
  const { user } = useAuth();
  const [repliesOpen, setRepliesOpen] = useState(false);
  const [composerBusy, setComposerBusy] = useState(false);
  const {
    replies,
    loading: repliesLoading,
    error: repliesError,
    hasMore: repliesHasMore,
    loadMore: loadMoreReplies,
    addReply,
    deleteReply,
    reportReply,
  } = useVariantReplies(variant.id, { enabled: repliesOpen });

  const authorUsername = variant.author?.username ?? null;
  const authorHref =
    authorLinkBuilder && authorUsername ? authorLinkBuilder(authorUsername) : null;
  const showReport = !variant.isMine && Boolean(onReport);
  const showHiddenBanner = variant.isMine && variant.isHidden;

  let attribution;
  if (variant.isMine) {
    attribution = 'by you';
  } else if (authorHref && authorUsername) {
    attribution = (
      <>
        by{' '}
        <Link
          to={authorHref}
          className="text-prose-secondary hover:text-prose-primary transition-colors duration-200"
        >
          @{authorUsername}
        </Link>
      </>
    );
  } else {
    attribution = `by @${authorUsername ?? 'someone'}`;
  }

  const workPath = showWorkLink ? detailPathFor(variant.workType, variant.workId) : null;
  const showOwnerActions = variant.isMine && (onEdit || onTogglePrivacy || onDelete);

  return (
    <li className="bg-bg-elevated border-[0.5px] border-border-subtle rounded-xl p-5 space-y-3">
      {showHiddenBanner && (
        <p
          role="status"
          className="text-[12px] text-state-warning font-body italic bg-state-warning/10 border-[0.5px] border-state-warning/30 rounded-md px-3 py-2"
        >
          This variation has been hidden pending review.
        </p>
      )}
      {showWorkLink && (
        <div className="flex items-center gap-3 flex-wrap">
          <ChipType type={workTypeToChip(variant.workType)} />
          {workPath ? (
            <Link
              to={workPath}
              className="text-[13px] text-prose-secondary hover:text-prose-primary font-body transition-colors duration-200"
            >
              {variant.workTitle}
            </Link>
          ) : (
            <span className="text-[13px] text-prose-secondary font-body">
              {variant.workTitle}
            </span>
          )}
        </div>
      )}
      <p className="font-display italic text-[16px] text-prose-primary leading-tight">
        {variant.prompt}
      </p>
      <p
        className={`text-body text-prose-secondary font-body whitespace-pre-wrap ${
          expanded || !showToggle ? '' : 'line-clamp-4'
        }`}
      >
        {variant.content}
      </p>
      {showToggle && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="text-[12px] text-lavender hover:text-lavender-hover font-body transition-colors duration-200"
        >
          {expanded ? 'Show less' : 'Read more'}
        </button>
      )}

      {/* ── Reply section ───────────────────────────────────────────
          Reply count is accurate only after expansion (lazy load — the
          enabled gate on useVariantReplies prevents N parallel reply
          requests on a hub-feed mount). A future session may extend the
          variant list response with reply_count to render an accurate
          collapsed-state count; deferring for now since the cost is a
          one-time-per-card 200ms delay on first expand. */}
      <div className="pt-2 border-t-[0.5px] border-border-subtle/40">
        <button
          type="button"
          onClick={() => setRepliesOpen((v) => !v)}
          className="text-[12px] text-prose-tertiary hover:text-prose-secondary font-body transition-colors duration-200"
        >
          {repliesOpen
            ? 'Hide replies'
            : (replies.length === 0
              ? 'Be the first to reply'
              : `${replies.length}${repliesHasMore ? '+' : ''} ${replies.length === 1 ? 'reply' : 'replies'}`)}
        </button>

        {repliesOpen && (
          <div className="mt-3 space-y-4">
            {repliesLoading && replies.length === 0 && (
              <p className="text-[12px] text-prose-muted italic font-body">Loading replies&hellip;</p>
            )}
            {repliesError && (
              <p className="text-[12px] text-state-danger italic font-body">
                Couldn&rsquo;t load replies.{' '}
                <button
                  type="button"
                  onClick={() => setRepliesOpen(false)}
                  className="underline hover:text-state-danger/80"
                >
                  Close
                </button>
              </p>
            )}

            {replies.length > 0 && (
              <ul className="space-y-0">
                {replies.map((reply) => (
                  <VariantReplyCard
                    key={reply.id}
                    reply={reply}
                    currentUser={user}
                    onDelete={deleteReply}
                    onReport={reportReply}
                  />
                ))}
              </ul>
            )}

            {repliesHasMore && (
              <button
                type="button"
                onClick={loadMoreReplies}
                disabled={repliesLoading}
                className="text-[12px] text-prose-tertiary hover:text-prose-secondary font-body disabled:opacity-50"
              >
                {repliesLoading ? 'Loading…' : 'Load more'}
              </button>
            )}

            {user && !repliesError && (
              <VariantReplyComposer
                busy={composerBusy}
                onSubmit={async (body) => {
                  setComposerBusy(true);
                  try {
                    await addReply(body);
                  } finally {
                    setComposerBusy(false);
                  }
                }}
              />
            )}

            {!user && (
              <p className="text-[12px] text-prose-muted italic font-body">
                Log in to reply.
              </p>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap pt-1 border-t-[0.5px] border-border-subtle/60">
        <div className="flex items-center gap-3 text-[12px] text-prose-tertiary font-body">
          <span>{attribution}</span>
          {/* Public is the new default — chip only renders on the rare
              private variant (existing rows from before the public-only
              change). Removing it for public also drops its leading
              separator so the row reads "by you · yesterday" cleanly. */}
          {!variant.isPublic && (
            <>
              <span aria-hidden="true">·</span>
              <span className="uppercase tracking-[0.1em] text-prose-muted font-medium">
                Private
              </span>
            </>
          )}
          {variant.createdAt && (
            <>
              <span aria-hidden="true">·</span>
              <span>{formatTimestamp(variant.createdAt)}</span>
            </>
          )}
        </div>
        {showReport && (
          <button
            type="button"
            onClick={onReport}
            disabled={busy}
            className="text-[12px] text-prose-tertiary hover:text-prose-primary font-body transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Report
          </button>
        )}
        {showOwnerActions && (
          <div className="flex items-center gap-3 text-[12px] font-body">
            {onEdit && (
              <button
                type="button"
                onClick={onEdit}
                disabled={busy}
                className="text-prose-tertiary hover:text-prose-primary transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Edit
              </button>
            )}
            {/* Toggle is one-direction now: only "Make public" on existing
                private variants. New variants are always public, so public
                ones have no toggle to show. */}
            {onEdit && onTogglePrivacy && !variant.isPublic && (
              <span aria-hidden="true" className="text-prose-muted">·</span>
            )}
            {onTogglePrivacy && !variant.isPublic && (
              <button
                type="button"
                onClick={onTogglePrivacy}
                disabled={busy}
                className="text-prose-tertiary hover:text-prose-primary transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Make public
              </button>
            )}
            {onTogglePrivacy && !variant.isPublic && onDelete && (
              <span aria-hidden="true" className="text-prose-muted">·</span>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={onDelete}
                disabled={busy}
                className="text-state-danger hover:opacity-80 transition-opacity duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Delete
              </button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
