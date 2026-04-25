// Unified loading indicator. Renders role="status" with a visually-hidden
// "Loading" label so screen readers announce the waiting state instead of
// silently watching an anonymous spinning div.
//
// Sizes:
//   sm — 20px, used inline inside buttons (e.g., Surprise's weather tile)
//   md — 40px, the default for page / section loading states

const SIZES = {
  sm: 'w-5 h-5 border-2',
  md: 'w-10 h-10 border-4',
};

export default function Spinner({ size = 'md', label = 'Loading', className = '' }) {
  const sizeClass = SIZES[size] ?? SIZES.md;
  return (
    <span
      role="status"
      className={`inline-block ${sizeClass} border-lavender border-t-transparent rounded-full animate-spin ${className}`.trim()}
    >
      <span className="sr-only">{label}</span>
    </span>
  );
}
