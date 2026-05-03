import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth.js';
import Button from './ui/Button.jsx';
import Avatar from './ui/Avatar.jsx';

const BROWSE_ITEMS = [
  { to: '/movies', label: 'Movies' },
  { to: '/tv',     label: 'TV' },
  { to: '/anime',  label: 'Anime' },
  { to: '/books',  label: 'Books' },
];

// Mobile-overlay link styling. Lifted out so the eight repeated rows in
// the JSX below stay short. The Admin variant swaps the body color for
// the lavender accent — same divergence as the desktop nav.
const MOBILE_LINK_CLASS =
  'block py-3 px-6 text-[18px] font-body border-b border-border-subtle text-prose-secondary hover:text-prose-primary transition-colors duration-200';
const MOBILE_ADMIN_CLASS =
  'block py-3 px-6 text-[18px] font-body border-b border-border-subtle text-lavender hover:text-lavender-hover transition-colors duration-200';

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
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  // Close the overlay whenever the route changes — covers the typical
  // path (link tap inside the overlay) and side-effect paths (logout's
  // ProtectedRoute redirect, programmatic navigates from elsewhere).
  // pathname dep means same-path re-clicks don't fire; the per-link
  // onClick handler covers that edge case explicitly.
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const closeMobile = () => setMobileOpen(false);

  return (
    <nav className="sticky top-0 z-30 backdrop-blur-[10px] bg-bg-deep/70 border-b-[0.5px] border-border-subtle px-6 py-3 flex items-center justify-between">
      <Link
        to="/"
        className="font-display font-normal text-[26px] text-prose-primary tracking-[-0.01em] hover:text-lavender transition-colors duration-200"
      >
        Contora<span className="text-cyan-accent italic font-display" aria-hidden="true">.</span>
      </Link>

      {/* Mobile hamburger — flips to X while the overlay is open. The
          overlay itself also renders a close button, so this state is
          mostly visual feedback for users who haven't yet realised the
          overlay is open. */}
      <button
        type="button"
        onClick={() => setMobileOpen((o) => !o)}
        aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
        aria-expanded={mobileOpen}
        className="md:hidden flex items-center justify-center p-2 text-prose-secondary hover:text-prose-primary transition-colors duration-200"
      >
        {mobileOpen ? <X size={22} /> : <Menu size={22} />}
      </button>

      {/* Desktop nav — unchanged set of links, just gated behind md: so
          they vanish on phones where the hamburger takes over. */}
      <div className="hidden md:flex items-center gap-6">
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

      {/* Mobile overlay — full-viewport stacked menu. fixed inset-0 means
          parent positioning doesn't matter, so leaving this inside <nav>
          is purely organisational (keeps menu code co-located).
          BrowseDropdown is replaced with a single Explore link to /movies
          (the first browse item) — the dropdown's keyboard-nav UX
          doesn't translate to the touch overlay. */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Main menu"
          className="fixed inset-0 z-50 bg-[#08090F] flex flex-col overflow-y-auto md:hidden"
        >
          <div className="px-6 py-3 flex items-center justify-between border-b-[0.5px] border-border-subtle">
            <Link
              to="/"
              onClick={closeMobile}
              className="font-display font-normal text-[26px] text-prose-primary tracking-[-0.01em]"
            >
              Contora<span className="text-cyan-accent italic font-display" aria-hidden="true">.</span>
            </Link>
            <button
              type="button"
              onClick={closeMobile}
              aria-label="Close menu"
              className="flex items-center justify-center p-2 text-prose-secondary hover:text-prose-primary transition-colors duration-200"
            >
              <X size={22} />
            </button>
          </div>

          {user && (
            <div className="px-6 py-4 border-b border-border-subtle flex items-center gap-3">
              <Avatar src={user.avatar} initials={user.username} size="md" />
              <div className="min-w-0">
                <p className="font-body text-[15px] text-prose-primary truncate">@{user.username}</p>
                {user.email && (
                  <p className="text-[12px] text-prose-tertiary truncate">{user.email}</p>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-col">
            <NavLink to="/movies" onClick={closeMobile} className={MOBILE_LINK_CLASS}>Explore</NavLink>
            <NavLink to="/search" onClick={closeMobile} className={MOBILE_LINK_CLASS}>Search</NavLink>
            {user && (
              <>
                <NavLink to="/feed" onClick={closeMobile} className={MOBILE_LINK_CLASS}>Feed</NavLink>
                <NavLink to="/watchlist" onClick={closeMobile} className={MOBILE_LINK_CLASS}>Saved for Later</NavLink>
                <NavLink to="/watched" onClick={closeMobile} className={MOBILE_LINK_CLASS}>Consumed</NavLink>
                <NavLink to="/lists" onClick={closeMobile} className={MOBILE_LINK_CLASS}>Collections</NavLink>
                <NavLink to="/surprise" onClick={closeMobile} className={MOBILE_LINK_CLASS}>Surprise Me</NavLink>
                <NavLink to="/my-ratings" onClick={closeMobile} className={MOBILE_LINK_CLASS}>My Ratings</NavLink>
                <NavLink to="/quotes" onClick={closeMobile} className={MOBILE_LINK_CLASS}>Quotes</NavLink>
                <NavLink to="/profile" onClick={closeMobile} className={MOBILE_LINK_CLASS}>Profile</NavLink>
                {user.role === 'admin' && (
                  <NavLink to="/admin" onClick={closeMobile} className={MOBILE_ADMIN_CLASS}>Admin</NavLink>
                )}
              </>
            )}
          </div>

          <div className="mt-auto px-6 py-4 border-t border-border-subtle">
            {user ? (
              <Button
                onClick={() => { logout(); closeMobile(); }}
                variant="secondary"
                size="md"
                className="w-full"
              >
                Logout
              </Button>
            ) : (
              <div className="flex flex-col gap-3">
                <Button as={Link} to="/login" onClick={closeMobile} variant="secondary" size="md" className="w-full">
                  Login
                </Button>
                <Button as={Link} to="/register" onClick={closeMobile} variant="primary" size="md" className="w-full">
                  Register
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
