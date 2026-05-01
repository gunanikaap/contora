import { memo } from 'react';
import { Link } from 'react-router-dom';

// Person tile for search results. Visual peer of SearchCard but with a
// circular avatar instead of a poster. Links to the existing Person page
// (/person/tmdb/:id) which renders their full filmography across movies,
// TV, and — if their TMDB id happens to overlap with Jikan or Google
// Books data — anime and books too. Currently TMDB-only at the search
// level; other providers don't surface people in search.

const TMDB_IMAGE = 'https://image.tmdb.org/t/p/w300';

function profileSrc(profilePath) {
  return profilePath ? `${TMDB_IMAGE}${profilePath}` : null;
}

function PersonCard({ person }) {
  const src = profileSrc(person.profilePath);
  return (
    <Link
      to={`/person/tmdb/${person.id}`}
      className="group flex flex-col items-center text-center gap-2"
    >
      <div className="w-full aspect-square rounded-full overflow-hidden bg-bg-elevated border-[0.5px] border-border-subtle group-hover:border-border-muted transition-colors duration-200">
        {src ? (
          <img
            src={src}
            alt={person.name}
            loading="lazy"
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-prose-muted text-[12px] font-body italic">
            No photo
          </div>
        )}
      </div>
      <div className="space-y-0.5 px-2 pb-2">
        <p className="font-display text-[14px] md:text-[15px] text-prose-primary leading-tight line-clamp-2 group-hover:text-lavender transition-colors duration-200">
          {person.name}
        </p>
        <p className="text-[11px] text-prose-tertiary uppercase tracking-[0.08em] font-body">
          {person.knownFor}
        </p>
      </div>
    </Link>
  );
}

export default memo(PersonCard);
