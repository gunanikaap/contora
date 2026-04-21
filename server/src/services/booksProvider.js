import booksService from './booksService.js';

function stripHtml(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/<[^>]*>/g, '').trim();
}

// Google Books image CDN serves http:// URLs; rewrite to https:// to avoid
// mixed-content warnings when the client is loaded over https.
function pickPoster(imageLinks) {
  if (!imageLinks) return null;
  const chosen =
    imageLinks.large ??
    imageLinks.medium ??
    imageLinks.thumbnail ??
    imageLinks.smallThumbnail ??
    null;
  if (!chosen) return null;
  return chosen.replace(/^http:\/\//, 'https://');
}

export function normalizeBook(raw) {
  if (!raw || !raw.volumeInfo) return null;
  const v = raw.volumeInfo;
  return {
    id: raw.id,
    title: v.title ?? '',
    subtitle: typeof v.subtitle === 'string' ? v.subtitle : null,
    authors: Array.isArray(v.authors) ? v.authors : [],
    publisher: typeof v.publisher === 'string' ? v.publisher : null,
    release_date: typeof v.publishedDate === 'string' ? v.publishedDate : null,
    page_count: typeof v.pageCount === 'number' ? v.pageCount : null,
    categories: Array.isArray(v.categories) ? v.categories : [],
    poster_url: pickPoster(v.imageLinks),
    overview: stripHtml(v.description),
    vote_average: typeof v.averageRating === 'number' ? v.averageRating : null,
    vote_count: typeof v.ratingsCount === 'number' ? v.ratingsCount : 0,
    preview_link: typeof v.previewLink === 'string' ? v.previewLink : null,
    info_link: typeof v.infoLink === 'string' ? v.infoLink : null,
    // present-but-empty so shared detail-page code paths (trailer lookup,
    // pickCertification) remain safe when accidentally invoked
    videos: { results: [] },
    releaseDates: [],
  };
}

async function getDetails(id) {
  const raw = await booksService.getDetails(id);
  return normalizeBook(raw);
}

export default { getDetails };
