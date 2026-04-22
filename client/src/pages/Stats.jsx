import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { statsApi } from '../api/stats.js';
import MonthTracker from '../components/MonthTracker.jsx';

export default function Stats() {
  const [months, setMonths] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    statsApi
      .getMonthly()
      .then((res) => setMonths(res.data.months ?? []))
      .catch((err) => setError(err.response?.data?.error ?? err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="bg-gray-950 min-h-screen text-gray-100">
      <div className="max-w-screen-xl mx-auto px-4 py-10 space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">Your Tracker</h1>
          <p className="text-sm text-gray-400">
            Everything you've watched and read, month by month
          </p>
        </div>

        {loading && (
          <div className="flex justify-center py-16">
            <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {error && <p className="text-red-400 text-center py-8">{error}</p>}

        {!loading && !error && months.length === 0 && (
          <p className="text-gray-500 text-center py-16">
            Nothing tracked yet —{' '}
            <Link to="/movies" className="text-indigo-400 hover:text-indigo-300">
              mark something as watched
            </Link>{' '}
            to start your tracker.
          </p>
        )}

        {!loading && !error && months.length > 0 && (
          <div className="space-y-4 max-w-2xl">
            {months.map((m) => (
              <MonthTracker key={m.month} label={m.label} counts={m.counts} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
