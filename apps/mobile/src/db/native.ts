import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite";
import type { Database } from "./repository";
import { runExclusive } from "./transaction";
function wrap(database: SQLiteDatabase): Database {
  return {
    execAsync: (sql) => database.execAsync(sql),
    runAsync: (sql, ...params) => database.runAsync(sql, ...params),
    getAllAsync: (sql, ...params) => database.getAllAsync(sql, ...params),
    getFirstAsync: (sql, ...params) => database.getFirstAsync(sql, ...params),
    async withExclusiveTransactionAsync(task) {
      const connection = await openDatabaseAsync("expenses.db", {
        useNewConnection: true,
      });
      try {
        await runExclusive(wrap(connection), task);
      } finally {
        await connection.closeAsync();
      }
    },
  };
}
export async function openLocalDatabase(): Promise<Database> {
  return wrap(await openDatabaseAsync("expenses.db"));
}
