import { useEffect, useState } from 'react';
import apiClient from '../api/client.js';

export default function Home() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get('/health')
      .then((res) => setData(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 flex items-center justify-center">
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold tracking-tight">CineVerse</h1>
        <p className="text-gray-400">Your movie &amp; anime discovery platform</p>
        {loading && <p className="text-gray-500 text-sm">Checking API...</p>}
        {error && <p className="text-red-400 font-medium">Error: {error}</p>}
        {data && (
          <pre className="bg-gray-800 rounded-lg px-6 py-4 text-left text-sm text-green-400">
            {JSON.stringify(data, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
}
