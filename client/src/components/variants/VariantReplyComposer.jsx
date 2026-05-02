import { useState } from 'react';
import Button from '../ui/Button.jsx';
import { COMMENT_MAX_LENGTH } from '../../utils/commentLimits.js';

// Mirrors CommentComposer with the cuts: no parentId branching (replies
// always parent on the variant directly), no edit-mode pre-fill (no
// edit endpoint). Reuses COMMENT_MAX_LENGTH so reply caps stay in sync
// with comments.

export default function VariantReplyComposer({ onSubmit, onCancel, busy = false }) {
  const [body, setBody] = useState('');
  const [error, setError] = useState('');

  const trimmed = body.trim();
  const valid = trimmed.length >= 1 && trimmed.length <= COMMENT_MAX_LENGTH;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!valid || busy) return;
    setError('');
    try {
      await onSubmit(trimmed);
      setBody('');
    } catch (err) {
      const msg = err?.response?.data?.error
        ?? err?.response?.data?.errors?.[0]?.msg
        ?? "Couldn't post. Try again.";
      setError(msg);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Reply&hellip;"
        maxLength={COMMENT_MAX_LENGTH}
        rows={3}
        disabled={busy}
        className="w-full bg-bg-elevated border-[0.5px] border-border-subtle rounded-lg px-4 py-3 text-[14px] font-body text-prose-primary placeholder:text-prose-muted focus:outline-none focus:border-lavender resize-none disabled:opacity-50"
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] text-prose-tertiary font-body">
          {trimmed.length} / {COMMENT_MAX_LENGTH}
        </span>
        <div className="flex items-center gap-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="text-[13px] text-prose-tertiary hover:text-prose-secondary font-body disabled:opacity-50"
            >
              Cancel
            </button>
          )}
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={!valid || busy}
          >
            {busy ? 'Posting…' : 'Post reply'}
          </Button>
        </div>
      </div>
      {error && (
        <p className="text-[12px] text-state-danger font-body" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
