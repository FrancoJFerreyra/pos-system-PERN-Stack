import { Prisma } from "@/generated/prisma/client.js";
import { prisma } from "@/lib/prisma.js";

export const userRepository = {
  /** Soft deleted users are invisible; blocked ones are not. */
  findByUsername(username: string) {
    return prisma.user.findFirst({ where: { username, deletedAt: null } });
  },

  findById(id: number) {
    return prisma.user.findFirst({ where: { id, deletedAt: null } });
  },

  findByCardRefHash(cardRefHash: string) {
    return prisma.user.findFirst({ where: { cardRefHash, deletedAt: null } });
  },

  updatePasswordHash(
    tx: Prisma.TransactionClient,
    id: number,
    passwordHash: string,
  ) {
    return tx.user.update({ where: { id }, data: { passwordHash } });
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
