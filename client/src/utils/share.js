// Native share where supported (mobile browsers expose system share sheets),
// clipboard fallback otherwise. Returns 'shared' | 'copied' | 'cancelled'.
// Throws on real errors (clipboard permission denied, etc.) so the caller can
// surface a literary error message.
export async function shareOrCopy({ title, text, url }) {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (err) {
      if (err && err.name === 'AbortError') return 'cancelled';
      // Fall through to clipboard if the OS share sheet errored on something
      // recoverable (some browsers fail with NotAllowedError when not in a
      // user gesture; clipboard works without that constraint).
    }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(url);
    return 'copied';
  }
  throw new Error('No clipboard or share API available');
}
