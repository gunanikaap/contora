import apiClient from './client.js';

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api';

export const authApi = {
  register(data) {
    return apiClient.post('/auth/register', data);
  },

  login(data) {
    return apiClient.post('/auth/login', data);
  },

  me() {
    return apiClient.get('/auth/me');
  },

  googleLoginUrl() {
    return `${BASE}/auth/google`;
  },

  verifyEmail(token) {
    return apiClient.get('/auth/verify-email', { params: { token } });
  },

  resendVerification(email) {
    return apiClient.post('/auth/resend-verification', { email });
  },
};
