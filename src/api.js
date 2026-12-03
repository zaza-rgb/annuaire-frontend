// src/api.js
import axios from 'axios';
import i18n from './i18n';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/v1',
  headers: { Accept: 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  config.headers['Accept-Language'] = i18n.resolvedLanguage || 'fr';

  // Photo : laisse le navigateur écrire « multipart/form-data; boundary=… »
  if (config.data instanceof FormData) {
    config.headers.setContentType(false);
  }
  return config;
});

export default api;