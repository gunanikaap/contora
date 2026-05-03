import { useEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import Button from './ui/Button.jsx';
import Avatar from './ui/Avatar.jsx';

const BROWSE_ITEMS = [
  { to: '/movies', label: 'Movies' },
  { to: '/tv',     label: 'TV' },
  { to: '/anime',  label: 'Anime' },
  { to: '/books',  label: 'Books' },
];

function navLinkClass({ isActive }) {
  return isActive
    ? 'font-body text-[14px] text-prose-primary border-b border-lavender pb-[2px] transition-colors duration-200'
    : 'font-body text-[14px] text-prose-secondary hover:text-prose-primary transition-colors duration-200';
}

function BrowseDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef(null);
  const menuRef = useRef(null);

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

  // WAI-ARIA APG menu pattern — ArrowDown/Up cycle through items, Home/End
  // jump to first/last. Tab and Escape preserved.
  function handleMenuKeyDown(event) {
    if (!menuRef.current) return;
    const items = Array.from(
      menuRef.current.querySelectorAll('[role="menuitem"]')
    );
    if (items.length === 0) return;
    const currentIdx = items.indexOf(document.activeElement);
    let nextIdx = null;
    if (event.key === 'ArrowDown') {
      nextIdx = currentIdx === -1 ? 0 : (currentIdx + 1) % items.length;
    } else if (event.key === 'ArrowUp') {
      nextIdx = currentIdx === -1
        ? items.length - 1
        : (currentIdx - 1 + items.length) % items.length;
    } else if (event.key === 'Home') {
      nextIdx = 0;
    } else if (event.key === 'End') {
      nextIdx = items.length - 1;
    }
    if (nextIdx !== null) {
      event.preventDefault();
      items[nextIdx].focus();
    }
  }

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="font-body text-[14px] text-prose-secondary hover:text-prose-primary transition-colors duration-200 flex items-center gap-1"
      >
        Explore
        <span className={`text-xs transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}>
          ▾
        </span>
      </button>
      {isOpen && (
        <div
          ref={menuRef}
          role="menu"
          onKeyDown={handleMenuKeyDown}
          className="absolute right-0 mt-3 w-44 bg-bg-surface border-[0.5px] border-border-subtle rounded-xl overflow-hidden z-20"
        >
          {BROWSE_ITEMS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              role="menuitem"
              onClick={() => setIsOpen(false)}
              className="block w-full px-4 py-2 font-body text-[14px] text-prose-secondary hover:bg-bg-hover hover:text-prose-primary transition-colors duration-200"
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
    <nav className="sticky top-0 z-30 backdrop-blur-[10px] bg-bg-deep/70 border-b-[0.5px] border-border-subtle px-6 py-3 flex items-center justify-between">
      <Link
        to="/"
        className="font-display font-normal text-[26px] text-prose-primary tracking-[-0.01em] hover:text-lavender transition-colors duration-200"
      >
        CineVerse<span className="text-cyan-accent italic font-display" aria-hidden="true">.</span>
      </Link>

      <div className="flex items-center gap-6">
        <BrowseDropdown />
        <NavLink to="/search" className={navLinkClass}>Search</NavLink>
        {user ? (
          <>
            <NavLink to="/feed" className={navLinkClass}>Feed</NavLink>
            <NavLink to="/watchlist" className={navLinkClass}>Saved for Later</NavLink>
            <NavLink to="/watched" className={navLinkClass}>Consumed</NavLink>
            <NavLink to="/lists" className={navLinkClass}>Collections</NavLink>
            <NavLink to="/surprise" className={navLinkClass}>Surprise Me</NavLink>
            <NavLink to="/my-ratings" className={navLinkClass}>My Ratings</NavLink>
            <NavLink to="/quotes" className={navLinkClass}>Quotes</NavLink>
            <NavLink
              to="/profile"
              className={({ isActive }) =>
                `flex items-center gap-2 font-body text-[14px] transition-colors duration-200 ${
                  isActive ? 'text-prose-primary' : 'text-prose-secondary hover:text-prose-primary'
                }`
              }
            >
              <Avatar src={user.avatar} initials={user.username} size="sm" interactive />
              <span>{user.username}</span>
            </NavLink>
            {user.role === 'admin' && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `font-body text-[14px] font-medium transition-colors duration-200 ${
                    isActive ? 'text-lavender' : 'text-lavender/80 hover:text-lavender'
                  }`
                }
              >
                Admin
              </NavLink>
            )}
            <Button onClick={logout} variant="secondary" size="sm">
              Logout
            </Button>
          </>
        ) : (
          <>
            <NavLink to="/login" className={navLinkClass}>Login</NavLink>
            <Button as={Link} to="/register" variant="primary" size="sm">
              Register
            </Button>
          </>
        )}
      </div>
    </nav>
  );
}
