const IMG_BASE = 'https://image.tmdb.org/t/p/w500';

// Snapshot posters store either a TMDB relative path (/abc.jpg) or a full
// external URL (e.g. MyAnimeList for anime). This helper returns a src ready
// to drop into an <img>, or null if the caller should render a placeholder.
export function resolvePosterSrc(path) {
  if (!path) return null;
  if (path.startsWith('http')) return path;
  return `${IMG_BASE}${path}`;
}
