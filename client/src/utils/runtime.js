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
      const episodeRuntime = details?.episode_run_time?.[0];
      if (episodeRuntime && episodeRuntime > 0) return episodeRuntime;

      // Fallback: some TMDB TV entries have empty episode_run_time but
      // carry runtime on the most recent episode's metadata.
      const lastEpisodeRuntime = details?.last_episode_to_air?.runtime;
      if (lastEpisodeRuntime && lastEpisodeRuntime > 0) return lastEpisodeRuntime;

      return null;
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

// Filter buckets for the Watchlist runtime filter. test() takes minutes
// (number) or null; returns true when the entry should be included.
// Items with null runtime are hidden under every bucket except 'any'.
export const RUNTIME_BUCKETS = [
  { key: 'any', label: 'Any length', test: () => true },
  { key: 'under_90', label: 'Under 90 min', test: (min) => min !== null && min <= 90 },
  { key: 'under_120', label: 'Under 2 hours', test: (min) => min !== null && min <= 120 },
  { key: 'over_120', label: 'Over 2 hours', test: (min) => min !== null && min > 120 },
];
