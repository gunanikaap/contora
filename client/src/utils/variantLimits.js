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

export const PROMPT_PLACEHOLDERS = [
  'What if Titanic had a different ending?',
  'What if this anime were set in space?',
  'What if Frodo never made it to Mordor?',
  'What if this book ended at chapter 5?',
];
