import type { Database } from "./repository";

// SQLite pragmas belong to connections. Configure each fresh connection before
// BEGIN: setting foreign_keys inside an already-started transaction has no effect.
export async function runExclusive(
  connection: Database,
  task: (tx: Database) => Promise<void>,
) {
  await connection.execAsync(
    "PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;",
  );
  await connection.execAsync("BEGIN IMMEDIATE");
  try {
    await task(connection);
    await connection.execAsync("COMMIT");
  } catch (error) {
    try {
      await connection.execAsync("ROLLBACK");
    } catch {
      /* Preserve the original failure. */
    }
    throw error;
  }
}
