import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';

const BROWSE_ITEMS = [
  { to: '/movies', label: 'Movies' },
  { to: '/tv',     label: 'TV' },
  { to: '/anime',  label: 'Anime' },
  { to: '/books',  label: 'Books' },
];

function BrowseDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    function handleEscape(event) {
      if (event.key === 'Escape') setIsOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="text-gray-300 hover:text-white transition-colors flex items-center gap-1"
      >
        Browse
        <span className={`text-xs transition-transform ${isOpen ? 'rotate-180' : ''}`}>▾</span>
      </button>
      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-40 bg-gray-950 border border-gray-800 rounded-lg shadow-lg overflow-hidden z-20"
        >
          {BROWSE_ITEMS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              role="menuitem"
              onClick={() => setIsOpen(false)}
              className="block w-full px-4 py-2 text-sm text-gray-300 hover:bg-gray-800 hover:text-white transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <nav className="bg-gray-900 border-b border-gray-800 px-6 py-3 flex items-center justify-between">
      <Link to="/" className="text-xl font-bold text-white tracking-tight hover:text-indigo-400 transition-colors">
        CineVerse
      </Link>

      <div className="flex items-center gap-4 text-sm">
        <BrowseDropdown />
        <Link to="/search" className="text-gray-300 hover:text-white transition-colors">
          Search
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
