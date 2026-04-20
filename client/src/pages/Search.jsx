import { useEffect, useRef, useState } from 'react';
import { moviesApi } from '../api/movies.js';
import MovieGrid from '../components/MovieGrid.jsx';

export default function Search() {
  const [query, setQuery] = useState('');
  const [genres, setGenres] = useState([]);
  const [selectedGenre, setSelectedGenre] = useState('');
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searched, setSearched] = useState(false);
  const debounceRef = useRef(null);

  useEffect(() => {
    moviesApi.getGenres().then((res) => setGenres(res.data.genres ?? []));
  }, []);

  useEffect(() => {
    if (selectedGenre) {
      setQuery('');
      setError(null);
      setLoading(true);
      setSearched(true);
      moviesApi
        .getByGenre(selectedGenre)
        .then((res) => setMovies(res.data.results ?? []))
        .catch((err) => setError(err.response?.data?.error ?? err.message))
        .finally(() => setLoading(false));
    }
  }, [selectedGenre]);

  function handleQueryChange(e) {
    const val = e.target.value;
    setQuery(val);
    setSelectedGenre('');

    clearTimeout(debounceRef.current);

    if (val.trim().length < 2) {
      setMovies([]);
      setSearched(false);
      return;
    }

    debounceRef.current = setTimeout(() => {
      setError(null);
      setLoading(true);
      setSearched(true);
      moviesApi
        .search(val.trim())
        .then((res) => setMovies(res.data.results ?? []))
        .catch((err) => setError(err.response?.data?.error ?? err.message))
        .finally(() => setLoading(false));
    }, 400);
  }

  return (
    <div className="bg-gray-950 min-h-screen text-gray-100">
      <div className="max-w-screen-xl mx-auto px-4 py-10 space-y-6">
        <h1 className="text-2xl font-bold text-gray-100">Search</h1>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={query}
            onChange={handleQueryChange}
            placeholder="Search movies..."
            className="flex-1 bg-gray-800 border border-gray-700 rounded px-4 py-2 text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500"
          />

          <select
            value={selectedGenre}
            onChange={(e) => setSelectedGenre(e.target.value)}
            className="bg-gray-800 border border-gray-700 rounded px-4 py-2 text-gray-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="">All genres</option>
            {genres.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>

        {loading && (
          <div className="flex justify-center py-16">
            <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {error && <p className="text-red-400 text-center py-8">{error}</p>}

        {!loading && !error && searched && <MovieGrid movies={movies} />}

        {!loading && !error && !searched && (
          <p className="text-gray-500 text-center py-16">
            Type at least 2 characters or pick a genre to browse.
          </p>
        )}
      </div>
    </div>
  );
}
