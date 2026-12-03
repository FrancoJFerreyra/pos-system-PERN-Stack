import "dotenv/config";

const TEST_DATABASE_SUFFIX = "-test";

/**
 * Resolves the connection string of the dedicated test database.
 * Uses TEST_DATABASE_URL when set; otherwise derives it from DATABASE_URL by
 * appending "-test" to the database name, so tests never touch dev data.
 */
export function getTestDatabaseUrl(): string {
  const explicitUrl = process.env.TEST_DATABASE_URL;
  const baseUrl = explicitUrl ?? process.env.DATABASE_URL;
  if (!baseUrl) {
    throw new Error("DATABASE_URL or TEST_DATABASE_URL must be defined");
  }

  const url = new URL(baseUrl);
  if (!explicitUrl && !url.pathname.endsWith(TEST_DATABASE_SUFFIX)) {
    url.pathname = `${url.pathname}${TEST_DATABASE_SUFFIX}`;
  }
  assertIsTestDatabase(url);
  return url.toString();
}

/** Destructive helpers (create/truncate) refuse to run on a non-test database. */
export function assertIsTestDatabase(url: URL): void {
  if (!url.pathname.endsWith(TEST_DATABASE_SUFFIX)) {
    throw new Error(
      `Refusing to use database "${url.pathname.slice(1)}": test database names must end with "${TEST_DATABASE_SUFFIX}"`,
    );
  }
}
