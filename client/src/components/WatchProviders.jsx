const IMG_BASE = 'https://image.tmdb.org/t/p/w92';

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

const PROVIDER_SEARCH_MAP = {
  8:    (t) => `https://www.netflix.com/search?q=${t}`,
  9:    (t) => `https://www.primevideo.com/search/?phrase=${t}`,
  119:  (t) => `https://www.primevideo.com/search/?phrase=${t}`,
  337:  (t) => `https://www.disneyplus.com/search?q=${t}`,
  2:    (t) => `https://tv.apple.com/search?term=${t}`,
  350:  (t) => `https://tv.apple.com/search?term=${t}`,
  15:   (t) => `https://www.hulu.com/search?q=${t}`,
  1899: (t) => `https://play.max.com/search?q=${t}`,
  384:  (t) => `https://play.max.com/search?q=${t}`,
  531:  (t) => `https://www.paramountplus.com/shows/search/?q=${t}`,
  386:  (t) => `https://www.peacocktv.com/search?q=${t}`,
  192:  (t) => `https://www.youtube.com/results?search_query=${t}`,
  3:    (t) => `https://play.google.com/store/search?c=movies&q=${t}`,
  309:  (t) => `https://www.sunnxt.com/search/${t}`,
  232:  (t) => `https://www.zee5.com/search?q=${t}`,
  220:  (t) => `https://www.jiocinema.com/search/${t}`,
  2336: (t) => `https://www.jiocinema.com/search/${t}`,
  237:  (t) => `https://www.sonyliv.com/search?searchTerm=${t}`,
  2100: (t) => `https://www.lionsgateplay.com/search?query=${t}`,
  73:   (t) => `https://tubitv.com/search/${t}`,
  283:  (t) => `https://www.crunchyroll.com/search?q=${t}`,
  38:   (t) => `https://www.bbc.co.uk/iplayer/search?q=${t}`,
};

function getProviderSearchUrl(providerId, movieTitle, fallbackLink) {
  const builder = PROVIDER_SEARCH_MAP[providerId];
  if (builder) return builder(encodeURIComponent(movieTitle));
  return fallbackLink ?? null;
}

export default function WatchProviders({ providers, movieTitle, region, onRegionChange }) {
  function handleRegionChange(e) {
    onRegionChange(e.target.value);
  }

  const regionName = REGIONS.find((r) => r.code === region)?.name ?? region;
  const regionData = providers?.[region];

  const freeProviders = regionData
    ? [
        ...(regionData.free ?? []),
        ...(regionData.ads ?? []),
      ].filter(
        (p, i, arr) => arr.findIndex((x) => x.provider_id === p.provider_id) === i
      )
    : [];

  const groups = [
    { key: 'flatrate', label: 'Stream', items: regionData?.flatrate ?? [] },
    { key: 'rent', label: 'Rent', items: regionData?.rent ?? [] },
    { key: 'buy', label: 'Buy', items: regionData?.buy ?? [] },
    { key: 'free', label: 'Free', items: freeProviders },
  ].filter((g) => g.items.length > 0);

  const justWatchLink = regionData?.link;

  const noData = !providers || Object.keys(providers).length === 0;

  return (
    <div className="mt-8 bg-gray-900 border border-gray-800 rounded-lg p-5 max-w-xl space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h2 className="text-base font-semibold text-gray-100">Where to Watch</h2>
        <select
          value={region}
          onChange={handleRegionChange}
          className="bg-gray-800 border border-gray-700 text-gray-300 text-sm rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          {REGIONS.map((r) => (
            <option key={r.code} value={r.code}>
              {r.flag} {r.name}
            </option>
          ))}
        </select>
      </div>

      {noData ? (
        <p className="text-gray-500 text-sm">Streaming info unavailable.</p>
      ) : groups.length === 0 ? (
        <p className="text-gray-500 text-sm">
          Not available on streaming services in {regionName}.
        </p>
      ) : (
        <div className="space-y-3">
          {groups.map((group) => (
            <div key={group.key}>
              <p className="text-xs text-gray-500 mb-1.5">{group.label}</p>
              <div className="flex flex-wrap gap-2">
                {group.items.map((provider) => {
                  const href = getProviderSearchUrl(
                    provider.provider_id,
                    movieTitle ?? '',
                    justWatchLink
                  );
                  return href ? (
                    <a
                      key={provider.provider_id}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={provider.provider_name}
                    >
                      <img
                        src={`${IMG_BASE}${provider.logo_path}`}
                        alt={provider.provider_name}
                        className="w-9 h-9 rounded-md object-cover hover:opacity-80 transition-opacity"
                        loading="lazy"
                      />
                    </a>
                  ) : (
                    <img
                      key={provider.provider_id}
                      src={`${IMG_BASE}${provider.logo_path}`}
                      alt={provider.provider_name}
                      title={provider.provider_name}
                      className="w-9 h-9 rounded-md object-cover"
                      loading="lazy"
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
