import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Spinner from './components/ui/Spinner.jsx';

// Eager — primary flow pages. Loading them up front keeps Home, category
// browse, and library navigation instant after initial paint.
import Home from './pages/Home.jsx';
import MoviesHome from './pages/MoviesHome.jsx';
import TVHome from './pages/TVHome.jsx';
import AnimeHome from './pages/AnimeHome.jsx';
import BooksHome from './pages/BooksHome.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import AuthCallback from './pages/AuthCallback.jsx';
import Profile from './pages/Profile.jsx';
import Watchlist from './pages/Watchlist.jsx';
import Watched from './pages/Watched.jsx';
import MyRatings from './pages/MyRatings.jsx';
import Stats from './pages/Stats.jsx';

// Lazy — on-demand or rarely-visited routes. Each splits into its own chunk
// (plus shared chunks for co-used components like DetailLayout, SimilarWorks,
// CastAndCrew), so Home's initial payload doesn't carry them.
const Search = lazy(() => import('./pages/Search.jsx'));
const MovieDetails = lazy(() => import('./pages/MovieDetails.jsx'));
const TVDetails = lazy(() => import('./pages/TVDetails.jsx'));
const AnimeDetails = lazy(() => import('./pages/AnimeDetails.jsx'));
const BookDetails = lazy(() => import('./pages/BookDetails.jsx'));
const Surprise = lazy(() => import('./pages/Surprise.jsx'));
const Person = lazy(() => import('./pages/Person.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const YearInReview = lazy(() => import('./pages/YearInReview.jsx'));

function RouteFallback() {
  return (
    <div className="flex items-center justify-center py-32">
      <Spinner label="Loading page" />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <div className="min-h-screen">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-lavender focus:text-bg-deep focus:px-5 focus:py-3 focus:rounded-lg focus:font-body focus:font-medium focus:text-[14px] focus:tracking-[0.01em] focus:outline-none"
        >
          Skip to main content
        </a>
        <Navbar />
        <main id="main-content">
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/movies" element={<MoviesHome />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <Profile />
                  </ProtectedRoute>
                }
              />
              <Route path="/search" element={<Search />} />
              <Route path="/movies/:movieId" element={<MovieDetails />} />
              <Route path="/tv" element={<TVHome />} />
              <Route path="/tv/:tvId" element={<TVDetails />} />
              <Route path="/anime" element={<AnimeHome />} />
              <Route path="/anime/:animeId" element={<AnimeDetails />} />
              <Route path="/books" element={<BooksHome />} />
              <Route path="/books/:volumeId" element={<BookDetails />} />
              <Route
                path="/watchlist"
                element={<ProtectedRoute><Watchlist /></ProtectedRoute>}
              />
              <Route
                path="/watched"
                element={<ProtectedRoute><Watched /></ProtectedRoute>}
              />
              <Route
                path="/my-ratings"
                element={<ProtectedRoute><MyRatings /></ProtectedRoute>}
              />
              <Route
                path="/surprise"
                element={<ProtectedRoute><Surprise /></ProtectedRoute>}
              />
              <Route
                path="/stats"
                element={<ProtectedRoute><Stats /></ProtectedRoute>}
              />
              <Route path="/person/:provider/:id" element={<Person />} />
              <Route
                path="/settings"
                element={<ProtectedRoute><Settings /></ProtectedRoute>}
              />
              <Route
                path="/year/:year"
                element={<ProtectedRoute><YearInReview /></ProtectedRoute>}
              />
            </Routes>
          </Suspense>
        </main>
      </div>
    </AuthProvider>
  );
}
