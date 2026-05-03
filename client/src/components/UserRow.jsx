import { Link } from 'react-router-dom';
import Avatar from './ui/Avatar.jsx';
import FollowButton from './FollowButton.jsx';

// Single-row user listing. Clickable avatar + clickable @username both
// route to /users/:username.
//
// Three optional slots, mutually exclusive on the trailing edge:
//   - meta: relative-time trailing text (used by follower/following lists)
//   - showFollow: render a per-row FollowButton (used by people-search)
// When both are passed, follow wins — the active control trumps a
// passive timestamp.
//
// `bio` slots a one-line truncated subtitle below the username. Used by
// people-search results; absent on follower/following rows so they keep
// their original single-line density.

export default function UserRow({
  user,
  meta,
  bio,
  showFollow = false,
  isFollowing = false,
  onFollowChange,
}) {
  return (
    <li className="bg-bg-surface border-[0.5px] border-border-subtle rounded-xl px-5 py-4 flex items-center gap-4 hover:border-border-muted transition-colors duration-200">
      <Link to={`/users/${user.username}`} className="shrink-0">
        <Avatar src={user.avatar} initials={user.username} alt={user.username} size="md" interactive />
      </Link>
      <div className="min-w-0 flex-1">
        <Link
          to={`/users/${user.username}`}
          className="block font-display text-[16px] text-prose-primary hover:text-lavender truncate transition-colors duration-200"
        >
          @{user.username}
        </Link>
        {bio && (
          <p className="text-[12px] text-prose-tertiary font-body truncate mt-0.5">
            {bio}
          </p>
        )}
      </div>
      {showFollow ? (
        <div className="shrink-0">
          <FollowButton
            username={user.username}
            isFollowing={isFollowing}
            onChange={onFollowChange}
          />
        </div>
      ) : meta ? (
        <span className="text-[12px] text-prose-tertiary font-body whitespace-nowrap shrink-0">
          {meta}
        </span>
      ) : null}
    </li>
  );
}
