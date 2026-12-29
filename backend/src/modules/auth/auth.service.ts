import { randomUUID } from "node:crypto";
import { Prisma, User } from "@/generated/prisma/client.js";
import { signAccessToken, verifyAccessToken } from "@/lib/access-token.js";
import { SESSION_TTL_MS } from "@/lib/auth-config.js";
import { isDemoMode } from "@/lib/demo-mode.js";
import {
  DemoAccountError,
  UnauthorizedError,
  ValidationError,
} from "@/lib/errors.js";
import { hashPassword, verifyPassword } from "@/lib/password.js";
import { runInTransaction } from "@/lib/prisma.js";
import { generateRefreshToken, hashRefreshToken } from "@/lib/refresh-token.js";
import { DEMO_ACCOUNTS } from "../demo/demo-accounts.js";
import { permissionService } from "../permissions/permission.service.js";
import { userService } from "../users/user.service.js";
import { authRepository } from "./auth.repository.js";
import { CardLoginData, ChangePasswordData, LoginData } from "./auth.types.js";

/** Checked when the user is unknown, so both failures take the same time. */
const decoyHash = hashPassword(randomUUID());

const toPublicUser = ({ id, username, email, name, lastname, role }: User) => ({
  id,
  username,
  email,
  name,
  lastname,
  role,
});

/** The permissions let the client know which screens to offer. */
async function withPermissions<T extends { role: User["role"] }>(user: T) {
  return {
    ...user,
    permissions: await permissionService.getByRole(user.role),
  };
}

const isDemoAccount = (username: string) =>
  DEMO_ACCOUNTS.some((account) => account.username === username);

const invalidCredentials = () => new UnauthorizedError("Invalid credentials.");

/**
 * Checking credentials takes a while, so the user may have changed since. The
 * lock keeps a session from slipping in behind a revocation.
 */
async function startSession(user: User) {
  // Read first: a failure here must leave nothing half done.
  const described = await withPermissions(toPublicUser(user));

  const tokens = await runInTransaction(async (tx) => {
    if (!(await userService.lockUnchanged(tx, user))) {
      throw invalidCredentials();
    }

    const session = {
      sessionId: randomUUID(),
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    };
    return issueTokens(user, session, tx);
  });
  return { ...tokens, user: described };
}

const authenticationRequired = () =>
  new UnauthorizedError("Authentication required.");

type Session = { sessionId: string; expiresAt: Date };

/** Adds a refresh token to the session and signs an access token for it. */
async function issueTokens(
  user: User,
  { sessionId, expiresAt }: Session,
  tx?: Prisma.TransactionClient,
) {
  const refreshToken = generateRefreshToken();

  await authRepository.createRefreshToken(
    {
      tokenHash: hashRefreshToken(refreshToken),
      sessionId,
      expiresAt,
      userId: user.id,
    },
    tx,
  );

  return {
    accessToken: await signAccessToken(user.id, sessionId),
    refreshToken,
    expiresAt,
    user: toPublicUser(user),
  };
}

/** A used token coming back means two copies exist, and one may be stolen. */
async function endReusedSession(sessionId: string): Promise<never> {
  await authRepository.revokeSession(sessionId);
  throw authenticationRequired();
}

export const authService = {
  describe: withPermissions,

  /** Whoever else knew the old password loses their sessions with it. */
  async changePassword(
    { user, sessionId }: { user: { id: number }; sessionId: string },
    { currentPassword, newPassword }: ChangePasswordData,
  ) {
    // Not a 401: the session is valid, only the typed password is wrong.
    const wrongPassword = () =>
      new ValidationError("Current password is incorrect.");

    const stored = await userService.findById(user.id);
    if (!stored || stored.blocked) throw authenticationRequired();
    // Their passwords are published: one visitor must not take them away.
    if (isDemoMode() && isDemoAccount(stored.username)) {
      throw new DemoAccountError();
    }
    if (!(await verifyPassword(currentPassword, stored.passwordHash))) {
      throw wrongPassword();
    }

    await runInTransaction(async (tx) => {
      const replaced = await userService.replacePassword(
        tx,
        user.id,
        stored.passwordHash,
        newPassword,
      );
      if (!replaced) {
        const current = await userService.findById(user.id, tx);
        if (!current || current.blocked) throw authenticationRequired();
        throw wrongPassword();
      }
      await authRepository.revokeUserSessions(tx, user.id, sessionId);
    });
  },

  /** A card alone proves little, so it can never open an admin session. */
  async loginWithCard({ cardRef }: CardLoginData) {
    const user = await userService.findByCardRef(cardRef);
    if (!user || user.blocked || user.role === "ADMIN") {
      throw invalidCredentials();
    }

    return startSession(user);
  },

  /** Any token of the session ends it; with none there is nothing to do. */
  async logout(refreshToken: string) {
    const token = await authRepository.findByHash(
      hashRefreshToken(refreshToken),
    );
    if (token) await authRepository.revokeSession(token.sessionId);
  },

  /** Trades a refresh token for a new pair. Each token works only once. */
  async refresh(refreshToken: string) {
    const token = await authRepository.findByHash(
      hashRefreshToken(refreshToken),
    );
    if (!token) throw authenticationRequired();
    if (token.revokedAt) return endReusedSession(token.sessionId);
    if (token.expiresAt <= new Date()) throw authenticationRequired();

    const user = await userService.findById(token.userId);
    if (!user || user.blocked) throw authenticationRequired();

    // Failing after the rotation would make the retry look like token theft.
    const described = await withPermissions(toPublicUser(user));

    const tokens = await runInTransaction(async (tx) => {
      if (!(await authRepository.claim(tx, token.id))) return null;
      // The new token keeps the deadline: refreshing never extends a session.
      return issueTokens(user, token, tx);
    });
    if (!tokens) return endReusedSession(token.sessionId);
    return { ...tokens, user: described };
  },

  /** Resolves an access token into who is calling, as the database sees it now. */
  async authenticate(accessToken: string) {
    const claims = await verifyAccessToken(accessToken);
    if (!claims) throw authenticationRequired();

    const { userId, sessionId } = claims;
    const [user, session] = await Promise.all([
      userService.findById(userId),
      authRepository.findLiveToken(sessionId, userId),
    ]);
    if (!user || user.blocked || !session) throw authenticationRequired();

    return { user: toPublicUser(user), sessionId };
  },

  async login({ username, password }: LoginData) {
    const user = await userService.findByUsername(username);
    const matches = await verifyPassword(
      password,
      user?.passwordHash ?? (await decoyHash),
    );

    // One message for every cause: it must not reveal which users exist.
    if (!user || !matches || user.blocked) {
      throw invalidCredentials();
    }

    return startSession(user);
  },
};
