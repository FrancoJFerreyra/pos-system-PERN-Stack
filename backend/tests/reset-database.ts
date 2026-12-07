import { prisma } from "@/lib/prisma.js";
import { assertIsTestDatabase } from "./test-database.js";

/** Empties every table so each integration test starts from a clean state. */
export async function resetDatabase() {
  assertIsTestDatabase(new URL(process.env.DATABASE_URL as string));
  await prisma.$executeRawUnsafe(
    "TRUNCATE TABLE products, categories, orders, cash_sessions, payments, users, refresh_tokens, role_permissions RESTART IDENTITY CASCADE",
  );
}
