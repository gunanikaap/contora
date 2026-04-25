import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { statsApi } from '../api/stats.js';
import Button from '../components/ui/Button.jsx';
import Spinner from '../components/ui/Spinner.jsx';

const TRACKER_CELLS = [
  { key: 'movie', icon: '🎬', label: 'Films' },
  { key: 'tv',    icon: '📺', label: 'Series' },
  { key: 'anime', icon: '🎌', label: 'Anime' },
  { key: 'book',  icon: '📖', label: 'Books' },
];

function currentMonthKey() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function MonthCard({ month, isCurrent }) {
  return (
    <div className="bg-bg-surface border-[0.5px] border-border-subtle rounded-2xl p-5 md:p-6 transition-colors duration-300 ease-gentle hover:border-border-muted">
      <div className="mb-5">
        {isCurrent && (
          <p className="text-[11px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-2">
            This month
          </p>
        )}
        <h2 className="font-display italic text-[20px] text-prose-primary leading-[1.3]">
          {month.label}
        </h2>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-[2px] bg-border-subtle rounded-lg overflow-hidden">
        {TRACKER_CELLS.map((cell) => {
          const count = month.counts?.[cell.key] ?? 0;
          const numeralColor = count === 0 ? 'text-prose-muted' : 'text-prose-primary';
          return (
            <div key={cell.key} className="bg-bg-surface px-3 py-4 text-center">
              <div className="text-base mb-1.5 opacity-60" aria-hidden="true">{cell.icon}</div>
              <div
                className={`font-display font-light text-[28px] leading-none mb-1.5 ${numeralColor}`}
              >
                {count}
              </div>
              <div className="text-[12px] md:text-micro text-prose-secondary uppercase tracking-[0.08em] font-body font-medium">
                {cell.label}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Stats() {
  const [months, setMonths] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError(false);
    statsApi
      .getMonthly()
      .then((res) => setMonths(res.data.months ?? []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const currentKey = currentMonthKey();

  return (
    <div className="max-w-[1100px] mx-auto px-5 md:px-8 py-10 md:py-14">
      <header className="mb-10">
        <h1 className="font-display text-[26px] text-prose-primary tracking-[-0.01em]">
          Your tracker
        </h1>
        <p className="text-[13px] text-prose-tertiary tracking-[0.03em] font-body mt-1 italic">
          Everything you've watched and read, month by month.
        </p>
      </header>

      {loading && (
        <div className="flex justify-center py-32">
          <Spinner />
        </div>
      )}

      {!loading && error && (
        <div className="text-center py-16 space-y-4" role="status" aria-live="polite">
          <p className="text-prose-secondary font-body italic max-w-[480px] mx-auto">
            Couldn&rsquo;t load your tracker. Try again in a moment.
          </p>
          <Button variant="secondary" size="md" onClick={load}>
            Try again
          </Button>
        </div>
      )}

      {!loading && !error && months.length === 0 && (
        <div className="text-center py-24 space-y-4">
          <p className="text-prose-secondary font-body italic">
            Nothing tracked yet.
          </p>
          <Link
            to="/"
            className="text-lavender hover:text-lavender-hover font-body transition-colors duration-200 text-[14px]"
          >
            Mark something as watched →
          </Link>
        </div>
      )}

      {!loading && !error && months.length > 0 && (
        <div className="max-w-[640px] mx-auto space-y-4">
          {months.map((m) => (
            <MonthCard key={m.month} month={m} isCurrent={m.month === currentKey} />
          ))}
        </div>
      )}
    </div>
  );
}
