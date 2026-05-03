import { lazy, Suspense } from 'react';
import { Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './components/ui/Toast.jsx';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Spinner from './components/ui/Spinner.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import SessionExpiredBanner from './components/SessionExpiredBanner.jsx';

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
import VerifyEmailSent from './pages/VerifyEmailSent.jsx';
import VerifyEmail from './pages/VerifyEmail.jsx';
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
const MyQuotes = lazy(() => import('./pages/MyQuotes.jsx'));
const Person = lazy(() => import('./pages/Person.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const YearInReview = lazy(() => import('./pages/YearInReview.jsx'));
const Lists = lazy(() => import('./pages/Lists.jsx'));
const ListDetail = lazy(() => import('./pages/ListDetail.jsx'));
const ParallelUniverse = lazy(() => import('./pages/ParallelUniverse.jsx'));
const ParallelUniverseWork = lazy(() => import('./pages/ParallelUniverseWork.jsx'));
const UserProfile = lazy(() => import('./pages/UserProfile.jsx'));
const UserListPage = lazy(() => import('./pages/UserListPage.jsx'));
const Feed = lazy(() => import('./pages/Feed.jsx'));
const AdminFlagged = lazy(() => import('./pages/AdminFlagged.jsx'));

// Public share pages — no auth, no navbar. Each splits into its own chunk.
const YearInReviewShare = lazy(() => import('./pages/share/YearInReviewShare.jsx'));
const QuoteShare        = lazy(() => import('./pages/share/QuoteShare.jsx'));
const RatingShare       = lazy(() => import('./pages/share/RatingShare.jsx'));
const WatchlistShare    = lazy(() => import('./pages/share/WatchlistShare.jsx'));
const WatchedShare      = lazy(() => import('./pages/share/WatchedShare.jsx'));
const RatingsListShare  = lazy(() => import('./pages/share/RatingsListShare.jsx'));
const ProfileShare      = lazy(() => import('./pages/share/ProfileShare.jsx'));
const QuotesBoardShare  = lazy(() => import('./pages/share/QuotesBoardShare.jsx'));
const ListShare         = lazy(() => import('./pages/share/ListShare.jsx'));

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
      <ToastProvider>
        <AppLayout />
      </ToastProvider>
    </AuthProvider>
  );
}

function AppLayout() {
  const location = useLocation();
  // Public share pages render their own ShareChrome wordmark + footer.
  // Skip the global navbar (and skip-link) so they don't double-up.
  const isShareRoute = location.pathname.startsWith('/share/');
  return (
      <div className="min-h-screen">
        {!isShareRoute && (
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-lavender focus:text-bg-deep focus:px-5 focus:py-3 focus:rounded-lg focus:font-body focus:font-medium focus:text-[14px] focus:tracking-[0.01em] focus:outline-none"
          >
            Skip to main content
          </a>
        )}
        {!isShareRoute && <Navbar />}
        <main id="main-content">
          <SessionExpiredBanner />
          <ErrorBoundary>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/movies" element={<MoviesHome />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route path="/verify-email-sent" element={<VerifyEmailSent />} />
              <Route path="/verify-email" element={<VerifyEmail />} />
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
                path="/quotes"
                element={<ProtectedRoute><MyQuotes /></ProtectedRoute>}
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
              <Route
                path="/lists"
                element={<ProtectedRoute><Lists /></ProtectedRoute>}
              />
              <Route
                path="/lists/:listId"
                element={<ProtectedRoute><ListDetail /></ProtectedRoute>}
              />
              <Route
                path="/feed"
                element={<ProtectedRoute><Feed /></ProtectedRoute>}
              />
              <Route
                path="/parallel"
                element={<ProtectedRoute><ParallelUniverse /></ProtectedRoute>}
              />
              <Route
                path="/parallel/:workType/:workId"
                element={<ProtectedRoute><ParallelUniverseWork /></ProtectedRoute>}
              />
              {/* Public-by-username profile. No auth wrapper — guests can view.
                  Self-redirect to /profile happens inside the component using isMe. */}
              <Route path="/users/:username" element={<UserProfile />} />
              <Route path="/users/:username/followers" element={<UserListPage mode="followers" />} />
              <Route path="/users/:username/following" element={<UserListPage mode="following" />} />
              <Route path="/admin" element={<Navigate to="/admin/flagged" replace />} />
              <Route
                path="/admin/flagged"
                element={
                  <ProtectedRoute role="admin">
                    <AdminFlagged />
                  </ProtectedRoute>
                }
              />
              <Route path="/share/year/:token"      element={<YearInReviewShare />} />
              <Route path="/share/quote/:token"     element={<QuoteShare />} />
              <Route path="/share/rating/:token"    element={<RatingShare />} />
              <Route path="/share/watchlist/:token" element={<WatchlistShare />} />
              <Route path="/share/watched/:token"   element={<WatchedShare />} />
              <Route path="/share/ratings/:token"   element={<RatingsListShare />} />
              <Route path="/share/profile/:token"   element={<ProfileShare />} />
              <Route path="/share/quotes/:token"    element={<QuotesBoardShare />} />
              <Route path="/share/list/:token"      element={<ListShare />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
  );
}
