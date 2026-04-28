import { useEffect, useId, useRef, useState } from 'react';
import Button from './ui/Button.jsx';

const SAVED_FLASH_MS = 1500;
const MAX_LENGTH = 500;

// Three visible states:
//
//   1. has-note + not-editing   → collapse view (static text + Edit note btn)
//   2. empty + not-editing      → editor view, no Cancel button
//   3. editing                   → editor view, with Cancel button
//
// Initial isEditing is always false. Empty-load → State 2 (no Cancel).
// Non-empty load → State 1 (collapse). State 3 is reached only via the
// Edit-note button click in State 1. After a non-empty save, the editor
// collapses back to State 1 with the new value. Empty saves (clearing)
// stay in State 2 — the user explicitly removed the note rather than
// authoring one, so re-entering "I want to add a note" shouldn't need
// an extra click.

export default function RatingNoteField({ currentNote = '', onSave, disabled = false }) {
  const [value, setValue] = useState(currentNote);
  const [isEditing, setIsEditing] = useState(false);
  const [originalAtEditStart, setOriginalAtEditStart] = useState(currentNote ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [justSavedAt, setJustSavedAt] = useState(null);
  const [error, setError] = useState(null);
  const flashTimerRef = useRef(null);
  const textareaRef = useRef(null);
  const id = useId();

  // Re-sync local state when the parent's currentNote changes (initial mount,
  // fresh fetch, or successful save propagating back through parent state).
  // Always resets edit mode to false so the natural post-update state is the
  // collapse view for non-empty notes, or the empty-default editor for empty.
  useEffect(() => {
    setValue(currentNote);
    setIsEditing(false);
    setOriginalAtEditStart(currentNote ?? '');
  }, [currentNote]);

  // Auto-grow: shrink to natural empty height, then expand to scrollHeight.
  // Fires on value change and on mode change (collapse→edit remounts the
  // textarea, which needs initial sizing). Guard against running while in
  // collapse view since the textarea isn't rendered there.
  useEffect(() => {
    if (!textareaRef.current) return;
    textareaRef.current.style.height = 'auto';
    textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
  }, [value, isEditing]);

  useEffect(() => () => {
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
  }, []);

  const isUnchanged = value === currentNote;

  function handleEnterEdit() {
    setOriginalAtEditStart(currentNote);
    setValue(currentNote);
    setIsEditing(true);
    setError(null);
    setJustSavedAt(null);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
  }

  function handleCancelEdit() {
    setValue(originalAtEditStart);
    setError(null);
    setJustSavedAt(null);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    // Collapse back to State 1 only if there was a saved note to revert to.
    // If originalAtEditStart was empty (user was in empty-default and typed),
    // stay in editor — branches 2/3 render the State-2 empty-default view.
    if (originalAtEditStart) {
      setIsEditing(false);
    }
  }

  async function handleSaveNote() {
    if (isUnchanged || isSaving) return;
    setError(null);
    setIsSaving(true);
    try {
      await onSave(value);
      setJustSavedAt(Date.now());
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => setJustSavedAt(null), SAVED_FLASH_MS);
      // Collapse to State 1 after a successful save with non-empty content.
      // Clearing (empty save) stays in editor — see component-level comment.
      if (value.trim().length > 0) {
        setIsEditing(false);
      }
    } catch {
      setError('Could not save — try again');
    } finally {
      setIsSaving(false);
    }
  }

  const buttonLabel = isSaving
    ? 'Saving…'
    : justSavedAt
      ? 'Saved'
      : 'Save note';

  const wrapperClasses = 'w-full max-w-md';

  // Branch 1 — State 1: collapse view (has-note, not-editing).
  if (!isEditing && currentNote) {
    return (
      <div className={wrapperClasses}>
        <p className="block text-[12px] text-prose-tertiary uppercase tracking-[0.1em] mb-2 font-body font-medium">
          Your note
        </p>
        <p className="text-[14px] leading-relaxed text-prose-primary font-body whitespace-pre-wrap break-words">
          {currentNote}
        </p>
        <div className="mt-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleEnterEdit}
            disabled={disabled}
          >
            Edit note
          </Button>
        </div>
      </div>
    );
  }

  // Branches 2 & 3 — editor view. Visual classes lifted from the shared
  // Textarea primitive minus `resize-y` and `min-h-[84px]`; auto-grow +
  // rows={2} replace those.
  const textareaClasses = [
    'block w-full bg-bg-elevated border-[0.5px] rounded-lg',
    'text-prose-primary placeholder:text-prose-tertiary',
    'px-4 py-[14px] text-[14px] font-body',
    'transition-colors duration-200 ease-gentle focus:outline-none',
    'resize-none',
    error
      ? 'border-state-danger focus:border-state-danger'
      : 'border-border-subtle focus:border-lavender',
    disabled ? 'text-prose-muted border-border-subtle/50 cursor-not-allowed' : '',
  ].filter(Boolean).join(' ');

  return (
    <div className={wrapperClasses}>
      <label
        htmlFor={id}
        className="block text-[12px] text-prose-tertiary uppercase tracking-[0.1em] mb-2 font-body font-medium"
      >
        Your note
      </label>
      <textarea
        id={id}
        ref={textareaRef}
        rows={2}
        disabled={disabled}
        maxLength={MAX_LENGTH}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="How did you feel after finishing?"
        className={textareaClasses}
      />
      {error && (
        <p className="text-[11px] text-state-danger font-body mt-1">{error}</p>
      )}
      <div
        className="flex items-center justify-between mt-2"
        role="status"
        aria-live="polite"
      >
        <div className="flex gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={handleSaveNote}
            disabled={isUnchanged || isSaving || disabled}
          >
            {buttonLabel}
          </Button>
          {isEditing && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCancelEdit}
              disabled={isSaving}
            >
              Cancel
            </Button>
          )}
        </div>
        <span className="text-[11px] text-prose-muted font-body">
          {value.length} / {MAX_LENGTH}
        </span>
      </div>
    </div>
  );
}
