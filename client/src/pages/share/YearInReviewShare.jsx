import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { publicApi } from '../../api/public.js';
import ShareChrome from '../../components/ShareChrome.jsx';
import Spinner from '../../components/ui/Spinner.jsx';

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

function joinWithAnd(parts) {
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
}

function pluralize(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function buildCountParts(b) {
  const parts = [];
  if (b.films > 0)  parts.push(pluralize(b.films, 'film'));
  if (b.series > 0) parts.push(pluralize(b.series, 'series', 'series'));
  if (b.anime > 0)  parts.push(pluralize(b.anime, 'anime', 'anime'));
  if (b.books > 0)  parts.push(pluralize(b.books, 'book'));
  return parts;
}

function monthMood(b) {
  const total = b.films + b.series + b.anime + b.books;
  const onlyBooks = b.films === 0 && b.series === 0 && b.anime === 0 && b.books > 0;
  const onlyFilms = b.films > 0 && b.series === 0 && b.anime === 0 && b.books === 0;
  if (onlyBooks && total >= 3) return 'a reading month';
  if (onlyFilms && total >= 3) return 'a cinema month';
  if (total === 1) return 'a quiet month';
  if (total === 2) return 'a light month';
  if (total <= 4) return 'a measured month';
  if (total <= 7) return 'a full month';
  return 'a busy month';
}

function monthProse(b) {
  const parts = buildCountParts(b);
  if (parts.length === 0) return null;
  return `${joinWithAnd(parts)} — ${monthMood(b)}.`;
}

function yearProse(totals, isPartial) {
  const parts = buildCountParts(totals);
  if (parts.length === 0) return null;
  const tail = isPartial ? 'and counting.' : 'a wide kind of year.';
  return `Across ${joinWithAnd(parts)} — ${tail}`;
}

function StatCard({ cell, count }) {
  const numeralColor = count === 0 ? 'text-prose-muted' : 'text-prose-primary';
  return (
    <div className="bg-bg-surface border-[0.5px] border-border-subtle rounded-xl p-5 md:p-6 text-center">
      <div className="text-lg mb-2 opacity-60" aria-hidden="true">{cell.icon}</div>
      <div className={`font-display font-light text-[32px] md:text-[40px] leading-none mb-2 ${numeralColor}`}>
        {count}
      </div>
      <div className="text-[11px] md:text-[12px] text-prose-secondary uppercase tracking-[0.08em] font-body font-medium">
        {cell.label}
      </div>
    </div>
  );
}

export default function YearInReviewShare() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    publicApi
      .getYear(token)
      .then((res) => { if (!cancelled) setData(res.data); })
      .catch((err) => {
        if (cancelled) return;
        if (err.response?.status === 404) setNotFound(true);
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token]);

  if (loading) {
    return (
      <ShareChrome>
        <div className="flex items-center justify-center py-32">
          <Spinner label="Reading the year" />
        </div>
      </ShareChrome>
    );
  }

  if (notFound || !data) {
    return (
      <ShareChrome>
        <div className="max-w-[600px] mx-auto px-5 md:px-8 py-20 text-center">
          <h1 className="font-display font-light text-[32px] text-prose-primary tracking-[-0.01em] leading-[1.1] mb-4">
            This link is no longer active.
          </h1>
          <p className="font-display italic text-body-l text-prose-secondary">
            The owner may have revoked it.
          </p>
        </div>
      </ShareChrome>
    );
  }

  const { year, totals, monthlyBreakdown, highlights, isPartial, ownerDisplayName } = data;
  const prose = yearProse(totals, isPartial);
  const nonEmptyMonths = monthlyBreakdown.filter(
    (m) => m.films + m.series + m.anime + m.books > 0
  );

  return (
    <ShareChrome>
      <div className="max-w-[900px] mx-auto px-5 md:px-8 py-16 md:py-20 space-y-20">
        <section>
          <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-5">
            {ownerDisplayName}&rsquo;s year in stories
          </p>
          <h1 className="font-display font-light text-[56px] md:text-display-xl tracking-[-0.02em] text-prose-primary leading-[1.0]">
            {year}
          </h1>
          <p className="font-display italic text-body-l text-prose-secondary max-w-[560px] mt-8">
            {isPartial ? 'A year still being written.' : `${ownerDisplayName}, in their own words.`}
          </p>
        </section>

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

        {highlights.firstWatched && (
          <section className="space-y-3">
            <p className="font-display italic text-body-l text-prose-secondary">
              {year} began with…
            </p>
            <p className="font-display text-[22px] text-prose-primary">
              {highlights.firstWatched.title}
            </p>
          </section>
        )}

        {highlights.mostRecentQuote && (
          <section className="space-y-5">
            <p className="font-display italic text-body-l text-prose-secondary">
              Among the lines they saved…
            </p>
            <blockquote className="pl-6 border-l-2 border-lavender space-y-3">
              <p className="font-display italic font-light text-[18px] md:text-[22px] leading-[1.4] text-prose-primary whitespace-pre-wrap">
                {highlights.mostRecentQuote.text}
              </p>
              {(highlights.mostRecentQuote.speaker || highlights.mostRecentQuote.workTitle) && (
                <p className="text-[12px] text-prose-secondary tracking-[0.03em] font-body">
                  — {[highlights.mostRecentQuote.speaker, highlights.mostRecentQuote.workTitle].filter(Boolean).join(', ')}
                </p>
              )}
            </blockquote>
          </section>
        )}
      </div>
    </ShareChrome>
  );
}
