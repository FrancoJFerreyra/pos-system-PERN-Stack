import { Role } from "@/generated/prisma/enums.js";
import { prisma } from "@/lib/prisma.js";

export const permissionRepository = {
  findAll() {
    return prisma.rolePermission.findMany();
  },

  save(role: Role, permissions: string[]) {
    return prisma.rolePermission.upsert({
      where: { role },
      create: { role, permissions },
      update: { permissions },
    });
  },
};
