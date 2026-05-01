import Button from './ui/Button.jsx';
import Spinner from './ui/Spinner.jsx';
import WorkCard from './WorkCard.jsx';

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
  filterSlot,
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

      {filterSlot && (
        <div className="mb-8 md:mb-10">
          {filterSlot}
        </div>
      )}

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
                    <WorkCard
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
