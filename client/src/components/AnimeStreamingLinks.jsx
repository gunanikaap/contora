export default function AnimeStreamingLinks({ streaming }) {
  if (!Array.isArray(streaming) || streaming.length === 0) return null;

  return (
    <div className="mt-6 space-y-2">
      <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide">
        Stream on
      </h2>
      <ul className="flex flex-wrap gap-2">
        {streaming.map((s) => (
          <li key={s.url ?? s.name}>
            <a
              href={s.url}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-block bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-3 py-1.5 rounded border border-gray-700 transition-colors"
            >
              {s.name} ↗
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
