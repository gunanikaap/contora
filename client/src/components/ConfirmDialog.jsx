import { useEffect, useRef } from 'react';
import Button from './ui/Button.jsx';

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!open) return;

    // Capture focus position before the dialog steals it; restore on close.
    triggerRef.current = document.activeElement;

    // Focus the confirm button (rendered last in the dialog).
    const buttons = dialogRef.current?.querySelectorAll('button:not([disabled])') ?? [];
    if (buttons.length > 0) buttons[buttons.length - 1].focus();

    function handleKey(e) {
      if (e.key === 'Escape') {
        onCancelRef.current();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll('button:not([disabled])')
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
      document.removeEventListener('keydown', handleKey);
      if (triggerRef.current && typeof triggerRef.current.focus === 'function') {
        triggerRef.current.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  const confirmVariant = variant === 'danger' ? 'destructive' : 'primary';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[10px]"
      style={{ backgroundColor: 'rgba(10, 11, 20, 0.7)' }}
      onClick={onCancel}
    >
      <div
        ref={dialogRef}
        className="bg-bg-surface border-[0.5px] border-border-subtle rounded-xl p-8 max-w-[480px] w-full space-y-4"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
      >
        <h3
          id="confirm-dialog-title"
          className="font-display italic text-[22px] text-prose-primary leading-[1.3]"
        >
          {title}
        </h3>
        {message && (
          <p className="text-body text-prose-secondary font-body leading-[1.6]">
            {message}
          </p>
        )}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
          <Button variant="secondary" size="md" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button
            variant={confirmVariant}
            size="md"
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
