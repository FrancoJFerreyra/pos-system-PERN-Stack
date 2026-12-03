import { execFileSync } from "node:child_process";
import pg from "pg";
import { getTestDatabaseUrl } from "./test-database.js";

/** Creates the test database if missing and applies every migration to it. */
export default async function setup() {
  const testUrl = new URL(getTestDatabaseUrl());
  const databaseName = testUrl.pathname.slice(1);

  const adminUrl = new URL(testUrl);
  adminUrl.pathname = "/postgres";
  const admin = new pg.Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  try {
    const { rowCount } = await admin.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [databaseName],
    );
    if (!rowCount) {
      // Identifiers cannot be parameterized; the name was validated above.
      await admin.query(`CREATE DATABASE "${databaseName.replace(/"/g, "")}"`);
    }
  } finally {
    await admin.end();
  }

  execFileSync(
    "npx",
    ["prisma", "migrate", "deploy", "--config", "prisma7.config.ts"],
    {
      env: { ...process.env, DATABASE_URL: testUrl.toString() },
      stdio: "pipe",
    },
  );
}
