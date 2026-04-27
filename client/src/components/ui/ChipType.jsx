// Per DESIGN_SYSTEM.md §2.4.
// Specialized chip for the four content types. Inline style is used for
// the per-type color/background since two of the four tones (anime, book)
// aren't exposed as Tailwind color tokens.
//
// Color values come from utils/typeColors.js — single source of truth shared
// with WorkCard's per-type border accent. The `type` prop here keeps its
// chip-specific vocabulary ('film' | 'tv' | 'anime' | 'book') for backward
// compatibility with the existing call sites that thread workType through
// `workTypeToChip` first; we map 'film' → 'movie' internally for the lookup.

import { TYPE_COLORS } from '../../utils/typeColors.js';

const TYPE_LABELS = { film: 'FILM', tv: 'TV', anime: 'ANIME', book: 'BOOK' };
const CHIP_TO_WORKTYPE = { film: 'movie', tv: 'tv', anime: 'anime', book: 'book' };

export default function ChipType({ type, className = '' }) {
  const label = TYPE_LABELS[type];
  const colors = TYPE_COLORS[CHIP_TO_WORKTYPE[type]];
  if (!label || !colors) return null;
  return (
    <span
      className={`inline-flex items-center font-body font-medium uppercase tracking-[0.12em] text-[10px] px-[9px] py-[3px] rounded-full ${className}`.trim()}
      style={{ color: colors.pill, backgroundColor: colors.pillBg }}
    >
      {label}
    </span>
  );
}
