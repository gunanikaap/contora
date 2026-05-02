import { createContext, useCallback, useEffect, useRef, useState } from 'react';
import { authApi } from '../api/auth.js';
import { usersApi } from '../api/users.js';
import { registerSessionHandlers } from '../api/client.js';

const TOKEN_KEY = 'cineverse_token';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ratingCount, setRatingCount] = useState(0);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [expiredFromPath, setExpiredFromPath] = useState(null);

  // Mirrors sessionExpired for the axios request interceptor, which runs
  // outside React's render cycle and needs a synchronous read.
  const sessionExpiredRef = useRef(false);

  const markSessionExpired = useCallback(() => {
    if (sessionExpiredRef.current) return;
    sessionExpiredRef.current = true;
    setExpiredFromPath(window.location.pathname + window.location.search);
    setSessionExpired(true);
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const clearSessionExpired = useCallback(() => {
    sessionExpiredRef.current = false;
    setSessionExpired(false);
    setExpiredFromPath(null);
  }, []);

  useEffect(() => {
    registerSessionHandlers({
      markExpired: markSessionExpired,
      isExpired: () => sessionExpiredRef.current,
    });
  }, [markSessionExpired]);

  const refreshUser = useCallback(async () => {
    const stored = localStorage.getItem(TOKEN_KEY);
    if (!stored) {
      setUser(null);
      setRatingCount(0);
      setLoading(false);
      return;
    }
    try {
      const { data } = await authApi.me();
      setUser(data.user);
      // ratingCount sits alongside user rather than on it — the safeUser
      // shape is a server projection of the User document and we don't
      // want to muddy it with derived counts.
      setRatingCount(data.ratingCount ?? 0);
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      setToken(null);
      setUser(null);
      setRatingCount(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  function storeToken(newToken) {
    localStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);
    clearSessionExpired();
  }

  async function login(credentials) {
    const { data } = await authApi.login(credentials);
    storeToken(data.token);
    setUser(data.user);
    return data;
  }

  // Email-verification flow: register no longer issues a JWT. The
  // controller responds with `{message, email}` and the page uses the
  // returned email to navigate to /verify-email-sent.
  async function register(credentials) {
    const { data } = await authApi.register(credentials);
    return data;
  }

  async function updateUser(patch) {
    const { data } = await usersApi.updateMe(patch);
    setUser(data.user);
    return data.user;
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setRatingCount(0);
    clearSessionExpired();
  }

  return (
    <AuthContext.Provider value={{
      user,
      ratingCount,
      token,
      loading,
      sessionExpired,
      expiredFromPath,
      login,
      register,
      logout,
      refreshUser,
      updateUser,
      storeToken,
      markSessionExpired,
      clearSessionExpired,
    }}>
      {children}
    </AuthContext.Provider>
  );
}
