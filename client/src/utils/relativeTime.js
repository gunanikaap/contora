// Compact relative-time formatter for comment timestamps. Five buckets:
//
//   < 1 min      → "just now"
//   < 1 hour     → "Nm ago"
//   < 1 day      → "Nh ago"
//   < 7 days     → "Nd ago"
//   ≥ 7 days     → "Mon D" (current year) or "Mon D, YYYY" (prior years)
//
// Hand-rolled rather than pulling in date-fns / dayjs — single consumer
// (Comments), bounded shape, ~30 lines vs. ~70KB. If date needs grow elsewhere
// in the app, swap to a library at that point.

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function relativeTime(input, now = Date.now()) {
  if (!input) return '';
  const ts = typeof input === 'string' ? new Date(input).getTime() : input;
  if (Number.isNaN(ts)) return '';

  const diffMs = now - ts;
  if (diffMs < 0) return 'just now'; // server clock skew defensively

  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return 'just now';

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;

  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h ago`;

  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay}d ago`;

  const date = new Date(ts);
  const month = MONTHS[date.getMonth()];
  const day = date.getDate();
  const year = date.getFullYear();
  const currentYear = new Date(now).getFullYear();

  return year === currentYear
    ? `${month} ${day}`
    : `${month} ${day}, ${year}`;
}
