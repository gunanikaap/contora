// Per DESIGN_SYSTEM.md §2.4.
// Specialized chip for the four content types. Inline style is used for
// the per-type color/background since two of the four tones (anime, book)
// aren't exposed as Tailwind color tokens.

const TYPE_LABELS = { film: 'FILM', tv: 'TV', anime: 'ANIME', book: 'BOOK' };

const TYPE_STYLES = {
  film:  { color: '#A98CE6', backgroundColor: 'rgba(169, 140, 230, 0.15)' },
  tv:    { color: '#6BE6D9', backgroundColor: 'rgba(107, 230, 217, 0.12)' },
  anime: { color: '#D9A8E6', backgroundColor: 'rgba(217, 168, 230, 0.12)' },
  book:  { color: '#E6D19A', backgroundColor: 'rgba(230, 209, 154, 0.10)' },
};

export default function ChipType({ type, className = '' }) {
  const style = TYPE_STYLES[type];
  if (!style) return null;
  return (
    <span
      className={`inline-flex items-center font-body font-medium uppercase tracking-[0.12em] text-[10px] px-[9px] py-[3px] rounded-full ${className}`.trim()}
      style={style}
    >
      {TYPE_LABELS[type]}
    </span>
  );
}
