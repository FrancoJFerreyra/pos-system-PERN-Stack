import { create } from "zustand";
import { useCartStore } from "@/modules/cart/store/cart.store";
import { announce, listen } from "@/shared/lib/authChannel";
import { setAccessToken } from "@/shared/lib/accessToken";
import {
  cardLoginRequest,
  loginRequest,
  logoutRequest,
  refreshSession,
  setSessionLostHandler,
  setSessionRefreshedHandler,
} from "@/shared/lib/authSession";
import { queryClient } from "@/shared/lib/queryClient";
import { queryCachePersister } from "@/shared/lib/queryPersister";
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
    announce({ type: "login", userId: user.id });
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
    announce({ type: "logout" });
  },
}));

/**
 * Drops everything the previous user left in this browser. The state goes
 * first so that screens unmount before their queries are discarded.
 */
function endLocalSession() {
  setAccessToken(null);
  useAuthStore.setState({ status: "anonymous", user: null });
  discardUserData();
}

function discardUserData() {
  useCartStore.getState().clear();
  void queryClient.cancelQueries();
  queryClient.clear();
  // The saved copy goes too: the next user must not start from this one's.
  queryCachePersister.removeClient().catch(() => {
    // No IndexedDB, so there is no saved copy to remove.
  });
}

// A refresh that fails means the session is over, not that one request failed.
setSessionLostHandler(endLocalSession);

// Role and permissions may have changed since the login. Only the signed-in
// user is updated: restoring and switching users have their own paths.
setSessionRefreshedHandler(({ user }) => {
  const current = useAuthStore.getState();
  if (current.status === "authenticated" && current.user?.id === user.id) {
    useAuthStore.setState({ user });
  }
});

listen((message) => {
  if (message.type === "logout") {
    endLocalSession();
    return;
  }

  // Someone signed in on another tab. The cookie is shared, so this tab must
  // adopt that session; if it was a different user, nothing of the previous
  // one may stay on screen. "loading" makes the mounted page restore it.
  const { status, user } = useAuthStore.getState();
  if (status === "authenticated" && user?.id === message.userId) return;
  setAccessToken(null);
  discardUserData();
  useAuthStore.setState({ status: "loading", user: null });
});
