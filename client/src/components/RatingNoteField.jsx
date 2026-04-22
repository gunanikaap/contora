import { useEffect, useId, useRef, useState } from 'react';

const SAVED_FLASH_MS = 1500;

export default function RatingNoteField({ currentNote = '', onSave, disabled = false }) {
  const id = useId();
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
    <div className="space-y-1 w-full max-w-md">
      <label htmlFor={id} className="text-xs text-gray-500">
        Notes (optional)
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={handleBlur}
        disabled={disabled}
        maxLength={500}
        placeholder="What did you think?"
        rows={3}
        className="w-full bg-gray-900 border border-gray-700 rounded p-2 text-sm text-gray-100 placeholder-gray-600 disabled:opacity-50 resize-y focus:outline-none focus:border-indigo-500"
      />
      <div className="flex items-center justify-between text-xs">
        <span>
          {savedFlash && <span className="text-emerald-400">Saved</span>}
          {error && <span className="text-red-400">{error}</span>}
        </span>
        <span className="text-gray-500">{value.length} / 500</span>
      </div>
    </div>
  );
}
