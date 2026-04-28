import { useEffect, useRef, useState } from 'react';
import Textarea from './ui/Textarea.jsx';

const SAVED_FLASH_MS = 1500;

export default function RatingNoteField({ currentNote = '', onSave, disabled = false }) {
  const [value, setValue] = useState(currentNote);
  const [savedFlash, setSavedFlash] = useState(false);
  const [error, setError] = useState(null);
  const flashTimerRef = useRef(null);

  // Re-sync local state when the parent's currentNote changes (e.g. fresh fetch).
  useEffect(() => {
    setValue(currentNote);
  }, [currentNote]);

  useEffect(() => () => {
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
  }, []);

  async function handleBlur() {
    if (value === currentNote) return;
    setError(null);
    try {
      await onSave(value);
      setSavedFlash(true);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => setSavedFlash(false), SAVED_FLASH_MS);
    } catch {
      setError('Could not save — try again');
    }
  }

  return (
    <div className="w-full max-w-md">
      <Textarea
        label="Your note"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={handleBlur}
        disabled={disabled}
        maxLength={500}
        showCounter
        placeholder="How did you feel after finishing?"
        error={error}
      />
      {/* Fixed-height row prevents layout shift as the Saved flash fades. */}
      <div className="h-4 text-right" role="status" aria-live="polite">
        <span
          className={`text-[11px] text-state-success font-body transition-opacity duration-200 ${
            savedFlash ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {savedFlash ? 'Saved' : ''}
        </span>
      </div>
    </div>
  );
}
