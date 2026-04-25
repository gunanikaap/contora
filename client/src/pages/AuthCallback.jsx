import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import Spinner from '../components/ui/Spinner.jsx';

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
    <div className="min-h-screen flex items-center justify-center">
      <Spinner label="Signing you in" />
    </div>
  );
}
