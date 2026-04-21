import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <nav className="bg-gray-900 border-b border-gray-800 px-6 py-3 flex items-center justify-between">
      <Link to="/" className="text-xl font-bold text-white tracking-tight hover:text-indigo-400 transition-colors">
        CineVerse
      </Link>

      <div className="flex items-center gap-4 text-sm">
        <Link to="/search" className="text-gray-300 hover:text-white transition-colors">
          Search
        </Link>
        <Link to="/tv" className="text-gray-300 hover:text-white transition-colors">
          TV
        </Link>
        <Link to="/anime" className="text-gray-300 hover:text-white transition-colors">
          Anime
        </Link>
        <Link to="/books" className="text-gray-300 hover:text-white transition-colors">
          Books
        </Link>
        {user ? (
          <>
            <Link to="/watchlist" className="text-gray-300 hover:text-white transition-colors">
              Watchlist
            </Link>
            <Link to="/watched" className="text-gray-300 hover:text-white transition-colors">
              Watched
            </Link>
            <Link to="/surprise" className="text-gray-300 hover:text-white transition-colors">
              Surprise Me
            </Link>
            <Link to="/my-ratings" className="text-gray-300 hover:text-white transition-colors">
              My Ratings
            </Link>
            <Link to="/profile" className="flex items-center gap-2 text-gray-300 hover:text-white transition-colors">
              {user.avatar && (
                <img src={user.avatar} alt={user.username} className="w-6 h-6 rounded-full" />
              )}
              {user.username}
            </Link>
            {user.role === 'admin' && (
              <Link to="/admin" className="text-indigo-400 hover:text-indigo-300 transition-colors font-medium">
                Admin
              </Link>
            )}
            <button
              onClick={logout}
              className="bg-gray-700 hover:bg-gray-600 text-white px-3 py-1.5 rounded transition-colors"
            >
              Logout
            </button>
          </>
        ) : (
          <>
            <Link to="/login" className="text-gray-300 hover:text-white transition-colors">
              Login
            </Link>
            <Link
              to="/register"
              className="bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded transition-colors"
            >
              Register
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}
