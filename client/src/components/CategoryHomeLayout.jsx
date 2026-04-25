import { Link } from 'react-router-dom';
import ChipType from './ui/ChipType.jsx';
import StarRating from './ui/StarRating.jsx';
import Button from './ui/Button.jsx';
import Spinner from './ui/Spinner.jsx';

const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p/w500';

function workTypeToChip(workType) {
  return workType === 'movie' ? 'film' : workType;
}

function detailPath(workType, id) {
  if (workType === 'book') return `/books/${id}`;
  if (workType === 'anime') return `/anime/${id}`;
  if (workType === 'tv') return `/tv/${id}`;
  return `/movies/${id}`;
}

function CategoryCard({ item, workType }) {
  const title = item.title ?? item.name ?? item.title_english ?? '';
  const dateStr = item.release_date ?? item.first_air_date ?? item.aired?.from;
  const year = typeof dateStr === 'string' ? dateStr.slice(0, 4) : null;
  const rawRating = typeof item.vote_average === 'number' ? item.vote_average : null;
  const ratingLabel = rawRating ? rawRating.toFixed(1) : null;
  const stars = rawRating ? Math.max(0, Math.min(5, Math.round(rawRating / 2))) : 0;
  const to = detailPath(workType, item.id);
  const posterSrc = item.poster_url
    ?? (item.poster_path ? `${TMDB_IMG_BASE}${item.poster_path}` : null);

  return (
    <Link
      to={to}
      className="group block bg-bg-surface border-[0.5px] border-border-subtle rounded-xl overflow-hidden transition-[transform,border-color] duration-300 ease-gentle hover:-translate-y-[3px] hover:border-border-muted focus:outline-none focus-visible:-translate-y-[3px] focus-visible:border-lavender"
    >
      {posterSrc ? (
        <img
          src={posterSrc}
          alt={title}
          className="w-full aspect-[2/3] object-cover"
          loading="lazy"
        />
      ) : (
        <div className="w-full aspect-[2/3] bg-bg-elevated flex items-center justify-center text-prose-muted text-[12px] font-body">
          No poster
        </div>
      )}
      <div className="p-4 md:p-3 space-y-2">
        <ChipType type={workTypeToChip(workType)} />
        <p className="font-display text-[16px] leading-[1.25] text-prose-primary line-clamp-2">
          {title}
        </p>
        <p className="text-[12px] text-prose-tertiary font-body">{year ?? '—'}</p>
        {ratingLabel && (
          <div className="flex items-center gap-2 pt-1">
            <StarRating value={stars} size="sm" readOnly />
            <span className="text-[12px] text-prose-secondary font-body">{ratingLabel}</span>
          </div>
        )}
      </div>
    </Link>
  );
}

// Layout for the four category landing pages (/movies, /tv, /anime, /books).
// Pages own their own fetches and response-envelope extraction; they pass
// already-normalised `items` arrays in through `sections`. That keeps this
// component agnostic of TMDB's `.data.results`, Jikan's `.data.data`, and
// Google Books' `.data.items` envelope shapes.
export default function CategoryHomeLayout({
  kind,
  eyebrow,
  title,
  tagline,
  sections,
  onRetry,
}) {
  const anyLoading = sections.some((s) => s.loading);
  const allError =
    sections.length > 0 && sections.every((s) => s.error && !s.loading);

  return (
    <div className="max-w-[1100px] mx-auto px-5 md:px-8 py-10 md:py-14">
      <section className="mb-12 md:mb-14">
        <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-5">
          {eyebrow}
        </p>
        <h1 className="font-display font-light text-[40px] md:text-display-l tracking-[-0.01em] text-prose-primary mb-5 leading-[1.05]">
          {title}
        </h1>
        <p className="font-display italic text-body-l text-prose-secondary max-w-[560px]">
          {tagline}
        </p>
      </section>

      {anyLoading && (
        <div className="flex justify-center py-24">
          <Spinner />
        </div>
      )}

      {!anyLoading && allError && (
        <div className="text-center py-24 space-y-4" role="status" aria-live="polite">
          <p className="text-state-danger font-body italic">
            This collection is quiet right now. Try again in a moment.
          </p>
          {onRetry && (
            <Button variant="primary" size="md" onClick={onRetry}>
              Retry
            </Button>
          )}
        </div>
      )}

      {!anyLoading && !allError && (
        <div className="space-y-12 md:space-y-14">
          {sections.map((section, i) => (
            <section key={section.heading ?? i}>
              <h2 className="font-display italic text-[22px] leading-[1.3] text-prose-primary mb-8">
                {section.heading}
              </h2>
              {section.error ? (
                <p className="text-prose-tertiary font-body italic">
                  {section.emptyMessage ?? 'Unavailable right now.'}
                </p>
              ) : section.items.length === 0 ? (
                <p className="text-prose-tertiary font-body italic">
                  {section.emptyMessage ?? 'Nothing to show yet.'}
                </p>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5">
                  {section.items.map((item) => (
                    <CategoryCard
                      key={`${item.workType ?? kind}:${item.id}`}
                      item={item}
                      workType={item.workType ?? kind}
                    />
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
