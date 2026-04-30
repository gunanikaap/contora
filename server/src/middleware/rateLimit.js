// In-memory rate limiter. Per-user time buckets, no Redis dependency. Acceptable
// at demo scale (single Node process); for multi-instance deploys we'd swap the
// store for Redis without changing the middleware contract.
//
// Usage:
//   router.post('/', requireAuth, rateLimit({ minute: 5, hour: 30 }), createComment);
//
// Configurable per-mount so we can apply different limits to different endpoints
// (e.g. lighter limits on likes if we ever extend this beyond comment creation).

const buckets = new Map(); // userId -> { minuteWindowStart, minuteCount, hourWindowStart, hourCount }

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

export function rateLimit({ minute, hour }) {
  return (req, res, next) => {
    if (!req.user?._id) {
      // Auth middleware should have populated req.user already; defensive default.
      return next();
    }
    const userId = String(req.user._id);
    const now = Date.now();

    let bucket = buckets.get(userId);
    if (!bucket) {
      bucket = {
        minuteWindowStart: now,
        minuteCount: 0,
        hourWindowStart: now,
        hourCount: 0,
      };
      buckets.set(userId, bucket);
    }

    // Slide the windows forward when they've expired.
    if (now - bucket.minuteWindowStart >= MINUTE_MS) {
      bucket.minuteWindowStart = now;
      bucket.minuteCount = 0;
    }
    if (now - bucket.hourWindowStart >= HOUR_MS) {
      bucket.hourWindowStart = now;
      bucket.hourCount = 0;
    }

    if (bucket.minuteCount >= minute) {
      const retryAfter = Math.ceil((MINUTE_MS - (now - bucket.minuteWindowStart)) / 1000);
      res.set('Retry-After', String(retryAfter));
      return res.status(429).json({
        error: `Too many comments. Try again in ${retryAfter}s.`,
      });
    }
    if (bucket.hourCount >= hour) {
      const retryAfter = Math.ceil((HOUR_MS - (now - bucket.hourWindowStart)) / 1000);
      res.set('Retry-After', String(retryAfter));
      return res.status(429).json({
        error: `Hourly comment limit reached. Try again in ${Math.ceil(retryAfter / 60)}m.`,
      });
    }

    bucket.minuteCount += 1;
    bucket.hourCount += 1;
    next();
  };
}

// Test hook — clears all bucket state. Used by integration tests; never called
// from production paths.
export function _resetRateLimitForTests() {
  buckets.clear();
}
