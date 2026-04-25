// TMDB serves provider logos at /t/p/{size}/{logo_path}. We use 'original'
// here (transparent PNG) so the logos look crisp at the larger Stream tier
// (56px) where w92 looks soft. The image element is constrained by Tailwind
// classes so the bandwidth cost stays modest.
const IMG_BASE = 'https://image.tmdb.org/t/p/original';

const REGIONS = [
  { code: 'AU', name: 'Australia', flag: '🇦🇺' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦' },
  { code: 'FR', name: 'France', flag: '🇫🇷' },
  { code: 'DE', name: 'Germany', flag: '🇩🇪' },
  { code: 'IN', name: 'India', flag: '🇮🇳' },
  { code: 'IE', name: 'Ireland', flag: '🇮🇪' },
  { code: 'JP', name: 'Japan', flag: '🇯🇵' },
  { code: 'KR', name: 'South Korea', flag: '🇰🇷' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧' },
  { code: 'US', name: 'United States', flag: '🇺🇸' },
];

// Visual size hierarchy. Stream is the primary tier — these are the providers
// the user already pays for. Rent and Buy step down. Free is treated as the
// same tertiary tier as Buy. All sizes meet 44×44 minimum touch target except
// the Stream tier which exceeds it.
const TIER_SIZE_CLASS = {
  flatrate: 'w-14 h-14',
  rent:     'w-12 h-12',
  buy:      'w-11 h-11',
  free:     'w-11 h-11',
};

function ProviderTile({ provider, sizeClass, justWatchLink }) {
  // Every provider links to TMDB's JustWatch redirect URL for the region.
  // We deliberately don't deep-link directly to streaming services — the
  // hardcoded search-URL map that used to live here was a maintenance trap
  // (provider sites change their query params, services rebrand, etc.).
  const href = justWatchLink ?? null;
  const className = `group inline-flex items-center justify-center ${sizeClass} bg-bg-elevated border-[0.5px] border-border-subtle rounded-lg overflow-hidden transition-[transform,border-color] duration-200 ease-gentle hover:-translate-y-[2px] hover:border-lavender focus:outline-none focus-visible:-translate-y-[2px] focus-visible:border-lavender`;
  const img = (
    <img
      src={`${IMG_BASE}${provider.logo_path}`}
      alt=""
      aria-hidden="true"
      className="w-full h-full object-contain p-1"
      loading="lazy"
    />
  );

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        title={provider.provider_name}
        aria-label={provider.provider_name}
        className={className}
      >
        {img}
      </a>
    );
  }
  return (
    <span
      title={provider.provider_name}
      aria-label={provider.provider_name}
      className={className}
    >
      {img}
    </span>
  );
}

function CategoryRow({ label, items, sizeClass, justWatchLink }) {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="text-[11px] text-prose-tertiary uppercase tracking-[0.15em] font-body font-medium mb-3">
        {label}
      </p>
      <div className="flex flex-wrap gap-2">
        {items.map((provider) => (
          <ProviderTile
            key={provider.provider_id}
            provider={provider}
            sizeClass={sizeClass}
            justWatchLink={justWatchLink}
          />
        ))}
      </div>
    </div>
  );
}

export default function WatchProviders({ providers, region, onRegionChange }) {
  function handleRegionChange(e) {
    onRegionChange(e.target.value);
  }

  const regionName = REGIONS.find((r) => r.code === region)?.name ?? region;
  const regionData = providers?.[region];

  // Free + ad-supported providers collapse into one tile row, deduped by id.
  const freeProviders = regionData
    ? [
        ...(regionData.free ?? []),
        ...(regionData.ads ?? []),
      ].filter(
        (p, i, arr) => arr.findIndex((x) => x.provider_id === p.provider_id) === i
      )
    : [];

  const justWatchLink = regionData?.link ?? null;
  const noData = !providers || Object.keys(providers).length === 0;
  const flatrate = regionData?.flatrate ?? [];
  const rent = regionData?.rent ?? [];
  const buy = regionData?.buy ?? [];
  const totalForRegion = flatrate.length + rent.length + buy.length + freeProviders.length;

  return (
    <div className="space-y-6 max-w-3xl">
      <header className="flex flex-col md:flex-row md:items-baseline md:justify-between gap-3">
        <h3 className="font-display italic text-[22px] leading-[1.3] text-prose-primary">
          Where to watch
        </h3>
        <div className="flex items-center gap-2">
          <label
            htmlFor="watch-providers-region"
            className="text-[11px] text-prose-tertiary uppercase tracking-[0.15em] font-body font-medium"
          >
            Region
          </label>
          <select
            id="watch-providers-region"
            value={region}
            onChange={handleRegionChange}
            className="bg-bg-surface border-[0.5px] border-border-subtle text-prose-primary text-[13px] font-body rounded-md px-3 py-1.5 focus:outline-none focus:border-lavender hover:border-border-muted transition-colors duration-200"
          >
            {REGIONS.map((r) => (
              <option key={r.code} value={r.code}>
                {r.flag} {r.name}
              </option>
            ))}
          </select>
        </div>
      </header>

      {noData ? (
        <p className="text-prose-secondary font-body italic">
          Streaming information isn&rsquo;t available for this title.
        </p>
      ) : totalForRegion === 0 ? (
        <p className="text-prose-secondary font-body italic">
          Not currently available to stream, rent, or buy in {regionName}.
        </p>
      ) : (
        <div className="space-y-6">
          <CategoryRow
            label="Stream"
            items={flatrate}
            sizeClass={TIER_SIZE_CLASS.flatrate}
            justWatchLink={justWatchLink}
          />
          <CategoryRow
            label="Rent"
            items={rent}
            sizeClass={TIER_SIZE_CLASS.rent}
            justWatchLink={justWatchLink}
          />
          <CategoryRow
            label="Buy"
            items={buy}
            sizeClass={TIER_SIZE_CLASS.buy}
            justWatchLink={justWatchLink}
          />
          <CategoryRow
            label="Free"
            items={freeProviders}
            sizeClass={TIER_SIZE_CLASS.free}
            justWatchLink={justWatchLink}
          />
        </div>
      )}
    </div>
  );
}
