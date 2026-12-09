import axios, { type InternalAxiosRequestConfig } from "axios";
import { getAccessToken } from "./accessToken";
import {
  isSessionRejected,
  notifySessionLost,
  refreshSession,
} from "./authSession";

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 10000,
});

type RetryableConfig = InternalAxiosRequestConfig & { retried?: boolean };

// A 401 from these means "wrong credentials", not "expired token".
const isAuthRoute = (url = "") => url.startsWith("/api/auth/");

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config as RetryableConfig | undefined;
    const expired =
      error.response?.status === 401 &&
      config &&
      !config.retried &&
      !isAuthRoute(config.url);

    if (!expired) {
      return Promise.reject(error);
    }

    try {
      await refreshSession();
    } catch (refreshError) {
      // Offline or a server error: keep the session and the cart, let the
      // caller see the failure and try again later.
      if (!isSessionRejected(refreshError)) {
        return Promise.reject(refreshError);
      }
      notifySessionLost();
      return Promise.reject(error);
    }
    config.retried = true;
    return apiClient(config);
  },
);
