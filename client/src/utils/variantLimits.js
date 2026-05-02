// Shared limits + placeholders for the "What if…" variant feature.
// Source of truth for both the per-work page (/parallel/:workType/:workId)
// and the legacy ParallelUniverseModal (still used on detail pages until
// Phase B retires it, and on the hub for inline edit). Server-side
// validation owns the authoritative cap; these are mirror values for
// client-side UX and the maxLength attribute on inputs.

export const PROMPT_MIN = 3;
export const PROMPT_MAX = 200;
export const CONTENT_MIN = 10;
export const CONTENT_MAX = 1500;

// User types only the variable part — the inline "What if" prefix in the
// input field provides the framing. Placeholders shown as the natural
// continuation of "What if".
export const PROMPT_PLACEHOLDERS = [
  'Titanic had a different ending?',
  'this anime were set in space?',
  'Frodo never made it to Mordor?',
  'this book ended at chapter 5?',
];

// Strips a leading "What if" (case-insensitive, optional trailing whitespace
// and punctuation) from user-typed prompt content. Defensive — the inline
// UI prefix should make the convention obvious, but pasted text or edit
// pre-fills may include the prefix the user expects to be implicit.
export function stripWhatIfPrefix(text) {
  if (typeof text !== 'string') return '';
  return text.replace(/^\s*what\s+if\s*/i, '');
}
