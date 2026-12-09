import axios from "axios";
import type { AuthSession } from "../types/auth";
import { setAccessToken } from "./accessToken";

// A bare instance: it must not go through the interceptors of `apiClient`,
// or a failed refresh would try to refresh itself.
const authClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 10000,
  withCredentials: true,
});

let refreshing: Promise<AuthSession> | null = null;

/**
 * Trades the refresh cookie for a new access token. Each refresh token works
 * once, so concurrent callers share one request: a second one would present
 * a used token and revoke the whole session.
 */
export const refreshSession = () => {
  refreshing ??= authClient
    .post<{ data: AuthSession }>("/api/auth/refresh")
    .then(({ data }) => {
      setAccessToken(data.data.accessToken);
      return data.data;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
};

/** Revokes the session of the refresh cookie and clears the cookie. */
export const logoutRequest = () => authClient.post("/api/auth/logout");

type SessionLostHandler = () => void;
let onSessionLost: SessionLostHandler = () => {};

/** The auth layer registers here to learn that the session cannot be renewed. */
export const setSessionLostHandler = (handler: SessionLostHandler) => {
  onSessionLost = handler;
};

export const notifySessionLost = () => {
  setAccessToken(null);
  onSessionLost();
};
