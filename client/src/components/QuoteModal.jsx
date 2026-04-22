import { useEffect, useRef, useState } from 'react';

const MAX_TEXT = 2000;
const MAX_CONTEXT = 200;
const MAX_SPEAKER = 100;

export default function QuoteModal({ open, initialQuote, onSave, onClose }) {
  const isEdit = Boolean(initialQuote);
  const [text, setText] = useState('');
  const [context, setContext] = useState('');
  const [speaker, setSpeaker] = useState('');
  const [saving, setSaving] = useState(false);

  const textareaRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Reset form on open — fresh for add, pre-filled for edit.
  useEffect(() => {
    if (!open) return;
    setText(initialQuote?.text ?? '');
    setContext(initialQuote?.context ?? '');
    setSpeaker(initialQuote?.speaker ?? '');
    setSaving(false);
    const t = setTimeout(() => textareaRef.current?.focus(), 0);
    return () => clearTimeout(t);
  }, [open, initialQuote]);

  // Escape closes, but not while a save is in flight (would strand the request).
  useEffect(() => {
    if (!open) return;
    function handleKey(e) {
      if (e.key === 'Escape' && !saving) onCloseRef.current();
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, saving]);

  if (!open) return null;

  const trimmed = text.trim();
  const textLen = text.length;
  const overLimit = textLen > MAX_TEXT;
  const canSave = !saving && trimmed.length > 0 && !overLimit;

  async function handleSave() {
    if (!canSave) return;
    setSaving(true);
    try {
      await onSave({ text: trimmed, context: context.trim(), speaker: speaker.trim() });
      // Parent unmounts us on success. If it chose to keep us mounted (rare),
      // the next open-cycle's reset effect will clear `saving`.
    } catch {
      // Parent surfaces the error. We stay open so the typed text isn't lost.
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
      onClick={saving ? undefined : onClose}
    >
      <div
        className="bg-gray-900 border border-gray-700 rounded-lg p-6 max-w-lg w-full space-y-4"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quote-modal-title"
      >
        <p id="quote-modal-title" className="text-white font-medium">
          {isEdit ? 'Edit quote' : 'Add quote'}
        </p>

        <div className="space-y-1">
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            placeholder="The quote text..."
            className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-2 text-gray-100 text-sm focus:outline-none focus:border-indigo-500 resize-y"
            aria-label="Quote text"
          />
          <div className="flex justify-end text-xs">
            <span className={overLimit ? 'text-red-400' : 'text-gray-500'}>
              {textLen} / {MAX_TEXT}
            </span>
          </div>
        </div>

        <input
          type="text"
          value={context}
          onChange={(e) => setContext(e.target.value)}
          maxLength={MAX_CONTEXT}
          placeholder="e.g. Chapter 5, Act 2, Episode 3"
          className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-2 text-gray-100 text-sm focus:outline-none focus:border-indigo-500"
          aria-label="Context (optional)"
        />

        <input
          type="text"
          value={speaker}
          onChange={(e) => setSpeaker(e.target.value)}
          maxLength={MAX_SPEAKER}
          placeholder="Speaker or character name"
          className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-2 text-gray-100 text-sm focus:outline-none focus:border-indigo-500"
          aria-label="Speaker (optional)"
        />

        <div className="flex gap-2 pt-1">
          <button
            onClick={onClose}
            disabled={saving}
            className="flex-1 bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed text-gray-200 text-sm font-medium py-2 rounded transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!canSave}
            className="flex-1 bg-indigo-700 hover:bg-indigo-600 disabled:bg-indigo-900 disabled:cursor-not-allowed text-white text-sm font-medium py-2 rounded transition-colors"
          >
            {saving ? 'Saving…' : isEdit ? 'Update' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
