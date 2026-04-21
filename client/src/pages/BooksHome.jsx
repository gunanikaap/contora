import { useEffect, useState } from 'react';
import { booksApi } from '../api/books.js';
import MovieGrid from '../components/MovieGrid.jsx';

export default function BooksHome() {
  const [newReleases, setNewReleases] = useState([]);
  const [popular, setPopular] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([booksApi.getNewReleases(), booksApi.getPopular()])
      .then(([newRes, popRes]) => {
        setNewReleases(newRes.data.items ?? []);
        setPopular(popRes.data.items ?? []);
      })
      .catch((err) => setError(err.response?.data?.error ?? err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="bg-gray-950 min-h-screen text-gray-100">
      <div className="max-w-screen-xl mx-auto px-4 py-10 space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold tracking-tight">Books</h1>
          <p className="text-gray-400">Discover your next read</p>
        </div>

        {loading && (
          <div className="flex justify-center py-16">
            <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {error && (
          <p className="text-center text-red-400 py-8">
            Could not load books. Try again later.
          </p>
        )}

        {!loading && !error && (
          <>
            <div className="space-y-4">
              <h2 className="text-xl font-semibold text-gray-200">New releases</h2>
              <MovieGrid movies={newReleases} workType="book" />
            </div>
            <div className="space-y-4">
              <h2 className="text-xl font-semibold text-gray-200">Popular in fantasy</h2>
              <MovieGrid movies={popular} workType="book" />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
