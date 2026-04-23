import { Fragment } from 'react';
import { Link } from 'react-router-dom';

const ROLE_PHRASING = {
  Director: 'Directed by',
  Writer: 'Written by',
  Screenplay: 'Screenplay by',
  Creator: 'Created by',
  'Original Creator': 'Original work by',
  Author: 'By',
};

function rolePhrasing(role) {
  return ROLE_PHRASING[role] ?? `${role}:`;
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

function Avatar({ profileUrl, name }) {
  if (profileUrl) {
    return (
      <img
        src={profileUrl}
        alt={name}
        className="w-16 h-16 rounded-full object-cover mx-auto"
        loading="lazy"
      />
    );
  }
  const initial = (name || '?').trim().charAt(0).toUpperCase() || '?';
  return (
    <div className="w-16 h-16 rounded-full bg-gray-800 flex items-center justify-center mx-auto text-gray-500 text-lg font-bold">
      {initial}
    </div>
  );
}

export default function CastAndCrew({ credits }) {
  const cast = Array.isArray(credits?.cast) ? credits.cast : [];
  const crew = Array.isArray(credits?.crew) ? credits.crew : [];

  if (cast.length === 0 && crew.length === 0) return null;

  const crewGroups = [...groupCrewByRole(crew).entries()];

  return (
    <div className="mt-10 space-y-4">
      <h2 className="text-xl font-semibold">Cast &amp; Crew</h2>

      {crewGroups.length > 0 && (
        <div className="text-sm text-gray-400 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          {crewGroups.map(([role, members], i) => (
            <span key={role}>
              {i > 0 && <span className="text-gray-600 mr-2">·</span>}
              <span className="text-gray-500">{rolePhrasing(role)}</span>{' '}
              <span className="text-gray-200">
                {members.map((m, j) => (
                  <Fragment key={`${m.provider}:${m.id}`}>
                    {j > 0 && ', '}
                    <Link
                      to={personHref(m)}
                      className="hover:text-indigo-400 hover:underline"
                    >
                      {m.name}
                    </Link>
                  </Fragment>
                ))}
              </span>
            </span>
          ))}
        </div>
      )}

      {cast.length > 0 && (
        <div className="flex gap-4 overflow-x-auto pb-2">
          {cast.map((member) => (
            <Link
              key={`${member.provider}:${member.id}`}
              to={personHref(member)}
              className="shrink-0 w-20 text-center space-y-1 group"
            >
              <Avatar profileUrl={member.profileUrl} name={member.name} />
              <p className="text-xs text-gray-200 leading-tight group-hover:text-indigo-400">
                {member.name}
              </p>
              {member.character && (
                <p className="text-xs text-gray-500 leading-tight">{member.character}</p>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
