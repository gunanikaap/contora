import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { publicApi } from '../../api/public.js';
import ShareChrome from '../../components/ShareChrome.jsx';
import Spinner from '../../components/ui/Spinner.jsx';

const STAT_CELLS = [
  { key: 'films',  icon: '🎬', label: 'Films' },
  { key: 'series', icon: '📺', label: 'Series' },
  { key: 'anime',  icon: '🎌', label: 'Anime' },
  { key: 'books',  icon: '📖', label: 'Books' },
];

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

function formatMemberSince(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export default function ProfileShare() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    publicApi
      .getProfile(token)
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
          <Spinner label="Reading the profile" />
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

  const { displayName, totals, memberSince, ratingsCount, quotesCount, averageRating } = data;
  const memberSinceLabel = formatMemberSince(memberSince);

  return (
    <ShareChrome>
      <div className="max-w-[900px] mx-auto px-5 md:px-8 py-16 md:py-20 space-y-16">
        <header>
          <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-5">
            A reader&rsquo;s archive
          </p>
          <h1 className="font-display font-light text-[44px] md:text-[56px] text-prose-primary tracking-[-0.01em] leading-[1.05] mb-5">
            {displayName}&rsquo;s archive
          </h1>
          {memberSinceLabel && (
            <p className="font-display italic text-body-l text-prose-secondary">
              Tracking since {memberSinceLabel}.
            </p>
          )}
        </header>

        <section className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-5">
            {STAT_CELLS.map((cell) => (
              <StatCard key={cell.key} cell={cell} count={totals[cell.key] ?? 0} />
            ))}
          </div>
          <p className="font-display italic text-body-l text-prose-secondary max-w-[640px]">
            {ratingsCount} {ratingsCount === 1 ? 'rating' : 'ratings'},{' '}
            {quotesCount} {quotesCount === 1 ? 'quote' : 'quotes'} saved
            {averageRating !== null && (
              <>, average {averageRating.toFixed(1)}★</>
            )}.
          </p>
        </section>
      </div>
    </ShareChrome>
  );
}
