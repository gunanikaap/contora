import { useState, useEffect, useRef } from 'react';
import Button from '../ui/Button.jsx';

// Third clone in the report-dialog family (Variant report → Comment
// report → Reply report). When a fourth lands, that's the moment to
// extract a shared <ReportDialog title="…" reasons={[…]}/> primitive
// instead of cloning a fourth time. Today's three are similar enough
// that the duplication still beats premature abstraction.

const REASONS = [
  { value: 'spam',      label: 'Spam' },
  { value: 'offensive', label: 'Offensive' },
  { value: 'hateful',   label: 'Hateful' },
  { value: 'sexual',    label: 'Sexual content' },
  { value: 'other',     label: 'Other' },
];

export default function ReportVariantReplyDialog({ open, onSubmit, onCancel }) {
  const [reason, setReason] = useState('spam');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!open) {
      setReason('spam');
      setNote('');
      setBusy(false);
      setError('');
    }
  }, [open]);

  // Escape closes (matches the pattern in ReportCommentDialog).
  useEffect(() => {
    if (!open) return undefined;
    function handleKey(e) {
      if (e.key === 'Escape' && !busy) onCancel();
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await onSubmit({ reason, note: note.trim() });
    } catch (err) {
      const msg = err?.response?.data?.error
        ?? err?.response?.data?.errors?.[0]?.msg
        ?? "Couldn't report. Try again.";
      setError(msg);
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4 backdrop-blur-[10px]"
      style={{ background: 'rgba(10, 11, 20, 0.7)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        className="bg-bg-surface border-[0.5px] border-border-subtle rounded-xl p-6 sm:p-8 max-w-[480px] w-full"
      >
        <h2 className="font-display text-[20px] text-prose-primary mb-4">
          Report this reply
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <fieldset className="space-y-2">
            <legend className="text-[12px] uppercase tracking-[0.1em] text-prose-tertiary font-body mb-1">
              Reason
            </legend>
            {REASONS.map((r) => (
              <label key={r.value} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="reason"
                  value={r.value}
                  checked={reason === r.value}
                  onChange={() => setReason(r.value)}
                  className="accent-lavender"
                  disabled={busy}
                />
                <span className="text-[14px] text-prose-secondary font-body">{r.label}</span>
              </label>
            ))}
          </fieldset>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Anything else? (optional)"
            maxLength={500}
            rows={3}
            disabled={busy}
            className="w-full bg-bg-elevated border-[0.5px] border-border-subtle rounded-lg px-4 py-3 text-[14px] font-body text-prose-primary placeholder:text-prose-muted focus:outline-none focus:border-lavender resize-none disabled:opacity-50"
          />
          {error && (
            <p className="text-[12px] text-state-danger font-body" role="alert">
              {error}
            </p>
          )}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="text-[13px] text-prose-tertiary hover:text-prose-secondary font-body disabled:opacity-50"
            >
              Cancel
            </button>
            <Button type="submit" variant="primary" size="sm" disabled={busy}>
              {busy ? 'Reporting…' : 'Report'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
