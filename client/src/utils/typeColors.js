// Shared per-workType visual language for cards app-wide.
// Kept in one place so MovieCard and the list pages (Watchlist / Watched /
// MyRatings) can never drift out of sync on the color palette or labels.
//
// TYPE_PILL values are full class strings (bg + text + padding + shape +
// weight). Consumers add positioning classes (absolute top-2 right-2 z-10)
// where they render the pill — position is layout-specific, color is not.

export const TYPE_BORDER = {
  movie: 'border-l-4 border-l-red-500',
  tv:    'border-l-4 border-l-blue-500',
  anime: 'border-l-4 border-l-purple-500',
  book:  'border-l-4 border-l-amber-500',
};

export const TYPE_PILL = {
  movie: 'bg-red-500/90 text-white text-xs px-2 py-0.5 rounded font-medium',
  tv:    'bg-blue-500/90 text-white text-xs px-2 py-0.5 rounded font-medium',
  anime: 'bg-purple-500/90 text-white text-xs px-2 py-0.5 rounded font-medium',
  book:  'bg-amber-500/90 text-white text-xs px-2 py-0.5 rounded font-medium',
};

export const TYPE_LABEL = {
  movie: 'Movie',
  tv:    'TV',
  anime: 'Anime',
  book:  'Book',
};
