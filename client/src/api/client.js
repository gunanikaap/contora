import axios from 'axios';

const TOKEN_KEY = 'cineverse_token';

// Auth endpoints whitelist — these must reach the network even while
// sessionExpired is true, otherwise the user couldn't sign back in.
const AUTH_ENDPOINTS = ['/auth/login', '/auth/register', '/auth/me'];

let _markSessionExpired = () => {};
let _isSessionExpired = () => false;

export function registerSessionHandlers({ markExpired, isExpired }) {
  _markSessionExpired = markExpired;
  _isSessionExpired = isExpired;
}

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api',
});

apiClient.interceptors.request.use((config) => {
  const url = config.url ?? '';
  const isAuthEndpoint = AUTH_ENDPOINTS.some((p) => url.startsWith(p));
  if (_isSessionExpired() && !isAuthEndpoint) {
    return Promise.reject(Object.assign(
      new Error('Session expired'),
      { name: 'SessionExpiredError', isSessionExpired: true }
    ));
  }
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      _markSessionExpired();
    }
    return Promise.reject(error);
  }
);

export default apiClient;
