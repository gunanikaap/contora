import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';

export default function AuthCallback() {
  const { storeToken, refreshUser } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');

    if (!token) {
      navigate('/login', { replace: true });
      return;
    }

    storeToken(token);
    refreshUser().then(() => navigate('/', { replace: true }));
  }, [navigate, storeToken, refreshUser]);

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center text-gray-400">
      Signing you in...
    </div>
  );
}
