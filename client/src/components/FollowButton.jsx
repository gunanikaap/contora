import { useState } from 'react';
import Button from './ui/Button.jsx';
import { usersApi } from '../api/users.js';
import { useToast } from './ui/Toast.jsx';

// Optimistic-toggle follow button. Parent owns isFollowing + followerCount
// state and passes them in; button mutates them on click and rolls back
// on error. Hover state swaps "Following" → "Unfollow" copy without
// changing the visual variant (secondary in both states) — a destructive
// color-flip felt heavy for a reversible action.
//
// Mount only when:
//   - viewer is logged in (caller checks useAuth().user)
//   - target is not the viewer (caller checks isMe === false)
// This component does not gate itself; the caller decides whether to render.

export default function FollowButton({
  username,
  isFollowing,
  onChange,   // (nextIsFollowing) => void; parent applies optimistic count update
}) {
  const [busy, setBusy] = useState(false);
  const [hovering, setHovering] = useState(false);
  const { showError } = useToast();

  async function handleClick() {
    if (busy) return;
    const next = !isFollowing;
    setBusy(true);
    onChange(next);  // optimistic — parent flips state immediately
    try {
      if (next) {
        await usersApi.follow(username);
      } else {
        await usersApi.unfollow(username);
      }
    } catch {
      onChange(!next);  // rollback
      showError(next ? "Couldn't follow. Try again." : "Couldn't unfollow. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const variant = isFollowing ? 'secondary' : 'primary';
  const label = isFollowing
    ? (hovering ? 'Unfollow' : 'Following')
    : 'Follow';

  return (
    <Button
      variant={variant}
      size="md"
      onClick={handleClick}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      disabled={busy}
    >
      {label}
    </Button>
  );
}
