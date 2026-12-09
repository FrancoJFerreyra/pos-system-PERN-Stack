import { create } from "zustand";
import { useCartStore } from "@/modules/cart/store/cart.store";
import { setAccessToken } from "@/shared/lib/accessToken";
import {
  cardLoginRequest,
  loginRequest,
  logoutRequest,
  refreshSession,
  setSessionLostHandler,
} from "@/shared/lib/authSession";
import { queryClient } from "@/shared/lib/queryClient";
import type { AuthSession, AuthUser } from "@/shared/types/auth";

type AuthStatus = "loading" | "authenticated" | "anonymous";

type AuthState = {
  status: AuthStatus;
  user: AuthUser | null;
  /** Stores the answer of a login or a refresh. */
  setSession: (session: AuthSession) => void;
  /** Signs in with a username and password; rejects with the request error. */
  login: (credentials: { username: string; password: string }) => Promise<void>;
  /** Signs in with the number a card reader sent; rejects with the request error. */
  loginWithCard: (cardRef: string) => Promise<void>;
  /** Recovers the session from the refresh cookie, e.g. after a reload. */
  restore: () => Promise<void>;
  logout: () => Promise<void>;
};

export const useAuthStore = create<AuthState>()((set, get) => ({
  status: "loading",
  user: null,

  setSession: ({ accessToken, user }) => {
    setAccessToken(accessToken);
    set({ status: "authenticated", user });
  },

  login: async (credentials) => {
    get().setSession(await loginRequest(credentials));
  },

  loginWithCard: async (cardRef) => {
    get().setSession(await cardLoginRequest(cardRef));
  },

  restore: async () => {
    try {
      const { user } = await refreshSession();
      set({ status: "authenticated", user });
    } catch {
      set({ status: "anonymous", user: null });
    }
  },

  logout: async () => {
    try {
      await logoutRequest();
    } catch {
      // Unreachable server: the session still ends in this browser.
    }
    endLocalSession();
  },
}));

/**
 * Drops everything the previous user left in this browser. The state goes
 * first so that screens unmount before their queries are discarded.
 */
function endLocalSession() {
  setAccessToken(null);
  useAuthStore.setState({ status: "anonymous", user: null });
  useCartStore.getState().clear();
  void queryClient.cancelQueries();
  queryClient.clear();
}

// A refresh that fails means the session is over, not that one request failed.
setSessionLostHandler(endLocalSession);
