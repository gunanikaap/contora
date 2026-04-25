import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { yearInReviewApi } from '../api/yearInReviewApi.js';
import { shareApi } from '../api/share.js';
import { useAuth } from '../hooks/useAuth.js';
import ShareLinkModal from '../components/ShareLinkModal.jsx';
import { shareOrCopy } from '../utils/share.js';
import Spinner from '../components/ui/Spinner.jsx';
import Button from '../components/ui/Button.jsx';
import ChipType from '../components/ui/ChipType.jsx';
import StarRating from '../components/ui/StarRating.jsx';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const STAT_CELLS = [
  { key: 'films',  icon: '🎬', label: 'Films' },
  { key: 'series', icon: '📺', label: 'Series' },
  { key: 'anime',  icon: '🎌', label: 'Anime' },
  { key: 'books',  icon: '📖', label: 'Books' },
];

function workTypeToChip(wt) {
  return wt === 'movie' ? 'film' : wt;
}

function detailPath(workType, id) {
  if (workType === 'book') return `/books/${id}`;
  if (workType === 'anime') return `/anime/${id}`;
  if (workType === 'tv') return `/tv/${id}`;
  return `/movies/${id}`;
}

function joinWithAnd(parts) {
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  const head = parts.slice(0, -1).join(', ');
  const last = parts[parts.length - 1];
  return `${head}, and ${last}`;
}

function pluralize(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function buildCountParts(bucket) {
  const parts = [];
  if (bucket.films > 0)  parts.push(pluralize(bucket.films, 'film'));
  if (bucket.series > 0) parts.push(pluralize(bucket.series, 'series', 'series'));
  if (bucket.anime > 0)  parts.push(pluralize(bucket.anime, 'anime', 'anime'));
  if (bucket.books > 0)  parts.push(pluralize(bucket.books, 'book'));
  return parts;
}

function monthMood(bucket) {
  const total = bucket.films + bucket.series + bucket.anime + bucket.books;
  const onlyBooks = bucket.films === 0 && bucket.series === 0 && bucket.anime === 0 && bucket.books > 0;
  const onlyFilms = bucket.films > 0 && bucket.series === 0 && bucket.anime === 0 && bucket.books === 0;
  if (onlyBooks && total >= 3) return 'a reading month';
  if (onlyFilms && total >= 3) return 'a cinema month';
  if (total === 1) return 'a quiet month';
  if (total === 2) return 'a light month';
  if (total <= 4) return 'a measured month';
  if (total <= 7) return 'a full month';
  return 'a busy month';
}

function monthProse(bucket) {
  const parts = buildCountParts(bucket);
  if (parts.length === 0) return null;
  return `${joinWithAnd(parts)} — ${monthMood(bucket)}.`;
}

function yearProse(totals, isPartial) {
  const parts = buildCountParts(totals);
  if (parts.length === 0) return null;
  const tail = isPartial ? 'and counting.' : 'a wide kind of year.';
  return `You spent time across ${joinWithAnd(parts)} — ${tail}`;
}

function heroSubtitle(year, isPartial, isFuture, hasAnyData) {
  if (isFuture) return `${year} hasn’t arrived yet. Come back when it does.`;
  if (isPartial && !hasAnyData) return `${year} is still an empty page. Add a rating, save a quote — begin.`;
  if (isPartial) return 'Your year so far. The story is still being written.';
  if (!hasAnyData) return `${year} passed without a record here.`;
  return `${year}, in your own words.`;
}

function outroLine(isPartial, isFuture, hasAnyData) {
  if (isFuture) return null;
  if (isPartial && hasAnyData) return 'Still ahead of you, what comes next.';
  if (isPartial && !hasAnyData) return 'Whatever comes next, there’s room for it here.';
  if (hasAnyData) return 'The shelf grows. The archive remembers.';
  return null;
}

function formatQuoteAttribution(q) {
  const parts = [];
  if (q.speaker) parts.push(q.speaker);
  if (q.workTitle) parts.push(q.workTitle);
  return parts.length > 0 ? `— ${parts.join(', ')}` : '';
}

function formatConsumedDate(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
}

function StatCard({ cell, count }) {
  const numeralColor = count === 0 ? 'text-prose-muted' : 'text-prose-primary';
  return (
    <div className="bg-bg-surface border-[0.5px] border-border-subtle rounded-xl p-5 md:p-6 text-center">
      <div className="text-lg mb-2 opacity-60" aria-hidden="true">{cell.icon}</div>
      <div
        className={`font-display font-light text-[32px] md:text-[40px] leading-none mb-2 ${numeralColor}`}
      >
        {count}
      </div>
      <div className="text-[11px] md:text-[12px] text-prose-secondary uppercase tracking-[0.08em] font-body font-medium">
        {cell.label}
      </div>
    </div>
  );
}

function HighlightCard({ item }) {
  const workType = item.workType ?? 'movie';
  const to = detailPath(workType, item.workId);
  const stars = typeof item.rating === 'number'
    ? Math.max(0, Math.min(5, Math.round(item.rating)))
    : 0;
  return (
    <Link
      to={to}
      className="group block bg-bg-surface border-[0.5px] border-border-subtle rounded-xl overflow-hidden transition-[transform,border-color] duration-300 ease-gentle hover:-translate-y-[3px] hover:border-border-muted focus:outline-none focus-visible:-translate-y-[3px] focus-visible:border-lavender"
    >
      {item.posterUrl ? (
        <img
          src={item.posterUrl}
          alt={item.title}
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
          {item.title}
        </p>
        {typeof item.rating === 'number' && (
          <div className="flex items-center gap-2 pt-1">
            <StarRating value={stars} size="sm" readOnly />
          </div>
        )}
      </div>
    </Link>
  );
}

function FirstWatchedCard({ item }) {
  const workType = item.workType ?? 'movie';
  const to = detailPath(workType, item.workId);
  const consumed = formatConsumedDate(item.consumedAt);
  return (
    <Link
      to={to}
      className="group block bg-bg-surface border-[0.5px] border-border-subtle rounded-2xl p-5 md:p-6 transition-[transform,border-color] duration-300 ease-gentle hover:-translate-y-[3px] hover:border-border-muted focus:outline-none focus-visible:-translate-y-[3px] focus-visible:border-lavender"
    >
      <div className="flex flex-col md:flex-row gap-5 md:gap-6">
        {item.posterUrl ? (
          <img
            src={item.posterUrl}
            alt={item.title}
            className="w-full md:w-32 aspect-[2/3] object-cover rounded-lg border-[0.5px] border-border-subtle self-center md:self-start md:shrink-0"
            loading="lazy"
          />
        ) : (
          <div className="w-full md:w-32 aspect-[2/3] bg-bg-elevated rounded-lg flex items-center justify-center text-prose-muted text-[12px] font-body self-center md:self-start md:shrink-0">
            No poster
          </div>
        )}
        <div className="flex-1 min-w-0 space-y-3">
          <ChipType type={workTypeToChip(workType)} />
          <h3 className="font-display text-[22px] md:text-[26px] leading-[1.2] text-prose-primary">
            {item.title}
          </h3>
          {consumed && (
            <p className="text-[12px] text-prose-tertiary font-body">
              Logged {consumed}
            </p>
          )}
        </div>
      </div>
    </Link>
  );
}

export default function YearInReview() {
  const { year: yearParam } = useParams();
  const year = Number(yearParam);
  const yearIsValid = Number.isInteger(year) && year >= 1900 && year <= 2100;
  const currentYear = new Date().getUTCFullYear();
  const isFuture = yearIsValid && year > currentYear;

  const { user, refreshUser } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [copiedFlash, setCopiedFlash] = useState(false);

  const yearTokenEntry = (user?.yearShareTokens ?? []).find((e) => e.year === year);
  const yearShareUrl = yearTokenEntry
    ? `${window.location.origin}/share/year/${yearTokenEntry.token}`
    : null;

  async function handleShareClick() {
    let url = yearShareUrl;
    if (!url) {
      const res = await shareApi.generateYear(year);
      url = res.data.url;
      await refreshUser();
    }
    try {
      const result = await shareOrCopy({
        title: `My ${year} year in review`,
        url,
      });
      if (result === 'copied') {
        setCopiedFlash(true);
        setTimeout(() => setCopiedFlash(false), 1500);
      }
    } catch {
      // fallback flash
    }
  }

  async function handleGenerateOrRegenerate() {
    await shareApi.generateYear(year);
    await refreshUser();
  }

  async function handleRevoke() {
    await shareApi.revokeYear(year);
    await refreshUser();
  }

  const load = useCallback(() => {
    if (!yearIsValid) {
      setLoading(false);
      return;
    }
    if (isFuture) {
      // Short-circuit future-year requests — no point hitting the server for a
      // year that can't possibly contain data. Render the empty-future shell.
      setData({
        year,
        isCurrentYear: false,
        isPartial: false,
        totals: { films: 0, series: 0, anime: 0, books: 0, quotes: 0, ratings: 0, averageRating: null },
        monthlyBreakdown: Array.from({ length: 12 }, (_, i) => ({
          month: i + 1, films: 0, series: 0, anime: 0, books: 0,
        })),
        highlights: { topRated: [], firstWatched: null, mostRecentQuote: null },
        previousYearAvailable: false,
      });
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(false);
    yearInReviewApi
      .get(year)
      .then((res) => setData(res.data))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [year, yearIsValid, isFuture]);

  useEffect(() => {
    load();
  }, [load]);

  if (!yearIsValid) {
    return (
      <div className="max-w-[900px] mx-auto px-5 md:px-8 py-16 md:py-20 text-center">
        <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-5">
          The year in stories
        </p>
        <h1 className="font-display font-light text-[40px] md:text-[56px] text-prose-primary tracking-[-0.01em] leading-[1.05] mb-6">
          Not a year we know
        </h1>
        <p className="font-display italic text-body-l text-prose-secondary max-w-[480px] mx-auto mb-8">
          “{yearParam}” isn’t a year the archive can read. Pick another.
        </p>
        <Button as={Link} to={`/year/${currentYear}`} variant="secondary" size="md">
          Go to {currentYear}
        </Button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Spinner label="Reading your year" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div
        className="flex flex-col items-center justify-center gap-4 py-32 px-4 text-center"
        role="status"
        aria-live="polite"
      >
        <h1 className="font-display text-[26px] text-prose-primary tracking-[-0.01em]">
          Couldn’t read this year right now.
        </h1>
        <p className="text-prose-secondary font-body italic max-w-[480px]">
          The archive is quiet for a moment. Try again.
        </p>
        <Button variant="primary" size="md" onClick={load}>
          Try again
        </Button>
      </div>
    );
  }

  const {
    totals,
    monthlyBreakdown,
    highlights,
    previousYearAvailable,
    isPartial,
  } = data;
  const hasAnyData =
    totals.films + totals.series + totals.anime + totals.books +
    totals.quotes + totals.ratings > 0;
  const subtitle = heroSubtitle(year, isPartial, isFuture, hasAnyData);
  const prose = yearProse(totals, isPartial);
  const outro = outroLine(isPartial, isFuture, hasAnyData);
  const nonEmptyMonths = monthlyBreakdown.filter(
    (m) => m.films + m.series + m.anime + m.books > 0
  );

  return (
    <div className="max-w-[900px] mx-auto px-5 md:px-8 py-16 md:py-20 space-y-20">
      {/* Hero */}
      <section>
        <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-5">
          The year in stories
        </p>
        <h1 className="font-display font-light text-[56px] md:text-display-xl tracking-[-0.02em] text-prose-primary leading-[1.0]">
          {year}
        </h1>
        <p className="font-display italic text-body-l text-prose-secondary max-w-[560px] mt-8">
          {subtitle}
        </p>
        {!isFuture && hasAnyData && (
          <div className="flex flex-wrap items-center gap-3 mt-8">
            <Button variant="secondary" size="sm" onClick={handleShareClick}>
              Share this year
            </Button>
            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              className="text-[13px] text-prose-tertiary hover:text-prose-primary font-body transition-colors duration-200 focus:outline-none focus-visible:underline"
            >
              Manage link
            </button>
            {copiedFlash && (
              <span className="text-[11px] text-state-success font-body" role="status" aria-live="polite">
                Copied!
              </span>
            )}
          </div>
        )}
      </section>

      <ShareLinkModal
        open={shareModalOpen}
        title="Share this year"
        itemLabel={`${year} year-in-review`}
        url={yearShareUrl}
        onGenerate={handleGenerateOrRegenerate}
        onRevoke={handleRevoke}
        onClose={() => setShareModalOpen(false)}
      />

      {/* By the numbers — skipped entirely on future years */}
      {!isFuture && (
        <section className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-5">
            {STAT_CELLS.map((cell) => (
              <StatCard key={cell.key} cell={cell} count={totals[cell.key] ?? 0} />
            ))}
          </div>
          {prose && (
            <p className="font-display italic text-body-l text-prose-secondary max-w-[640px]">
              {prose}
            </p>
          )}
        </section>
      )}

      {/* Month by month */}
      {nonEmptyMonths.length > 0 && (
        <section className="space-y-8">
          <h2 className="font-display italic text-[22px] leading-[1.3] text-prose-primary">
            Through the year
          </h2>
          <ul className="space-y-6">
            {nonEmptyMonths.map((m) => (
              <li key={m.month} className="space-y-1">
                <h3 className="font-display italic text-[20px] text-prose-primary leading-[1.3]">
                  {MONTH_NAMES[m.month - 1]}
                </h3>
                <p className="text-body text-prose-secondary font-body">
                  {monthProse(m)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Most rated */}
      {highlights.topRated.length > 0 && (
        <section className="space-y-6">
          <h2 className="font-display italic text-[22px] leading-[1.3] text-prose-primary">
            Most rated this year
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-5">
            {highlights.topRated.map((item) => (
              <HighlightCard key={`${item.workType}:${item.workId}`} item={item} />
            ))}
          </div>
        </section>
      )}

      {/* First watched */}
      {highlights.firstWatched && (
        <section className="space-y-5">
          <p className="font-display italic text-body-l text-prose-secondary">
            {year} began with…
          </p>
          <FirstWatchedCard item={highlights.firstWatched} />
        </section>
      )}

      {/* Most recent quote */}
      {highlights.mostRecentQuote && (
        <section className="space-y-5">
          <p className="font-display italic text-body-l text-prose-secondary">
            Among the lines you saved…
          </p>
          <blockquote className="pl-6 border-l-2 border-lavender space-y-3">
            <p className="font-display italic font-light text-[18px] md:text-[22px] leading-[1.4] text-prose-primary whitespace-pre-wrap">
              {highlights.mostRecentQuote.text}
            </p>
            {formatQuoteAttribution(highlights.mostRecentQuote) && (
              <p className="text-[12px] text-prose-secondary tracking-[0.03em] font-body">
                {formatQuoteAttribution(highlights.mostRecentQuote)}
              </p>
            )}
          </blockquote>
        </section>
      )}

      {/* Outro */}
      {(outro || previousYearAvailable) && (
        <section className="pt-8 border-t-[0.5px] border-border-subtle space-y-6 text-center">
          {outro && (
            <p className="font-display italic text-body-l text-prose-secondary max-w-[560px] mx-auto">
              {outro}
            </p>
          )}
          {previousYearAvailable && (
            <Link
              to={`/year/${year - 1}`}
              className="inline-block text-lavender hover:text-lavender-hover transition-colors duration-200 text-[14px] font-body focus:outline-none focus-visible:underline"
            >
              ← Previous year ({year - 1})
            </Link>
          )}
        </section>
      )}
    </div>
  );
}
