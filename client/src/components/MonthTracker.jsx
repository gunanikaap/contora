const ITEMS = [
  { key: 'movie', emoji: '🎬', label: (n) => `${n} ${n === 1 ? 'film' : 'films'} watched` },
  { key: 'tv',    emoji: '📺', label: (n) => `${n} series watched` },
  { key: 'anime', emoji: '🎌', label: (n) => `${n} anime watched` },
  { key: 'book',  emoji: '📖', label: (n) => `${n} ${n === 1 ? 'book' : 'books'} read` },
];

export default function MonthTracker({ label, counts }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg p-5 space-y-3">
      <h3 className="text-lg font-semibold text-white">{label}</h3>
      <div className="flex flex-wrap gap-2">
        {ITEMS.map((item) => {
          const count = counts?.[item.key] ?? 0;
          const muted = count === 0 ? 'opacity-40' : '';
          return (
            <span
              key={item.key}
              className={`text-sm bg-gray-800 text-gray-200 px-3 py-1.5 rounded ${muted}`}
            >
              {item.emoji} {item.label(count)}
            </span>
          );
        })}
      </div>
    </div>
  );
}
