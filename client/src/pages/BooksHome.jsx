import { useCallback, useEffect, useState } from 'react';
import { booksApi } from '../api/books.js';
import CategoryHomeLayout from '../components/CategoryHomeLayout.jsx';

export default function BooksHome() {
  const [newReleases, setNewReleases] = useState([]);
  const [popular, setPopular] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchAll = useCallback(() => {
    setLoading(true);
    setError(false);
    Promise.all([booksApi.getNewReleases(), booksApi.getPopular()])
      .then(([newRes, popRes]) => {
        setNewReleases(newRes.data.items ?? []);
        setPopular(popRes.data.items ?? []);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  return (
    <CategoryHomeLayout
      kind="book"
      eyebrow="Reading shelf"
      title="Books"
      tagline="Paragraphs you underlined twice — slow stories that take longer to leave than to read."
      sections={[
        {
          heading: 'New releases',
          items: newReleases,
          loading,
          error,
          emptyMessage: 'No new releases to show right now.',
        },
        {
          heading: 'Popular in fantasy',
          items: popular,
          loading,
          error,
          emptyMessage: 'Nothing popular to show right now.',
        },
      ]}
      onRetry={fetchAll}
    />
  );
}
