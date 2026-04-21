export default function WatchedButton({
  isWatched,
  busy,
  onClick,
  addLabel = 'Mark as Watched',
  addedLabel = '✓ Watched',
}) {
  return (
    <button
      onClick={onClick}
      disabled={busy}
      className={`px-4 py-2 rounded text-sm font-medium transition-colors disabled:opacity-50 ${
        isWatched
          ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
          : 'bg-gray-700 hover:bg-gray-600 text-gray-200'
      }`}
    >
      {isWatched ? addedLabel : addLabel}
    </button>
  );
}
