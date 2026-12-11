import { toSkipTake } from "@/common/http/pagination.js";
import { Prisma, User } from "@/generated/prisma/client.js";
import { prisma } from "@/lib/prisma.js";
import { GetAllUserQuery } from "./user.types.js";

/** Arbitrary number naming the advisory lock of user changes. */
const USER_CHANGES_LOCK = 1_001;

export const userRepository = {
  /** Soft deleted users are invisible; blocked ones are not. */
  findByUsername(username: string) {
    return prisma.user.findFirst({ where: { username, deletedAt: null } });
  },

  findById(id: number, db: Prisma.TransactionClient = prisma) {
    return db.user.findFirst({ where: { id, deletedAt: null } });
  },

  findByCardRefHash(cardRefHash: string) {
    return prisma.user.findFirst({ where: { cardRefHash, deletedAt: null } });
  },

  /** Writes only over the hash that was verified, so one racer wins. */
  async replacePasswordHash(
    tx: Prisma.TransactionClient,
    id: number,
    currentHash: string,
    newHash: string,
  ) {
    const { count } = await tx.user.updateMany({
      where: { id, passwordHash: currentHash, blocked: false, deletedAt: null },
      data: { passwordHash: newHash },
    });
    return count === 1;
  },

  /**
   * Share-locks the user, only if still able to log in with the credentials
   * that were checked. Logins run side by side; a change to the user waits for
   * them, and a login arriving during a change waits and then finds no row.
   */
  async lockUnchanged(tx: Prisma.TransactionClient, user: User) {
    const rows = await tx.$queryRaw<{ id: number }[]>`
      SELECT id FROM users
      WHERE id = ${user.id}
        AND "passwordHash" = ${user.passwordHash}
        AND "cardRefHash" IS NOT DISTINCT FROM ${user.cardRefHash}
        AND role = ${user.role}::"Role"
        AND NOT blocked AND "deletedAt" IS NULL
      FOR SHARE`;
    return rows.length === 1;
  },

  async findMany(query: GetAllUserQuery) {
    const where = { deletedAt: null };
    const [items, total] = await prisma.$transaction([
      prisma.user.findMany({
        where,
        orderBy: { id: "asc" },
        ...toSkipTake(query),
      }),
      prisma.user.count({ where }),
    ]);
    return { items, total };
  },

  /**
   * A lock tied to no row, held until the transaction ends: user changes run
   * one at a time. The "one admin remains" rule depends on it, so anything that
   * can remove an admin has to take it first.
   */
  async queueUserChange(tx: Prisma.TransactionClient) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${USER_CHANGES_LOCK})`;
  },

  async findActiveAdminIds(tx: Prisma.TransactionClient) {
    const admins = await tx.user.findMany({
      where: { role: "ADMIN", blocked: false, deletedAt: null },
      select: { id: true },
    });
    return admins.map(({ id }) => id);
  },

  /**
   * Holds the user still: logins wait. `NO KEY` lets a token rotation in
   * flight finish, which a plain `FOR UPDATE` would deadlock with.
   */
  async lockById(tx: Prisma.TransactionClient, id: number) {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${id} FOR NO KEY UPDATE`;
    return tx.user.findFirst({ where: { id, deletedAt: null } });
  },

  update(
    tx: Prisma.TransactionClient,
    id: number,
    data: Prisma.UserUpdateInput,
  ) {
    return tx.user.update({ where: { id }, data });
  },

  countActiveAdmins() {
    return prisma.user.count({
      where: { role: "ADMIN", blocked: false, deletedAt: null },
    });
  },

  create(data: Prisma.UserCreateInput) {
    return prisma.user.create({ data });
  },
};
