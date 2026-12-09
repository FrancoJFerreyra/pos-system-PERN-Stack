export type AuthMessage =
  { type: "login"; userId: number } | { type: "logout" };

const CHANNEL_NAME = "pos-auth";

// Absent in very old browsers: tabs then simply do not hear each other.
const channel =
  typeof BroadcastChannel === "undefined"
    ? null
    : new BroadcastChannel(CHANNEL_NAME);

const isAuthMessage = (data: unknown): data is AuthMessage => {
  if (typeof data !== "object" || data === null || !("type" in data)) {
    return false;
  }
  return (
    data.type === "logout" ||
    (data.type === "login" &&
      "userId" in data &&
      typeof data.userId === "number")
  );
};

/** Tells the other tabs of this browser; the sender never hears itself. */
export const announce = (message: AuthMessage) => {
  channel?.postMessage(message);
};

export const listen = (handler: (message: AuthMessage) => void) => {
  channel?.addEventListener("message", ({ data }) => {
    if (isAuthMessage(data)) handler(data);
  });
};
