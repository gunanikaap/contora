import { Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Home from './pages/Home.jsx';
import MoviesHome from './pages/MoviesHome.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import AuthCallback from './pages/AuthCallback.jsx';
import Profile from './pages/Profile.jsx';
import Search from './pages/Search.jsx';
import MovieDetails from './pages/MovieDetails.jsx';
import TVDetails from './pages/TVDetails.jsx';
import TVHome from './pages/TVHome.jsx';
import AnimeHome from './pages/AnimeHome.jsx';
import AnimeDetails from './pages/AnimeDetails.jsx';
import BooksHome from './pages/BooksHome.jsx';
import BookDetails from './pages/BookDetails.jsx';
import Watchlist from './pages/Watchlist.jsx';
import Watched from './pages/Watched.jsx';
import MyRatings from './pages/MyRatings.jsx';
import Surprise from './pages/Surprise.jsx';
import Stats from './pages/Stats.jsx';
import Person from './pages/Person.jsx';
import Settings from './pages/Settings.jsx';
import YearInReview from './pages/YearInReview.jsx';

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
        </main>
      </div>
    </AuthProvider>
  );
}
