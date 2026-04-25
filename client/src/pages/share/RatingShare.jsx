import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { publicApi } from '../../api/public.js';
import ShareChrome from '../../components/ShareChrome.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import StarRating from '../../components/ui/StarRating.jsx';
import ChipType from '../../components/ui/ChipType.jsx';
import { resolvePosterSrc } from '../../utils/image.js';

function workTypeToChip(wt) {
  return wt === 'movie' ? 'film' : wt;
}

export default function RatingShare() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    publicApi
      .getRating(token)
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
          <Spinner label="Reading the rating" />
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

  const { rating, ownerDisplayName } = data;
  const wt = rating.workType;
  const title = rating.movieSnapshot?.title ?? 'Unknown';
  const releaseYear = rating.movieSnapshot?.releaseDate?.slice(0, 4) ?? null;
  const posterSrc = resolvePosterSrc(rating.movieSnapshot?.posterPath);

  return (
    <ShareChrome>
      <div className="max-w-[720px] mx-auto px-5 md:px-8 py-16 md:py-20 space-y-10">
        <header>
          <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-5">
            {ownerDisplayName}&rsquo;s rating
          </p>
        </header>

        <div className="bg-bg-surface border-[0.5px] border-border-subtle rounded-xl p-5 md:p-6">
          <div className="flex gap-4 md:gap-5">
            {posterSrc ? (
              <img
                src={posterSrc}
                alt={title}
                className="w-20 md:w-24 aspect-[2/3] object-cover rounded-md border-[0.5px] border-border-subtle shrink-0"
                loading="lazy"
              />
            ) : (
              <div className="w-20 md:w-24 aspect-[2/3] bg-bg-elevated rounded-md flex items-center justify-center text-prose-muted text-[10px] font-body shrink-0">
                No poster
              </div>
            )}
            <div className="flex-1 min-w-0 flex flex-col gap-3">
              <ChipType type={workTypeToChip(wt)} />
              <h2 className="font-display text-[20px] md:text-[24px] leading-[1.2] text-prose-primary">
                {title}
              </h2>
              <div className="flex flex-wrap items-center gap-3">
                <StarRating value={rating.value} readOnly size="md" />
                {releaseYear && (
                  <span className="text-[12px] text-prose-tertiary font-body">
                    {releaseYear}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {rating.note && (
          <section className="space-y-3 max-w-2xl">
            <p className="font-display italic text-body-l text-prose-secondary">
              What {ownerDisplayName} wrote…
            </p>
            <p className="font-display italic text-[15px] md:text-[17px] leading-[1.6] text-prose-secondary pl-4 border-l-[0.5px] border-border-muted whitespace-pre-wrap">
              {rating.note}
            </p>
          </section>
        )}
      </div>
    </ShareChrome>
  );
}
