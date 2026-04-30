import ChipType from './ui/ChipType.jsx';

// Shared scaffold for the four detail pages (movie, tv, anime, book).
// Owns layout, typography, and section ordering; per-page components
// supply their own data and slot in their own rating/action/section UI.
//
// Section ordering after the hero, when supplied:
//   trailerBlock → whereToBlock → castAndCrew → similarWorks → quotesSection
// Each section gets 48px (space-y-12) of vertical breathing room.
//
// The container is intentionally transparent — the cosmic body background
// shows through. When `backdrop` is provided, an atmospheric image bleeds
// full-width behind the hero, fading into bg-deep at the bottom.

export default function DetailLayout({
  workType,
  title,
  metadata = [],
  poster,
  synopsis,
  ratingBlock,
  actionButtons,
  castAndCrew,
  similarWorks,
  quotesSection,
  commentsSection,
  whereToBlock,
  trailerBlock,
  extraMetaChips,
  tagline,
  backdrop,
  footerLinks,
  onBack,
}) {
  const chipKind = workType === 'movie' ? 'film' : workType;
  const cleanMetadata = metadata.filter(Boolean);
  const hasSections =
    castAndCrew || similarWorks || quotesSection || commentsSection || whereToBlock || trailerBlock;

  return (
    <div className="relative">
      {backdrop && (
        <div className="absolute inset-x-0 top-0 h-[300px] md:h-[450px] -z-10 overflow-hidden pointer-events-none">
          <img
            src={backdrop}
            alt=""
            className="w-full h-full object-cover object-top opacity-25"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-bg-deep/30 via-bg-deep/70 to-bg-deep" />
        </div>
      )}

      <div className="max-w-[1100px] mx-auto px-5 md:px-8 py-10 md:py-14 relative">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="text-[12px] text-prose-tertiary hover:text-prose-primary transition-colors duration-200 mb-6 font-body"
          >
            ← Back
          </button>
        )}

        {/* Hero: poster + content column */}
        <div className="grid md:grid-cols-[240px_1fr] gap-6 md:gap-10 mb-12">
          {poster && (
            <div className="mx-auto md:mx-0 max-w-[200px] md:max-w-none w-full">
              {poster.src ? (
                <img
                  src={poster.src}
                  alt={poster.alt ?? title}
                  className="w-full aspect-[2/3] object-cover rounded-xl border-[0.5px] border-border-subtle"
                  loading="lazy"
                />
              ) : (
                <div className="w-full aspect-[2/3] bg-bg-elevated rounded-xl border-[0.5px] border-border-subtle flex items-center justify-center text-prose-muted text-[12px] font-body">
                  No poster
                </div>
              )}
            </div>
          )}

          <div className="space-y-5 min-w-0">
            {(chipKind || extraMetaChips) && (
              <div className="flex flex-wrap items-center gap-2">
                {chipKind && <ChipType type={chipKind} />}
                {extraMetaChips}
              </div>
            )}

            <h1 className="font-display font-normal text-[32px] md:text-[44px] tracking-[-0.01em] text-prose-primary leading-[1.1]">
              {title}
            </h1>

            {tagline && (
              <p className="font-display italic text-[15px] md:text-[16px] text-prose-secondary">
                {tagline}
              </p>
            )}

            {cleanMetadata.length > 0 && (
              <p className="text-prose-secondary font-body text-[14px]">
                {cleanMetadata.join(' · ')}
              </p>
            )}

            {synopsis && (
              <p className="text-body-l text-prose-primary max-w-[620px] font-body leading-[1.75]">
                {synopsis}
              </p>
            )}

            {ratingBlock && <div className="pt-2">{ratingBlock}</div>}

            {actionButtons && (
              <div className="flex flex-wrap items-center gap-3 pt-2">
                {actionButtons}
              </div>
            )}
          </div>
        </div>

        {hasSections && (
          <div className="space-y-12">
            {trailerBlock && <section>{trailerBlock}</section>}
            {whereToBlock && <section>{whereToBlock}</section>}
            {castAndCrew && <section>{castAndCrew}</section>}
            {similarWorks && <section>{similarWorks}</section>}
            {quotesSection && <section>{quotesSection}</section>}
            {commentsSection && <section>{commentsSection}</section>}
          </div>
        )}

        {Array.isArray(footerLinks) && footerLinks.length > 0 && (
          <div className="mt-8 text-[12px] text-prose-tertiary font-body flex flex-wrap items-center gap-x-2 gap-y-1">
            {footerLinks.map((link, i) => (
              <span key={link.href ?? link.label}>
                {i > 0 && <span className="text-prose-muted mr-2">·</span>}
                <a
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-prose-primary transition-colors duration-200"
                >
                  {link.label} ↗
                </a>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
