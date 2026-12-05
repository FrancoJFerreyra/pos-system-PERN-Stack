import { randomUUID } from "node:crypto";
import { User } from "@/generated/prisma/client.js";
import { signAccessToken, verifyAccessToken } from "@/lib/access-token.js";
import { SESSION_TTL_MS } from "@/lib/auth-config.js";
import { UnauthorizedError } from "@/lib/errors.js";
import { hashPassword, verifyPassword } from "@/lib/password.js";
import { generateRefreshToken, hashRefreshToken } from "@/lib/refresh-token.js";
import { userService } from "../users/user.service.js";
import { authRepository } from "./auth.repository.js";
import { LoginData } from "./auth.types.js";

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

const authenticationRequired = () =>
  new UnauthorizedError("Authentication required.");

async function startSession(user: User) {
  const sessionId = randomUUID();
  const refreshToken = generateRefreshToken();
  const createdAt = new Date();
  const expiresAt = new Date(createdAt.getTime() + SESSION_TTL_MS);

  await authRepository.createRefreshToken({
    tokenHash: hashRefreshToken(refreshToken),
    sessionId,
    createdAt,
    expiresAt,
    userId: user.id,
  });

  return {
    accessToken: await signAccessToken(user.id, sessionId),
    refreshToken,
    expiresAt,
    user: toPublicUser(user),
  };
}

export const authService = {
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
      throw new UnauthorizedError("Invalid credentials.");
    }

    return startSession(user);
  },
};
