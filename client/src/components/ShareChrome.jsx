import { Link } from 'react-router-dom';

// Branded chrome for public share pages. Wordmark-only header (no navbar
// links, no auth state); subtle "Make your own archive" footer.
export default function ShareChrome({ children }) {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="px-6 md:px-8 py-5 border-b-[0.5px] border-border-subtle">
        <Link
          to="/"
          className="font-display font-normal text-[26px] text-prose-primary tracking-[-0.01em] hover:text-lavender transition-colors duration-200"
        >
          CineVerse<span className="text-cyan-accent italic font-display" aria-hidden="true">.</span>
        </Link>
      </header>
      <div className="flex-1">{children}</div>
      <footer className="px-6 md:px-8 py-12 mt-12 border-t-[0.5px] border-border-subtle text-center">
        <Link
          to="/register"
          className="font-display italic text-[14px] text-lavender hover:text-lavender-hover transition-colors duration-200"
        >
          Make your own archive at CineVerse →
        </Link>
      </footer>
    </div>
  );
}
