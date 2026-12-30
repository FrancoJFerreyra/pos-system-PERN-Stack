import "dotenv/config";
import { prisma } from "@/lib/prisma.js";
import { resetDemoData } from "./demo-seed.js";

try {
  await resetDemoData();
  console.log("Demo data reset.");
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Demo reset failed: ${message.trim().replace(/\s+/g, " ")}`);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
