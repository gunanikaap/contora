import { Link } from 'react-router-dom';
import ChipType from './ui/ChipType.jsx';
import { relativeTime } from '../utils/relativeTime.js';

// Lifted from MyQuotes.jsx so the public read-only QuotesBoardShare page
// can share the visual treatment. The readOnly prop hides the action row
// (Share / Manage link / Edit / Delete) — public viewers see the quote
// content, attribution, and a clickable work-title link, nothing else.

function detailsPathFor(workType, workId) {
  if (workType === 'tv')    return `/tv/${workId}`;
  if (workType === 'anime') return `/anime/${workId}`;
  if (workType === 'book')  return `/books/${workId}`;
  return `/movies/${workId}`;
}

// ChipType's enum is film|tv|anime|book — Quote.workType is movie|tv|
// anime|book, so map movie→film at the boundary.
function workTypeToChip(wt) {
  return wt === 'movie' ? 'film' : wt;
}

export default function QuoteCard({
  quote,
  busy = false,
  readOnly = false,
  onShare,
  onManageLink,
  onEdit,
  onDelete,
}) {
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

      {!readOnly && (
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
            onClick={onManageLink}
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
      )}
    </article>
  );
}
