import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import Textarea from '../ui/Textarea.jsx';
import Button from '../ui/Button.jsx';
import { COMMENT_MAX_LENGTH } from '../../utils/commentLimits.js';

// Composer for new top-level comments. Reply composers (different placement,
// inline within a thread) live in CommentReplyComposer in 3E and share most
// of this logic — when 3E lands, the duplication will tell us whether to
// extract a base or keep the two as separate components for clarity. For now,
// just this one.
//
// Props:
//   onSubmit(body) → Promise<Comment>   from useComments.addComment
//
// The composer owns: textarea value, in-flight state, inline error string.
// It does NOT own the comment list — successful submission resolves with the
// created comment, the parent's mutator updates the thread, and this
// component's only side-effect is to clear its own state.

export default function CommentComposer({ onSubmit }) {
  const { user } = useAuth();
  const [value, setValue] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // Guest affordance — single line CTA, no form. Consistent with the rest
  // of the app's "no in-page redirect-to-login" pattern; the composer just
  // doesn't render and we tell the user where to go.
  if (!user) {
    return (
      <div className="border-[0.5px] border-border-subtle rounded-xl px-5 py-4 bg-bg-surface">
        <p className="text-[14px] font-body text-prose-secondary">
          <Link
            to="/login"
            className="text-lavender hover:text-lavender-hover transition-colors duration-200"
          >
            Log in
          </Link>{' '}
          to add a comment.
        </p>
      </div>
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed || submitting) return;

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(trimmed);
      setValue('');
    } catch (err) {
      // Precedence chain mirrors ParallelUniverseModal's error extraction.
      // 429s have a useful server-rendered string ("Too many comments. Try
      // again in Xs.") so they flow through the same path naturally.
      const message =
        err?.response?.data?.error
        ?? err?.response?.data?.errors?.[0]?.msg
        ?? "Couldn't post your comment. Try again.";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  const trimmedLength = value.trim().length;
  const canSubmit = trimmedLength > 0 && trimmedLength <= COMMENT_MAX_LENGTH && !submitting;

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Add a comment…"
        rows={2}
        maxLength={COMMENT_MAX_LENGTH}
        showCounter
        error={error}
        disabled={submitting}
      />
      <div className="flex items-center justify-end">
        <Button
          type="submit"
          variant="primary"
          size="sm"
          disabled={!canSubmit}
        >
          {submitting ? 'Posting…' : 'Post'}
        </Button>
      </div>
    </form>
  );
}
