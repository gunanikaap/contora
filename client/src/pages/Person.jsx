import { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { personApi } from '../api/person.js';
import Avatar from '../components/ui/Avatar.jsx';
import Button from '../components/ui/Button.jsx';
import Spinner from '../components/ui/Spinner.jsx';

const SECTION_LABELS = { movie: 'Films', tv: 'TV', anime: 'Anime', book: 'Books' };

const DETAIL_PATH = {
  movie: (id) => `/movies/${id}`,
  tv: (id) => `/tv/${id}`,
  anime: (id) => `/anime/${id}`,
  book: (id) => `/books/${encodeURIComponent(id)}`,
};

function lifespanText(birthday, deathday) {
  const b = birthday?.slice(0, 4);
  const d = deathday?.slice(0, 4);
  if (b && d) return `${b} – ${d}`;
  if (b) return `Born ${b}`;
  if (d) return `Died ${d}`;
  return null;
}

function WorkCard({ kind, work }) {
  const to = DETAIL_PATH[kind](work.workId);
  return (
    <Link
      to={to}
      className="group block bg-bg-surface border-[0.5px] border-border-subtle rounded-xl overflow-hidden transition-[transform,border-color] duration-300 ease-gentle hover:-translate-y-[3px] hover:border-border-muted focus:outline-none focus-visible:-translate-y-[3px] focus-visible:border-lavender"
    >
      {work.posterUrl ? (
        <img
          src={work.posterUrl}
          alt={work.title}
          className="w-full aspect-[2/3] object-cover"
          loading="lazy"
        />
      ) : (
        <div className="w-full aspect-[2/3] bg-bg-elevated flex items-center justify-center text-prose-muted text-[10px] font-body">
          No poster
        </div>
      )}
      <div className="p-3 space-y-1">
        <p className="font-display text-[16px] leading-[1.25] text-prose-primary line-clamp-2">
          {work.title}
        </p>
        {work.year && (
          <p className="text-[12px] text-prose-tertiary font-body">{work.year}</p>
        )}
      </div>
    </Link>
  );
}

export default function Person() {
  const { provider, id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    setErrorStatus(null);
    personApi
      .get(provider, id)
      .then((res) => setData(res.data))
      .catch((err) => {
        setErrorStatus(err.response?.status === 404 ? 404 : 'unreachable');
      })
      .finally(() => setLoading(false));
  }, [provider, id]);

  useEffect(load, [load]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Spinner />
      </div>
    );
  }

  if (errorStatus === 404) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-32 px-4 text-center" role="status" aria-live="polite">
        <h1 className="font-display text-[26px] text-prose-primary tracking-[-0.01em]">
          Couldn&rsquo;t find this person.
        </h1>
        <p className="text-prose-secondary font-body italic max-w-[480px]">
          This entry isn&rsquo;t in our archive &mdash; it may have been removed or never indexed.
        </p>
        <Button as={Link} to="/" variant="secondary" size="md">
          Back home
        </Button>
      </div>
    );
  }

  if (errorStatus) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-32 px-4 text-center" role="status" aria-live="polite">
        <h1 className="font-display text-[26px] text-prose-primary tracking-[-0.01em]">
          Couldn&rsquo;t load this right now.
        </h1>
        <p className="text-prose-secondary font-body italic max-w-[480px]">
          The connection&rsquo;s quiet for a moment. It&rsquo;s worth trying again.
        </p>
        <Button variant="primary" size="md" onClick={load}>
          Try again
        </Button>
      </div>
    );
  }

  const person = data?.person;
  const works = data?.works ?? { movie: [], tv: [], anime: [], book: [] };
  const lifespan = lifespanText(person?.birthday, person?.deathday);
  const allEmpty = ['movie', 'tv', 'anime', 'book'].every(
    (k) => (works[k] ?? []).length === 0
  );

  return (
    <div className="max-w-[1100px] mx-auto px-5 md:px-8 py-10 md:py-14">
      {/* Header */}
      <header className="mb-12 flex flex-col md:flex-row gap-6 md:gap-10 md:items-start">
        <Avatar
          src={person?.photoUrl}
          initials={person?.name}
          alt={person?.name}
          size="xl"
          className="mx-auto md:mx-0"
        />
        <div className="flex-1 min-w-0 space-y-4">
          {lifespan && (
            <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium">
              {lifespan}
            </p>
          )}
          <h1 className="font-display font-normal text-[32px] md:text-[44px] tracking-[-0.01em] text-prose-primary leading-[1.1]">
            {person?.name || 'Unknown'}
          </h1>
          {person?.bio && (
            <p className="text-body-l text-prose-secondary max-w-[620px] font-body leading-[1.75] whitespace-pre-line">
              {person.bio}
            </p>
          )}
        </div>
      </header>

      {allEmpty ? (
        <div className="text-center py-24 space-y-4">
          <p className="text-prose-secondary font-body italic">
            No works found under this name.
          </p>
          <Link
            to="/"
            className="text-lavender hover:text-lavender-hover font-body transition-colors duration-200 text-[14px]"
          >
            ← Back home
          </Link>
        </div>
      ) : (
        <div className="space-y-12">
          {['movie', 'tv', 'anime', 'book'].map((kind) => {
            const list = works[kind] ?? [];
            if (list.length === 0) return null;
            return (
              <section key={kind} className="space-y-6">
                <h2 className="font-display italic text-[22px] leading-[1.3] text-prose-primary">
                  {SECTION_LABELS[kind]}
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-5">
                  {list.map((work) => (
                    <WorkCard key={work.workId} kind={kind} work={work} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
