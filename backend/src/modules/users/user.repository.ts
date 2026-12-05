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

  /** Writes only over the hash that was verified, so one racer wins. */
  async replacePasswordHash(
    tx: Prisma.TransactionClient,
    id: number,
    currentHash: string,
    newHash: string,
  ) {
    const { count } = await tx.user.updateMany({
      where: { id, passwordHash: currentHash },
      data: { passwordHash: newHash },
    });
    return count === 1;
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
