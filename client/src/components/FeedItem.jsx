import { Link } from 'react-router-dom';
import VariantCard from './VariantCard.jsx';
import StarRating from './ui/StarRating.jsx';
import WorkCard from './WorkCard.jsx';
import { resolvePosterSrc } from '../utils/image.js';
import { relativeTime } from '../utils/relativeTime.js';

// Branches on item._feedType. Three card shapes for one stream:
//   rating   — WorkCard + personal-stars row, attribution above
//   variant  — existing VariantCard (already supports hub-feed mode), with
//              an extra attribution line prepended for scannability
//   reply    — text body + "@user replied to @author's variation on Work"
//
// All three share the same author-link pattern (handle → /users/:username)
// and the same relative-timestamp helper used by Comments.

function detailPathFor(workType, id) {
  if (workType === 'book') return `/books/${id}`;
  if (workType === 'anime') return `/anime/${id}`;
  if (workType === 'tv') return `/tv/${id}`;
  return `/movies/${id}`;
}

function AuthorLink({ username }) {
  if (!username) return <span className="text-prose-muted">someone</span>;
  return (
    <Link
      to={`/users/${username}`}
      className="text-prose-primary hover:text-lavender transition-colors duration-200"
    >
      @{username}
    </Link>
  );
}

function RatingFeedCard({ item }) {
  const cardItem = {
    id: item.workId,
    workType: item.workType,
    title: item.movieSnapshot?.title ?? '',
    poster_url: resolvePosterSrc(item.movieSnapshot?.posterPath),
    release_date: item.movieSnapshot?.releaseDate ?? null,
    vote_average: null,
  };
  return (
    <article className="space-y-3">
      <p className="text-[13px] text-prose-tertiary font-body">
        <AuthorLink username={item.author?.username} /> rated{' '}
        <span className="text-prose-primary">{item.value}★</span>
        {' · '}
        <span className="text-prose-muted">{relativeTime(item.createdAt)}</span>
      </p>
      <div className="flex flex-col gap-3 max-w-[260px]">
        <WorkCard item={cardItem} workType={item.workType} />
        <StarRating value={item.value} size="sm" readOnly />
      </div>
    </article>
  );
}

function VariantFeedCard({ item }) {
  return (
    <article className="space-y-2">
      <p className="text-[13px] text-prose-tertiary font-body">
        <AuthorLink username={item.author?.username} /> added a variation
        {' · '}
        <span className="text-prose-muted">{relativeTime(item.createdAt)}</span>
      </p>
      {/* VariantCard renders a <li>; wrap in a <ul> so the markup is valid
          even though the feed itself uses non-list containers. */}
      <ul className="space-y-0">
        <VariantCard
          variant={item}
          showWorkLink
          authorLinkBuilder={(username) => `/users/${username}`}
        />
      </ul>
    </article>
  );
}

function ReplyFeedCard({ item }) {
  const variant = item.variant;
  const workTitle = variant?.workTitle ?? 'a variation';
  const variantAuthor = variant?.author?.username;
  // Replies don't have their own canonical URL today; the closest
  // surface is the work detail page where the variant lives in the
  // community section. Good enough for "click through to read context".
  const workPath = variant ? detailPathFor(variant.workType, variant.workId) : null;

  return (
    <article className="bg-bg-elevated border-[0.5px] border-border-subtle rounded-xl p-5 space-y-3">
      <p className="text-[13px] text-prose-tertiary font-body">
        <AuthorLink username={item.author?.username} /> replied to{' '}
        {variantAuthor ? (
          <>
            <AuthorLink username={variantAuthor} />
            <span>&rsquo;s</span>
          </>
        ) : (
          <span className="text-prose-muted">someone&rsquo;s</span>
        )}{' '}
        variation on{' '}
        {workPath ? (
          <Link
            to={workPath}
            className="text-prose-secondary hover:text-prose-primary transition-colors duration-200"
          >
            {workTitle}
          </Link>
        ) : (
          <span>{workTitle}</span>
        )}
        {' · '}
        <span className="text-prose-muted">{relativeTime(item.createdAt)}</span>
      </p>
      <p className="text-body text-prose-primary font-body whitespace-pre-wrap">
        {item.body}
      </p>
    </article>
  );
}

export default function FeedItem({ item }) {
  switch (item._feedType) {
    case 'rating':
      return <RatingFeedCard item={item} />;
    case 'variant':
      return <VariantFeedCard item={item} />;
    case 'reply':
      return <ReplyFeedCard item={item} />;
    default:
      // Defensive — an unknown _feedType means the server added a new
      // source the frontend doesn't know how to render. Better to skip
      // silently than to crash the whole feed.
      return null;
  }
}
