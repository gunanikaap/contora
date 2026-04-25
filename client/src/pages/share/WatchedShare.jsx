import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { publicApi } from '../../api/public.js';
import ShareChrome from '../../components/ShareChrome.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import ChipType from '../../components/ui/ChipType.jsx';
import { resolvePosterSrc } from '../../utils/image.js';

function workTypeToChip(wt) {
  return wt === 'movie' ? 'film' : wt;
}

function PublicEntryRow({ entry }) {
  const wt = entry.workType ?? 'movie';
  const title = entry.movieSnapshot?.title ?? 'Unknown';
  const releaseYear = entry.movieSnapshot?.releaseDate?.slice(0, 4) ?? null;
  const posterSrc = resolvePosterSrc(entry.movieSnapshot?.posterPath);
  return (
    <li className="bg-bg-surface border-[0.5px] border-border-subtle rounded-xl p-4 md:p-5">
      <div className="flex gap-4 md:gap-5">
        {posterSrc ? (
          <img
            src={posterSrc}
            alt={title}
            className="w-16 md:w-20 aspect-[2/3] object-cover rounded-md border-[0.5px] border-border-subtle shrink-0"
            loading="lazy"
          />
        ) : (
          <div className="w-16 md:w-20 aspect-[2/3] bg-bg-elevated rounded-md flex items-center justify-center text-prose-muted text-[10px] font-body shrink-0">
            No poster
          </div>
        )}
        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <ChipType type={workTypeToChip(wt)} />
          <p className="font-display text-[18px] md:text-[20px] leading-[1.25] text-prose-primary line-clamp-2">
            {title}
          </p>
          {releaseYear && (
            <p className="text-[12px] text-prose-tertiary font-body">{releaseYear}</p>
          )}
        </div>
      </div>
    </li>
  );
}

export default function WatchedShare() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    publicApi
      .getWatched(token)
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
          <Spinner label="Reading the watched list" />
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

  const { entries, ownerDisplayName } = data;

  return (
    <ShareChrome>
      <div className="max-w-[1100px] mx-auto px-5 md:px-8 py-16 md:py-20">
        <header className="mb-12">
          <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-5">
            {ownerDisplayName}&rsquo;s record
          </p>
          <h1 className="font-display font-light text-[36px] md:text-[44px] text-prose-primary tracking-[-0.01em] leading-[1.1]">
            Watched and read
          </h1>
          <p className="text-[13px] text-prose-tertiary tracking-[0.03em] font-body mt-3">
            {entries.length} {entries.length === 1 ? 'work' : 'works'} in the record.
          </p>
        </header>

        {entries.length === 0 ? (
          <p className="font-display italic text-body-l text-prose-secondary text-center py-20">
            Nothing on the record yet.
          </p>
        ) : (
          <ul className="space-y-3">
            {entries.map((entry) => (
              <PublicEntryRow
                key={`${entry.workType}:${entry.workId}`}
                entry={entry}
              />
            ))}
          </ul>
        )}
      </div>
    </ShareChrome>
  );
}
