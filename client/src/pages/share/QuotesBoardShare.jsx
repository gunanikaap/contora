import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { publicApi } from '../../api/public.js';
import ShareChrome from '../../components/ShareChrome.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import QuoteCard from '../../components/QuoteCard.jsx';

// Public read-only counterpart to /quotes. Mirrors WatchedShare's outer
// structure (ShareChrome wrapper + loading/404/data branches + owner
// attribution header). Reuses QuoteCard with readOnly=true so the
// per-card action row (Share / Manage / Edit / Delete) is suppressed —
// public viewers get the quote content + work-title link, nothing else.

export default function QuotesBoardShare() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const abortRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setNotFound(false);
    publicApi
      .getQuotesBoard(token, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        setData(res.data);
      })
      .catch((err) => {
        if (err?.name === 'CanceledError') return;
        // Any error (404 from revoked token, network failure, etc.) renders
        // the same "no longer active" copy. The viewer can't distinguish
        // revoke from outage and doesn't need to.
        setNotFound(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [token]);

  if (loading) {
    return (
      <ShareChrome>
        <div className="py-20 flex justify-center">
          <Spinner label="Loading&hellip;" />
        </div>
      </ShareChrome>
    );
  }

  if (notFound || !data) {
    return (
      <ShareChrome>
        <div className="py-20 text-center max-w-[480px] mx-auto space-y-3">
          <h1 className="font-display text-[24px] text-prose-primary">
            This link is no longer active
          </h1>
          <p className="text-prose-secondary font-body italic text-[14px] leading-relaxed">
            The collection may have been revoked or the link may be wrong.
          </p>
          <Link
            to="/"
            className="inline-block text-lavender hover:text-lavender-hover font-body text-[14px] mt-2"
          >
            Back to CineVerse &rarr;
          </Link>
        </div>
      </ShareChrome>
    );
  }

  const { ownerDisplayName, quotes } = data;

  return (
    <ShareChrome>
      <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-10 md:py-14 space-y-8">
        <header className="space-y-2">
          <p className="text-[12px] uppercase tracking-[0.1em] text-prose-tertiary font-body">
            Favourite quotes from
          </p>
          <h1 className="font-display text-[28px] md:text-[32px] text-prose-primary tracking-[-0.01em]">
            {ownerDisplayName}
          </h1>
          <p className="text-[14px] md:text-[15px] text-prose-secondary font-body italic leading-relaxed">
            {quotes.length} {quotes.length === 1 ? 'quote' : 'quotes'} pinned and kept.
          </p>
        </header>

        {quotes.length === 0 ? (
          <p className="text-prose-secondary font-body italic text-[14px] py-12 text-center">
            No quotes yet.
          </p>
        ) : (
          <div className="columns-1 md:columns-2 lg:columns-3 gap-5 [&>*]:mb-5">
            {quotes.map((quote) => (
              <QuoteCard key={quote.id} quote={quote} readOnly />
            ))}
          </div>
        )}
      </div>
    </ShareChrome>
  );
}
