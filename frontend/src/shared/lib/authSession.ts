import axios, { isAxiosError } from "axios";
import type { AuthSession } from "../types/auth";
import { setAccessToken } from "./accessToken";

// A bare instance: it must not go through the interceptors of `apiClient`,
// or a failed refresh would try to refresh itself.
const authClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 10000,
  withCredentials: true,
});

const REFRESH_LOCK = "pos-auth-refresh";

/**
 * Tabs share one refresh cookie that rotates on every use, so two tabs
 * refreshing at once would present a used token and revoke the session.
 * The lock makes them take turns; without it (insecure context) a tab only
 * guards against itself.
 */
const inTurns = <T>(task: () => Promise<T>): Promise<T> =>
  "locks" in navigator ? navigator.locks.request(REFRESH_LOCK, task) : task();

let refreshing: Promise<AuthSession> | null = null;

type SessionRefreshedHandler = (session: AuthSession) => void;
let onSessionRefreshed: SessionRefreshedHandler = () => {};

/** The auth layer registers here: a refresh brings the user's current data. */
export const setSessionRefreshedHandler = (
  handler: SessionRefreshedHandler,
) => {
  onSessionRefreshed = handler;
};

/**
 * Trades the refresh cookie for a new access token. Each refresh token works
 * once, so concurrent callers share one request: a second one would present
 * a used token and revoke the whole session.
 */
export const refreshSession = () => {
  refreshing ??= inTurns(() =>
    authClient.post<{ data: AuthSession }>("/api/auth/refresh"),
  )
    .then(({ data }) => {
      setAccessToken(data.data.accessToken);
      onSessionRefreshed(data.data);
      return data.data;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
};

export const loginRequest = async (credentials: {
  username: string;
  password: string;
}) => {
  const { data } = await authClient.post<{ data: AuthSession }>(
    "/api/auth/login",
    credentials,
  );
  return data.data;
};

export const cardLoginRequest = async (cardRef: string) => {
  const { data } = await authClient.post<{ data: AuthSession }>(
    "/api/auth/login/card",
    { cardRef },
  );
  return data.data;
};

/** Revokes the session of the refresh cookie and clears the cookie. */
export const logoutRequest = () => authClient.post("/api/auth/logout");

/** Only a 401 proves the session is over; a network failure proves nothing. */
export const isSessionRejected = (error: unknown) =>
  isAxiosError(error) && error.response?.status === 401;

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
