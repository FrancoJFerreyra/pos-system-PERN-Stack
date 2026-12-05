import { Prisma } from "@/generated/prisma/client.js";
import { prisma } from "@/lib/prisma.js";

export const userRepository = {
  countActiveAdmins() {
    return prisma.user.count({
      where: { role: "ADMIN", blocked: false, deletedAt: null },
    });
  },

  create(data: Prisma.UserCreateInput) {
    return prisma.user.create({ data });
  },
};
