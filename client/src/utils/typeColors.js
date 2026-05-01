// Single source of truth for the four per-workType accent colors.
// Used by ChipType (foreground + background of the type pill) and WorkCard
// (per-type border accent at 30% alpha).
//
// The four hexes match what was previously hardcoded inline in ChipType.jsx.
// Per-type background alphas are pre-computed (0.15/0.12/0.12/0.10) because
// they were tuned individually — a single shared alpha would shift two of
// the four pills from their established appearance.
//
// `border` is the bare hex; consumers append an alpha suffix (e.g. '4D' for
// 30% via 8-digit hex, or convert to rgba) when applying.

export const TYPE_COLORS = {
  movie:  { pill: '#A98CE6', pillBg: 'rgba(169, 140, 230, 0.15)', border: '#A98CE6' },
  tv:     { pill: '#6BE6D9', pillBg: 'rgba(107, 230, 217, 0.12)', border: '#6BE6D9' },
  anime:  { pill: '#D9A8E6', pillBg: 'rgba(217, 168, 230, 0.12)', border: '#D9A8E6' },
  book:   { pill: '#E6D19A', pillBg: 'rgba(230, 209, 154, 0.10)', border: '#E6D19A' },
  // Person tone — warm coral, distinct from anime's cooler pink-violet and
  // book's yellow. Used by the People category chip on the Search page;
  // ChipType doesn't render person pills (PersonCard has its own layout).
  person: { pill: '#E6B89A', pillBg: 'rgba(230, 184, 154, 0.12)', border: '#E6B89A' },
};
