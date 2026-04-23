// Per DESIGN_SYSTEM.md §7.5.
// Sizes: sm 36px (nav), md 44px (inline), lg 80px (cast), xl 180px (person hero).
// Pass `src` for a photo, otherwise `initials` render in Fraunces lavender.
// `interactive` enables a 300ms border shift to lavender on hover.

const SIZE_CLASSES = {
  sm: 'w-9 h-9 text-base',
  md: 'w-11 h-11 text-lg',
  lg: 'w-20 h-20 text-2xl',
  xl: 'w-[180px] h-[180px] text-5xl',
};

function firstChar(str) {
  if (typeof str !== 'string') return '?';
  const trimmed = str.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : '?';
}

export default function Avatar({
  initials,
  src,
  alt = '',
  size = 'md',
  interactive = false,
  className = '',
}) {
  const base =
    'inline-flex items-center justify-center rounded-full overflow-hidden bg-bg-elevated border-[0.5px] border-border-muted shrink-0';
  const sizeClass = SIZE_CLASSES[size] ?? SIZE_CLASSES.md;
  const interactiveClass = interactive
    ? 'transition-colors duration-300 ease-gentle hover:border-lavender'
    : '';

  if (src) {
    return (
      <span
        className={`${base} ${sizeClass} ${interactiveClass} ${className}`.trim()}
      >
        <img
          src={src}
          alt={alt}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      </span>
    );
  }

  return (
    <span
      className={`${base} ${sizeClass} ${interactiveClass} font-display text-lavender ${className}`.trim()}
    >
      {firstChar(initials)}
    </span>
  );
}
