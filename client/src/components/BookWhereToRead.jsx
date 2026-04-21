const LINK_CLASS =
  'inline-block bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm px-3 py-1.5 rounded border border-gray-700 transition-colors';

export default function BookWhereToRead({ title, previewLink }) {
  if (!title) return null;

  const kindleUrl = `https://www.amazon.com/s?k=${encodeURIComponent(`${title} kindle`)}`;
  const audibleUrl = `https://www.audible.com/search?keywords=${encodeURIComponent(title)}`;
  const amazonUrl = `https://www.amazon.com/s?k=${encodeURIComponent(title)}`;

  return (
    <div className="mt-6 space-y-2">
      <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide">
        Where to read
      </h2>
      <ul className="flex flex-wrap gap-2">
        {previewLink && (
          <li>
            <a href={previewLink} target="_blank" rel="noreferrer noopener" className={LINK_CLASS}>
              Google Books preview ↗
            </a>
          </li>
        )}
        <li>
          <a href={kindleUrl} target="_blank" rel="noreferrer noopener" className={LINK_CLASS}>
            Kindle ↗
          </a>
        </li>
        <li>
          <a href={audibleUrl} target="_blank" rel="noreferrer noopener" className={LINK_CLASS}>
            Audible ↗
          </a>
        </li>
        <li>
          <a href={amazonUrl} target="_blank" rel="noreferrer noopener" className={LINK_CLASS}>
            Amazon ↗
          </a>
        </li>
      </ul>
    </div>
  );
}
