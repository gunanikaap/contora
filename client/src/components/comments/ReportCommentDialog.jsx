import { useEffect, useId, useRef, useState } from 'react';
import { useToast } from '../ui/Toast.jsx';
import Button from '../ui/Button.jsx';
import Textarea from '../ui/Textarea.jsx';

const REASONS = [
  { value: 'spam',      label: 'Spam or self-promotion' },
  { value: 'offensive', label: 'Offensive language' },
  { value: 'hateful',   label: 'Hateful content' },
  { value: 'sexual',    label: 'Sexual content' },
  { value: 'other',     label: 'Something else' },
];

const NOTE_MAX = 500;

// Direct clone of ReportVariantDialog's shape with three string swaps and
// the API call extracted into an onSubmit prop. Doing it that way (rather
// than calling commentsApi directly) keeps useComments.reportComment as
// the single owner of the API call + local-state update — otherwise the
// dialog and the hook would both be calling the API on a single user
// action, double-spending the rate limit.
//
// Duplication of the modal scaffold (focus trap, backdrop, Escape, Tab
// cycle) with ReportVariantDialog is deliberate at this stage — see
// REPORT.md future work for the shared <ReportDialog> + <Modal> primitive
// refactor that will subsume this and the variant counterpart once both
// are in production.
//
// Props:
//   onSubmit({ reason, note }) → Promise<{ autoHidden, ... }>
//                                 fired on Submit; resolves with the
//                                 server response so we can read
//                                 autoHidden to pick the right toast
//   onClose()                   — close the dialog (called on backdrop /
//                                 ×, Escape, Cancel, after submit)
//   onReported({ autoHidden })  — optional parent reaction; the hook
//                                 has already updated local state by
//                                 the time this fires

export default function ReportCommentDialog({ onSubmit, onClose, onReported }) {
  const titleId = useId();
  const groupName = useId();
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const triggerRef = useRef(null);

  const [reason, setReason] = useState(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  const { showSuccess } = useToast();

  // Capture & restore the element focused before the dialog opened.
  useEffect(() => {
    triggerRef.current = document.activeElement;
    return () => {
      if (triggerRef.current && typeof triggerRef.current.focus === 'function') {
        triggerRef.current.focus();
      }
    };
  }, []);

  // Initial focus on the first radio + Escape close + Tab cycle.
  useEffect(() => {
    const t = setTimeout(() => {
      const firstRadio = dialogRef.current?.querySelector('input[type="radio"]');
      firstRadio?.focus?.();
    }, 0);
    function handleKey(e) {
      if (submitting) return;
      if (e.key === 'Escape') { onCloseRef.current(); return; }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll(
            'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener('keydown', handleKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener('keydown', handleKey);
    };
  }, [submitting]);

  async function handleSubmit(e) {
    e?.preventDefault?.();
    if (!reason) {
      setFormError('Pick a reason to send the report.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const result = await onSubmit({ reason, note: note.trim() });
      const autoHidden = Boolean(result?.autoHidden);
      if (autoHidden) {
        showSuccess('Enough community concern — this comment is hidden pending review.');
      } else {
        showSuccess('Report submitted.');
      }
      onReported?.({ autoHidden });
      onClose();
    } catch (err) {
      const status = err?.response?.status;
      if (status === 409) {
        setFormError("You've already reported this comment.");
      } else if (status === 400) {
        const msg =
          err?.response?.data?.error
          ?? err?.response?.data?.errors?.[0]?.msg
          ?? 'Could not submit. Try again.';
        setFormError(msg);
      } else {
        setFormError('Could not submit. Try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[10px]"
      style={{ backgroundColor: 'rgba(10, 11, 20, 0.7)' }}
      onClick={submitting ? undefined : onClose}
    >
      <div
        ref={dialogRef}
        className="bg-bg-surface border-[0.5px] border-border-subtle rounded-xl p-6 sm:p-8 max-w-[480px] w-full space-y-5"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h3
              id={titleId}
              className="font-display italic text-[22px] text-prose-primary leading-[1.3]"
            >
              Report this comment
            </h3>
            <p className="text-[13px] text-prose-tertiary font-body">
              Help keep the archive thoughtful.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close"
            className="text-prose-tertiary hover:text-prose-primary transition-colors duration-200 text-[20px] leading-none w-5 h-5 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {formError && (
            <p className="text-[14px] text-state-danger font-body" role="alert">
              {formError}
            </p>
          )}

          <fieldset className="space-y-2">
            <legend className="text-[12px] text-prose-tertiary uppercase tracking-[0.1em] mb-1 font-body font-medium">
              Reason
            </legend>
            {REASONS.map((opt) => (
              <label
                key={opt.value}
                className="flex items-center gap-3 text-[14px] text-prose-secondary font-body cursor-pointer select-none"
              >
                <input
                  type="radio"
                  name={groupName}
                  value={opt.value}
                  checked={reason === opt.value}
                  onChange={() => setReason(opt.value)}
                  disabled={submitting}
                  className="w-4 h-4 accent-lavender"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </fieldset>

          <Textarea
            label="Note (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Anything else that helps the reviewer."
            rows={3}
            maxLength={NOTE_MAX}
            showCounter
            disabled={submitting}
          />

          <div className="flex justify-end gap-3 pt-1">
            <Button
              variant="secondary"
              size="md"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={submitting || !reason}
            >
              {submitting ? 'Submitting…' : 'Submit report'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
