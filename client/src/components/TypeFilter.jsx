const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'movie', label: 'Movies' },
  { key: 'tv', label: 'TV' },
  { key: 'anime', label: 'Anime' },
  { key: 'book', label: 'Books' },
];

export default function TypeFilter({ value, onChange }) {
  return (
    <div className="flex gap-1 flex-wrap">
      {FILTERS.map(({ key, label }) => {
        const active = value === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onChange(key)}
            className={`text-[11px] font-body font-medium uppercase tracking-[0.1em] px-3 py-[6px] rounded-full transition-colors duration-200 ease-gentle ${
              active
                ? 'bg-lavender/15 text-lavender'
                : 'text-prose-tertiary hover:text-prose-primary'
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
