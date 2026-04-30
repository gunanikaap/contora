// Client-side mirror of server/src/config/moderation.js values used in UI
// validation, character counters, and edit-window display. Server-side limits
// remain authoritative — this file's purpose is to avoid magic numbers
// scattered across composer/editor/counter logic and to keep the UI message
// strings (e.g. "5 minutes") in one place.

export const COMMENT_MAX_LENGTH = 280;
export const EDIT_WINDOW_MS = 5 * 60 * 1000;
export const EDIT_WINDOW_LABEL = '5 minutes';
