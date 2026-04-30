import { useEffect, useRef, useState } from 'react';
import Textarea from '../ui/Textarea.jsx';
import Button from '../ui/Button.jsx';
import { COMMENT_MAX_LENGTH } from '../../utils/commentLimits.js';

// Inline reply composer. Smaller variant of CommentComposer, with three
// differences:
//   - has a Cancel button (closes via onCancel)
//   - signals success to the parent (parent decides to close, not us)
//   - placeholder mentions the parent's author when provided
//
// Auto-focuses on mount so clicking Reply lands the cursor in the textarea
// without an extra click.
//
// Props:
//   onSubmit(body) → Promise<Comment>   from CommentList → addReply
//   onCancel()                          closes the composer in the parent
//   parentUsername                      optional, drives the placeholder

export default function CommentReplyComposer({ onSubmit, onCancel, parentUsername }) {
  const [value, setValue] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const textareaRef = useRef(null);

  // Auto-focus on mount. Wrapped in setTimeout to defer past the React
  // render cycle so the focus call hits the actually-mounted textarea
  // rather than racing with the wrapping component's own focus logic.
  useEffect(() => {
    const t = setTimeout(() => textareaRef.current?.focus?.(), 0);
    return () => clearTimeout(t);
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(trimmed);
      // Parent owns close — we just signal success by letting the await
      // resolve. The parent's onSubmit wrapper handles state cleanup.
      // We DO clear our own textarea defensively in case the parent
      // chooses not to unmount us immediately.
      setValue('');
    } catch (err) {
      const message =
        err?.response?.data?.error
        ?? err?.response?.data?.errors?.[0]?.msg
        ?? "Couldn't post your reply. Try again.";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Escape' && !submitting) {
      e.preventDefault();
      onCancel();
    }
  }

  const trimmedLength = value.trim().length;
  const canSubmit = trimmedLength > 0 && trimmedLength <= COMMENT_MAX_LENGTH && !submitting;

  const placeholder = parentUsername
    ? `Reply to @${parentUsername}…`
    : 'Write a reply…';

  return (
    <form onSubmit={handleSubmit} className="ml-8 mt-2 mb-3 space-y-2">
      <Textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        rows={2}
        maxLength={COMMENT_MAX_LENGTH}
        showCounter
        error={error}
        disabled={submitting}
      />
      <div className="flex items-center justify-end gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="sm"
          disabled={!canSubmit}
        >
          {submitting ? 'Posting…' : 'Reply'}
        </Button>
      </div>
    </form>
  );
}
