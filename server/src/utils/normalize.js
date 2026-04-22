// Unified-ranking helper for the cross-type recommender.
//
// Why percentile-rank-within-provider and not raw-rating comparison:
// Movies, TV (TMDB), anime (Jikan), and books (Google Books) all emit
// ratings on different scales with different populations. A 7.5 on Jikan
// is not the same signal as a 7.5 on TMDB — they measure different things
// against different voting pools. Comparing the raw numbers across providers
// would systematically over- or under-represent whichever provider happens
// to rate more generously. Percentile rank *within each provider's candidate
// pool* normalizes for that: the item's standing relative to peers in its
// own distribution is the only thing that crosses the boundary.
//
// Standard mid-rank percentile formula (handles ties by averaging positions):
//   PR = (count_below + 0.5 * count_equal) / n * 100
//
// `items` is never mutated. Items whose rating key is null / undefined /
// NaN get percentile `null` so callers can filter them out — this is how
// books without an averageRating drop out of the unified ranking.

export function percentileRankWithinProvider(items, ratingKey) {
  if (!Array.isArray(items) || items.length === 0) return [];

  const hasValidRating = (item) => {
    const v = item[ratingKey];
    return typeof v === 'number' && !Number.isNaN(v);
  };

  const validRatings = items.filter(hasValidRating).map((i) => i[ratingKey]);
  const n = validRatings.length;

  if (n === 0) {
    return items.map((item) => ({ ...item, _percentileRank: null }));
  }

  // Edge case: a single-item pool has no peers to rank against, so placing
  // it at the median (50th percentile) avoids either boosting or penalizing
  // a provider that happened to return just one match. The alternatives
  // (0 or 100) would systematically distort cross-provider merging.
  if (n === 1) {
    return items.map((item) => {
      if (!hasValidRating(item)) return { ...item, _percentileRank: null };
      return { ...item, _percentileRank: 50 };
    });
  }

  return items.map((item) => {
    if (!hasValidRating(item)) return { ...item, _percentileRank: null };
    const r = item[ratingKey];
    let countBelow = 0;
    let countEqual = 0;
    for (const v of validRatings) {
      if (v < r) countBelow += 1;
      else if (v === r) countEqual += 1;
    }
    const pr = ((countBelow + 0.5 * countEqual) / n) * 100;
    return { ...item, _percentileRank: pr };
  });
}
