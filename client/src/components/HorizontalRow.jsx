import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import useEmblaCarousel from 'embla-carousel-react';
import WorkCard from './WorkCard.jsx';

// Embla-powered horizontal row of WorkCards used by the home page.
// Single component for the Suggested + four per-type trending rows.
//
// Layout: 5 cards visible + a peek of the 6th on desktop (md+), ~1.5 visible
// on mobile so the user sees there's more to swipe. Chevron buttons fade in
// on row hover at desktop sizes; mobile uses native swipe gesture only.
//
// States the parent threads in:
//   loading=true  → 5 grey skeleton slots (layout doesn't shift on settle)
//   error=truthy  → quiet inline "{title} is currently unavailable." copy
//   no items      → render null (parent decides whether to omit or treat
//                   as a soft error elsewhere; we don't render an empty
//                   heading on its own)

const SKELETON_COUNT = 5;

function ChevronIcon({ direction }) {
  // direction: 'left' | 'right'
  const path = direction === 'left' ? 'M15 18l-6-6 6-6' : 'M9 18l6-6-6-6';
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}

function SkeletonSlot() {
  return (
    <div className="shrink-0 grow-0 basis-[60%] md:basis-[18%] mr-4">
      <div className="animate-pulse bg-bg-surface rounded-xl aspect-[2/3]" />
    </div>
  );
}

export default function HorizontalRow({ title, titleHref, items, loading, error }) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: 'start',
    skipSnaps: false,
    containScroll: 'trimSnaps',
    loop: true,
    breakpoints: {
      '(min-width: 768px)': { slidesToScroll: 3 },
    },
  });

  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setCanScrollPrev(emblaApi.canScrollPrev());
    setCanScrollNext(emblaApi.canScrollNext());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return undefined;
    onSelect();
    emblaApi.on('select', onSelect);
    emblaApi.on('reInit', onSelect);
    return () => {
      emblaApi.off('select', onSelect);
      emblaApi.off('reInit', onSelect);
    };
  }, [emblaApi, onSelect]);

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

  // Empty + non-loading + non-error → render nothing. Lets the parent decide
  // whether to omit the row entirely (e.g. Suggested on cold start) without
  // an empty heading sitting orphaned on the page.
  if (!loading && !error && (!items || items.length === 0)) return null;

  const heading = titleHref ? (
    <Link
      to={titleHref}
      className="font-display text-[26px] text-prose-primary tracking-[-0.01em] hover:text-lavender transition-colors duration-200"
    >
      {title}
      <span aria-hidden="true" className="text-prose-tertiary ml-2">→</span>
    </Link>
  ) : (
    <span className="font-display text-[26px] text-prose-primary tracking-[-0.01em]">{title}</span>
  );

  return (
    <section className="mb-12">
      <header className="mb-6">
        <h2>{heading}</h2>
      </header>

      {error ? (
        <p className="text-prose-secondary font-body italic">
          {title} is currently unavailable.
        </p>
      ) : (
        <div className="relative group">
          <div ref={emblaRef} className="overflow-hidden">
            <div className="flex">
              {loading
                ? Array.from({ length: SKELETON_COUNT }, (_, i) => <SkeletonSlot key={i} />)
                : items.map((item) => (
                    <div
                      key={`${item.workType ?? 'movie'}:${item.id}`}
                      className="shrink-0 grow-0 basis-[60%] md:basis-[18%] mr-4"
                    >
                      <WorkCard item={item} workType={item.workType} />
                    </div>
                  ))}
            </div>
          </div>

          {!loading && (
            <>
              <button
                type="button"
                onClick={scrollPrev}
                disabled={!canScrollPrev}
                aria-label={`Scroll ${title} left`}
                className="hidden md:flex absolute left-2 top-[34%] -translate-y-1/2 w-9 h-9 items-center justify-center rounded-full bg-bg-deep/80 border border-border-subtle text-prose-primary opacity-0 group-hover:opacity-100 transition-opacity duration-200 hover:bg-bg-deep disabled:opacity-0 disabled:pointer-events-none focus:outline-none focus-visible:opacity-100 focus-visible:border-lavender"
              >
                <ChevronIcon direction="left" />
              </button>
              <button
                type="button"
                onClick={scrollNext}
                disabled={!canScrollNext}
                aria-label={`Scroll ${title} right`}
                className="hidden md:flex absolute right-2 top-[34%] -translate-y-1/2 w-9 h-9 items-center justify-center rounded-full bg-bg-deep/80 border border-border-subtle text-prose-primary opacity-0 group-hover:opacity-100 transition-opacity duration-200 hover:bg-bg-deep disabled:opacity-0 disabled:pointer-events-none focus:outline-none focus-visible:opacity-100 focus-visible:border-lavender"
              >
                <ChevronIcon direction="right" />
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
