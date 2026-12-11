import { z } from "zod";
import { paginate } from "@/common/http/pagination.js";
import { Prisma, User } from "@/generated/prisma/client.js";
import { hashCardRef } from "@/lib/card-ref.js";
import {
  ConflictError,
  ForbiddenError,
  ResourceNotFoundError,
  UniqueConstraintError,
  ValidationError,
} from "@/lib/errors.js";
import { hashPassword } from "@/lib/password.js";
import { mapPrismaError } from "@/lib/prisma-errors.js";
import { runInTransaction } from "@/lib/prisma.js";
import { sessionService } from "../auth/session.service.js";
import { userRepository } from "./user.repository.js";
import { initialAdminSchema } from "./user.schemas.js";
import {
  CreateUserData,
  GetAllUserQuery,
  UpdateUserData,
} from "./user.types.js";

export class InvalidAdminConfigError extends Error {
  constructor(details: string) {
    super(`There is no active admin and one cannot be created:\n${details}`);
    this.name = this.constructor.name;
  }
}

/** What admins see: never the hashes, only whether there is a card. */
const toUserView = ({
  passwordHash,
  cardRefHash,
  deletedAt,
  ...user
}: User) => ({ ...user, hasCard: cardRefHash !== null });

/** A card alone can open a session, so admins must not have one. */
function assertCardAllowed(role: User["role"], cardRef?: string | null) {
  if (role === "ADMIN" && cardRef) {
    throw new ValidationError("An admin cannot have a card.");
  }
}

const isActiveAdmin = ({ role, blocked, deletedAt }: User) =>
  role === "ADMIN" && !blocked && !deletedAt;

async function lockExisting(tx: Prisma.TransactionClient, id: number) {
  const user = await userRepository.lockById(tx, id);
  if (!user) throw new ResourceNotFoundError("User", { id });
  return user;
}

/** The app must never be left without someone able to manage it. */
function assertAnAdminRemains(activeAdminIds: number[], leaving: User) {
  if (
    isActiveAdmin(leaving) &&
    !activeAdminIds.some((id) => id !== leaving.id)
  ) {
    throw new ConflictError("There must be at least one active admin.");
  }
}

export const userService = {
  async getAll(query: GetAllUserQuery) {
    const { items, total } = await userRepository.findMany(query);
    return paginate(query, { items: items.map(toUserView), total });
  },

  async getById(id: number) {
    const user = await userRepository.findById(id);
    if (!user) throw new ResourceNotFoundError("User", { id });
    return toUserView(user);
  },

  async create({ password, cardRef, ...data }: CreateUserData) {
    assertCardAllowed(data.role, cardRef);

    const user = await userRepository.create({
      ...data,
      passwordHash: await hashPassword(password),
      cardRefHash: cardRef ? hashCardRef(cardRef) : null,
    });
    return toUserView(user);
  },

  update(id: number, { cardRef, ...data }: UpdateUserData, actorId: number) {
    return runInTransaction(async (tx) => {
      await userRepository.queueUserChange(tx);
      const adminIds = await userRepository.findActiveAdminIds(tx);
      const user = await lockExisting(tx, id);

      const next = { ...user, ...data };
      const roleChanged = next.role !== user.role;
      const gotBlocked = next.blocked && !user.blocked;
      if (id === actorId && (roleChanged || gotBlocked)) {
        throw new ForbiddenError("You cannot block or demote yourself.");
      }
      if (!isActiveAdmin(next)) assertAnAdminRemains(adminIds, user);
      assertCardAllowed(next.role, cardRef);

      let cardRefHash: string | null | undefined;
      if (next.role === "ADMIN" || cardRef === null) cardRefHash = null;
      else if (cardRef) cardRefHash = hashCardRef(cardRef);
      // Whoever holds a lost card may be logged in with it.
      const cardGone =
        user.cardRefHash !== null &&
        cardRefHash !== undefined &&
        cardRefHash !== user.cardRefHash;

      // Revoking before writing keeps the lock order of a token rotation.
      if (roleChanged || gotBlocked || cardGone) {
        await sessionService.revokeUserSessions(tx, id);
      }

      return toUserView(
        await userRepository.update(tx, id, { ...data, cardRefHash }),
      );
    });
  },

  async resetPassword(id: number, password: string, actorId: number) {
    // Their own change must prove the current password.
    if (id === actorId) {
      throw new ForbiddenError("Change your own password from your account.");
    }
    // Hashing is slow on purpose, so it happens before taking the lock.
    const passwordHash = await hashPassword(password);

    await runInTransaction(async (tx) => {
      await lockExisting(tx, id);
      await sessionService.revokeUserSessions(tx, id);
      await userRepository.update(tx, id, { passwordHash });
    });
  },

  /** Soft delete: username and email stay taken, the card is freed. */
  async delete(id: number, actorId: number) {
    if (id === actorId) {
      throw new ForbiddenError("You cannot delete yourself.");
    }

    return runInTransaction(async (tx) => {
      await userRepository.queueUserChange(tx);
      const adminIds = await userRepository.findActiveAdminIds(tx);
      const user = await lockExisting(tx, id);
      assertAnAdminRemains(adminIds, user);

      await sessionService.revokeUserSessions(tx, id);
      return toUserView(
        await userRepository.update(tx, id, {
          deletedAt: new Date(),
          cardRefHash: null,
        }),
      );
    });
  },

  /** Holds the user still until `tx` ends; `false` if it already changed. */
  lockUnchanged(tx: Prisma.TransactionClient, user: User) {
    return userRepository.lockUnchanged(tx, user);
  },

  /** `false` if the password changed since read, or the user went inactive. */
  async replacePassword(
    tx: Prisma.TransactionClient,
    id: number,
    currentHash: string,
    newPassword: string,
  ) {
    return userRepository.replacePasswordHash(
      tx,
      id,
      currentHash,
      await hashPassword(newPassword),
    );
  },

  findByCardRef(cardRef: string) {
    return userRepository.findByCardRefHash(hashCardRef(cardRef));
  },

  findById(id: number, tx?: Prisma.TransactionClient) {
    return userRepository.findById(id, tx);
  },

  findByUsername(username: string) {
    return userRepository.findByUsername(username);
  },

  /** Without an admin nobody could create users, so the app bootstraps one. */
  async ensureInitialAdmin(env: Record<string, string | undefined>) {
    if ((await userRepository.countActiveAdmins()) > 0) return;

    const config = initialAdminSchema.safeParse(env);
    if (!config.success) {
      throw new InvalidAdminConfigError(z.prettifyError(config.error));
    }

    const admin = {
      username: config.data.ADMIN_USERNAME,
      email: config.data.ADMIN_EMAIL,
      passwordHash: await hashPassword(config.data.ADMIN_PASSWORD),
      name: "System",
      lastname: "Administrator",
      role: "ADMIN" as const,
    };

    try {
      await userRepository.create(admin);
    } catch (error) {
      if (!(mapPrismaError(error) instanceof UniqueConstraintError)) {
        throw error;
      }
      throw new InvalidAdminConfigError(
        "ADMIN_USERNAME or ADMIN_EMAIL already belongs to another user.",
      );
    }
  },
};
