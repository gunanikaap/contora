import MovieCard from './MovieCard.jsx';

export default function MovieGrid({ movies, workType = 'movie' }) {
  if (!movies?.length) {
    return <p className="text-gray-500 text-center py-12">No results found.</p>;
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
      {movies.map((movie) => (
        <MovieCard key={movie.id} movie={movie} workType={movie.workType ?? workType} />
      ))}
    </div>
  );
}
