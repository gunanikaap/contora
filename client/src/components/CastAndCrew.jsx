import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import Avatar from './ui/Avatar.jsx';

const ROLE_PHRASING = {
  Director: 'Directed by',
  Writer: 'Written by',
  Screenplay: 'Screenplay by',
  Creator: 'Created by',
  'Original Creator': 'Original work by',
  Author: 'By',
};

function rolePhrasing(role) {
  return ROLE_PHRASING[role] ?? role;
}

function personHref(member) {
  return `/person/${member.provider}/${encodeURIComponent(member.id)}`;
}

function groupCrewByRole(crew) {
  const groups = new Map();
  for (const member of crew) {
    if (!groups.has(member.role)) groups.set(member.role, []);
    groups.get(member.role).push(member);
  }
  return groups;
}

function sectionTitle(hasCast, hasCrew) {
  if (hasCast && hasCrew) return 'Cast & crew';
  if (hasCast) return 'Cast';
  return 'Credits';
}

export default function CastAndCrew({ credits }) {
  const cast = Array.isArray(credits?.cast) ? credits.cast : [];
  const crew = Array.isArray(credits?.crew) ? credits.crew : [];

  if (cast.length === 0 && crew.length === 0) return null;

  const crewGroups = [...groupCrewByRole(crew).entries()];

  return (
    <div className="space-y-6">
      <h3 className="font-display italic text-[22px] leading-[1.3] text-prose-primary">
        {sectionTitle(cast.length > 0, crew.length > 0)}
      </h3>

      {crewGroups.length > 0 && (
        <div className="flex flex-wrap gap-x-8 gap-y-4">
          {crewGroups.map(([role, members]) => (
            <div key={role}>
              <p className="text-[10px] uppercase tracking-[0.15em] text-prose-tertiary font-body font-medium">
                {rolePhrasing(role)}
              </p>
              <p className="text-[14px] font-body font-medium text-prose-primary mt-1">
                {members.map((m, j) => (
                  <Fragment key={`${m.provider}:${m.id}`}>
                    {j > 0 && <span className="text-prose-tertiary">, </span>}
                    <Link
                      to={personHref(m)}
                      className="border-b-[0.5px] border-transparent hover:text-lavender hover:border-lavender transition-[color,border-color] duration-200 ease-gentle"
                    >
                      {m.name}
                    </Link>
                  </Fragment>
                ))}
              </p>
            </div>
          ))}
        </div>
      )}

      {cast.length > 0 && (
        <div
          role="region"
          aria-label="Cast"
          tabIndex={0}
          className="flex gap-5 overflow-x-auto pb-2 snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender rounded-md"
        >
          {cast.map((member) => (
            <Link
              key={`${member.provider}:${member.id}`}
              to={personHref(member)}
              className="shrink-0 w-[110px] text-center space-y-2 snap-start group"
            >
              <Avatar
                src={member.profileUrl}
                initials={member.name}
                alt={member.name}
                size="lg"
                interactive
                className="mx-auto"
              />
              <p className="text-[13px] font-body font-medium text-prose-primary leading-tight line-clamp-2 group-hover:text-lavender transition-colors duration-200 ease-gentle">
                {member.name}
              </p>
              {member.character && (
                <p className="text-[11px] italic text-prose-secondary leading-tight truncate font-body">
                  {member.character}
                </p>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
