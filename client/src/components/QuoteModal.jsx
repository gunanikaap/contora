import { useEffect, useId, useRef, useState } from 'react';
import Input from './ui/Input.jsx';
import Textarea from './ui/Textarea.jsx';
import Button from './ui/Button.jsx';

const MAX_TEXT = 2000;
const MAX_CONTEXT = 200;
const MAX_SPEAKER = 100;

export default function QuoteModal({ open, initialQuote, onSave, onClose, onDelete }) {
  const isEdit = Boolean(initialQuote);
  const [text, setText] = useState('');
  const [context, setContext] = useState('');
  const [speaker, setSpeaker] = useState('');
  const [saving, setSaving] = useState(false);

  const textareaId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const dialogRef = useRef(null);
  const triggerRef = useRef(null);

  // Reset form on open — fresh for add, pre-filled for edit.
  useEffect(() => {
    if (!open) return;
    setText(initialQuote?.text ?? '');
    setContext(initialQuote?.context ?? '');
    setSpeaker(initialQuote?.speaker ?? '');
    setSaving(false);
    const t = setTimeout(() => document.getElementById(textareaId)?.focus(), 0);
    return () => clearTimeout(t);
  }, [open, initialQuote, textareaId]);

  // Capture the element focused before the modal opened and restore focus to
  // it when the modal closes — so keyboard users land back on the trigger.
  useEffect(() => {
    if (!open) return;
    triggerRef.current = document.activeElement;
    return () => {
      if (triggerRef.current && typeof triggerRef.current.focus === 'function') {
        triggerRef.current.focus();
      }
    };
  }, [open]);

  // Escape closes (unless saving); Tab cycles within the dialog so focus can't
  // escape to the background while the modal is open.
  useEffect(() => {
    if (!open) return;
    function handleKey(e) {
      if (e.key === 'Escape' && !saving) {
        onCloseRef.current();
        return;
      }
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
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, saving]);

  if (!open) return null;

  const trimmed = text.trim();
  const overLimit = text.length > MAX_TEXT;
  const canSave = !saving && trimmed.length > 0 && !overLimit;

  async function handleSave() {
    if (!canSave) return;
    setSaving(true);
    try {
      await onSave({ text: trimmed, context: context.trim(), speaker: speaker.trim() });
    } catch {
      setSaving(false);
    }
  }

  function handleDelete() {
    if (saving) return;
    onDelete?.();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[10px]"
      style={{ backgroundColor: 'rgba(10, 11, 20, 0.7)' }}
      onClick={saving ? undefined : onClose}
    >
      <div
        ref={dialogRef}
        className="bg-bg-surface border-[0.5px] border-border-subtle rounded-xl p-8 max-w-[480px] w-full space-y-5"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quote-modal-title"
      >
        <div className="flex items-start justify-between gap-4">
          <h3
            id="quote-modal-title"
            className="font-display italic text-[22px] text-prose-primary leading-[1.3]"
          >
            {isEdit ? 'Edit quote' : 'Add a quote'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className="text-prose-tertiary hover:text-prose-primary transition-colors duration-200 text-[20px] leading-none w-5 h-5 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
          >
            ×
          </button>
        </div>

        <Textarea
          id={textareaId}
          label="Quote"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="The quote text…"
          maxLength={MAX_TEXT}
          showCounter
          error={overLimit ? `Quote must be ${MAX_TEXT} characters or fewer` : null}
        />

        <Input
          label="Context"
          value={context}
          onChange={(e) => setContext(e.target.value)}
          maxLength={MAX_CONTEXT}
          placeholder="e.g. Chapter 5, Act 2, Episode 3"
        />

        <Input
          label="Speaker"
          value={speaker}
          onChange={(e) => setSpeaker(e.target.value)}
          maxLength={MAX_SPEAKER}
          placeholder="Speaker or character name"
        />

        <div className="flex justify-end gap-3 pt-2">
          <Button
            variant="secondary"
            size="md"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={handleSave}
            disabled={!canSave}
          >
            {saving ? 'Saving…' : 'Save quote'}
          </Button>
        </div>

        {isEdit && onDelete && (
          <div className="pt-3 border-t-[0.5px] border-border-subtle">
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDelete}
              disabled={saving}
            >
              Delete quote
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
