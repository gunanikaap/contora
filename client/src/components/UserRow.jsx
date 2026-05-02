import { Link } from 'react-router-dom';
import Avatar from './ui/Avatar.jsx';

// Single-row user listing. Clickable avatar + clickable @username both
// route to /users/:username. Optional `meta` slot for relative-time
// trailing text. No per-row Follow button this phase — viewers click
// through to the profile and follow from there. Per-row buttons are
// a Phase 4 enhancement when the search surface lands.

export default function UserRow({ user, meta }) {
  return (
    <li className="bg-bg-surface border-[0.5px] border-border-subtle rounded-xl px-5 py-4 flex items-center gap-4 hover:border-border-muted transition-colors duration-200">
      <Link to={`/users/${user.username}`} className="shrink-0">
        <Avatar src={user.avatar} initials={user.username} alt={user.username} size="md" interactive />
      </Link>
      <Link
        to={`/users/${user.username}`}
        className="font-display text-[16px] text-prose-primary hover:text-lavender truncate transition-colors duration-200"
      >
        @{user.username}
      </Link>
      {meta && (
        <span className="ml-auto text-[12px] text-prose-tertiary font-body whitespace-nowrap">
          {meta}
        </span>
      )}
    </li>
  );
}
