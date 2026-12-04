import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@/generated/prisma/client.js";

const connectionString = `${process.env.DATABASE_URL}`;

if (!connectionString) {
  throw new Error("DATABASE_URL is not defined");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

/** Runs `work` atomically; services pass `tx` on to the repositories involved. */
const runInTransaction = <T>(
  work: (tx: Prisma.TransactionClient) => Promise<T>,
) => prisma.$transaction(work);

export { prisma, runInTransaction };
