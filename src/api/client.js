import axios from "axios";

export const API_BASE_URL =
  process.env.REACT_APP_API_BASE_URL || "http://127.0.0.1:8000";

export const AUTH_TOKEN_STORAGE_KEY = "warehouse-rl-access-token";

export function getAccessToken() {
  return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
}

export function setAccessToken(token) {
  if (token) {
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  }
}

export function clearAuthSession() {
  window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);

  delete apiClient.defaults.headers.common.Authorization;
  delete apiClient.defaults.headers.Authorization;
}

const apiClient = axios.create({
  baseURL: API_BASE_URL,
});

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  } else if (config.headers) {
    delete config.headers.Authorization;
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;

    if (status === 401) {
      clearAuthSession();
      window.dispatchEvent(new Event("auth:unauthorized"));
    }

    return Promise.reject(error);
  }
);

export function buildWebSocketUrl(path, { includeToken = true } = {}) {
  const baseUrl = new URL(API_BASE_URL);
  const protocol = baseUrl.protocol === "https:" ? "wss:" : "ws:";

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const wsUrl = new URL(normalizedPath, `${protocol}//${baseUrl.host}`);

  if (includeToken) {
    const token = getAccessToken();

    if (token) {
      wsUrl.searchParams.set("token", token);
    }
  }

  return wsUrl.toString();
}

export default apiClient;