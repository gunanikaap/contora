import { useState } from 'react';

// Per DESIGN_SYSTEM.md §7.6.
// Sizes: sm 14px (cards), md 18px (rows), lg 22px (detail).
// API matches the legacy RatingStars: pass `onRate(value)` to make
// the stars clickable; omit (or pass readOnly) for display-only.

const SIZE_CLASSES = {
  sm: 'text-[14px]',
  md: 'text-[18px]',
  lg: 'text-[22px]',
};

const STARS = [1, 2, 3, 4, 5];

export default function StarRating({
  value = 0,
  size = 'md',
  onRate,
  readOnly = false,
  className = '',
}) {
  const [hovered, setHovered] = useState(null);
  const interactive = !readOnly && typeof onRate === 'function';
  const display = hovered ?? value;
  const sizeClass = SIZE_CLASSES[size] ?? SIZE_CLASSES.md;

  return (
    <div
      className={`inline-flex tracking-[4px] leading-none ${sizeClass} ${className}`.trim()}
      onMouseLeave={interactive ? () => setHovered(null) : undefined}
    >
      {STARS.map((star) => {
        const filled = display >= star;
        return (
          <button
            key={star}
            type="button"
            disabled={!interactive}
            onClick={() => interactive && onRate(star)}
            onMouseEnter={interactive ? () => setHovered(star) : undefined}
            className={`${interactive ? 'cursor-pointer' : 'cursor-default'} transition-colors duration-200 ease-gentle ${filled ? 'text-cyan-accent' : 'text-prose-muted'}`}
            aria-label={`Rate ${star} star${star !== 1 ? 's' : ''}`}
          >
            {filled ? '★' : '☆'}
          </button>
        );
      })}
    </div>
  );
}
