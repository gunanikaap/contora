import { useEffect, useRef, useState } from 'react';
import Button from './ui/Button.jsx';

// Owner-side share-link manager. Used by all six shareable surfaces. The
// caller owns the URL state and passes async generate / revoke handlers; this
// component only manages the modal UI, copy flash, and busy state.
export default function ShareLinkModal({
  open,
  title = 'Share link',
  itemLabel,
  url,
  onGenerate,
  onRevoke,
  onClose,
}) {
  const [busy, setBusy] = useState(false);
  const [copiedFlash, setCopiedFlash] = useState(false);
  const [error, setError] = useState(null);
  const dialogRef = useRef(null);
  const triggerRef = useRef(null);
  const flashTimerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    triggerRef.current = document.activeElement;
    return () => {
      if (triggerRef.current && typeof triggerRef.current.focus === 'function') {
        triggerRef.current.focus();
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function handleKey(e) {
      if (e.key === 'Escape' && !busy) onClose();
      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll(
            'button:not([disabled]), [href], input:not([disabled])'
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
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, busy, onClose]);

  useEffect(() => () => {
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
  }, []);

  if (!open) return null;

  function flashCopied() {
    setCopiedFlash(true);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setCopiedFlash(false), 1500);
  }

  async function handleCopy() {
    if (!url) return;
    setError(null);
    try {
      await navigator.clipboard.writeText(url);
      flashCopied();
    } catch {
      setError('Couldn’t copy. Select the URL and copy it manually.');
    }
  }

  async function handleGenerate() {
    setBusy(true);
    setError(null);
    try {
      await onGenerate();
    } catch {
      setError('Couldn’t save the link. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRevoke() {
    setBusy(true);
    setError(null);
    try {
      await onRevoke();
    } catch {
      setError('Couldn’t revoke the link. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[10px]"
      style={{ backgroundColor: 'rgba(10, 11, 20, 0.7)' }}
      onClick={busy ? undefined : onClose}
    >
      <div
        ref={dialogRef}
        className="bg-bg-surface border-[0.5px] border-border-subtle rounded-xl p-8 max-w-[520px] w-full space-y-5"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-link-modal-title"
      >
        <div className="flex items-start justify-between gap-4">
          <h3
            id="share-link-modal-title"
            className="font-display italic text-[22px] text-prose-primary leading-[1.3]"
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            className="text-prose-tertiary hover:text-prose-primary transition-colors duration-200 text-[20px] leading-none w-5 h-5 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
          >
            ×
          </button>
        </div>

        {url ? (
          <>
            <p className="text-[13px] text-prose-secondary font-body italic">
              Anyone with this link can read your {itemLabel ?? 'archive item'}.
              Regenerate to invalidate the old link, or revoke to disable
              sharing.
            </p>
            <div className="flex gap-2">
              <input
                readOnly
                value={url}
                className="flex-1 bg-bg-elevated border-[0.5px] border-border-subtle rounded-lg text-prose-primary px-4 py-[14px] text-[13px] font-body focus:outline-none focus:border-lavender"
                onFocus={(e) => e.target.select()}
              />
              <Button variant="secondary" size="md" onClick={handleCopy} disabled={busy}>
                Copy
              </Button>
            </div>
            <div className="h-4 text-right" role="status" aria-live="polite">
              {copiedFlash && (
                <span className="text-[11px] text-state-success font-body">Copied!</span>
              )}
            </div>
            <div className="flex flex-wrap gap-3 pt-1">
              <Button variant="secondary" size="md" onClick={handleGenerate} disabled={busy}>
                Regenerate
              </Button>
              <Button variant="destructive" size="md" onClick={handleRevoke} disabled={busy}>
                Revoke
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-[13px] text-prose-secondary font-body italic">
              Sharing isn&rsquo;t on for this {itemLabel ?? 'item'} yet. Generate a
              link to make it readable to anyone you send it to.
            </p>
            <div className="flex justify-end pt-1">
              <Button variant="primary" size="md" onClick={handleGenerate} disabled={busy}>
                {busy ? 'Working…' : 'Generate link'}
              </Button>
            </div>
          </>
        )}

        {error && (
          <p className="text-[13px] text-state-danger font-body italic" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
