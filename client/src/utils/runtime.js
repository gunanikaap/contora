// Per-type runtime estimation. Returns minutes (positive integer) or null
// when the source data lacks a usable runtime field. Called at save time
// from the four detail pages so the value is persisted into movieSnapshot.

const READING_TIME_PER_PAGE_MIN = 2;

export function estimateRuntime(workType, details) {
  if (!details) return null;
  switch (workType) {
    case 'movie': {
      const v = details.runtime;
      return Number.isFinite(v) && v > 0 ? Math.round(v) : null;
    }
    case 'tv': {
      const v = details.episode_run_time?.[0];
      return Number.isFinite(v) && v > 0 ? Math.round(v) : null;
    }
    case 'anime':
      return parseAnimeDuration(details.duration);
    case 'book': {
      const pages = details.page_count;
      return Number.isFinite(pages) && pages > 0
        ? Math.round(pages * READING_TIME_PER_PAGE_MIN)
        : null;
    }
    default:
      return null;
  }
}

// Jikan returns strings like "24 min per ep", "1 hr 30 min", "2 hr", "Unknown".
function parseAnimeDuration(str) {
  if (typeof str !== 'string' || str.trim() === '' || str === 'Unknown') return null;
  let total = 0;
  const hrMatch = str.match(/(\d+)\s*hr/i);
  const minMatch = str.match(/(\d+)\s*min/i);
  if (hrMatch) total += parseInt(hrMatch[1], 10) * 60;
  if (minMatch) total += parseInt(minMatch[1], 10);
  return total > 0 ? total : null;
}
