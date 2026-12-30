// SQLite behind the D1 calls the Worker makes, with the real migrations applied.
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const MIGRATIONS = new URL("../migrations/", import.meta.url);

export function d1() {
  const db = new DatabaseSync(":memory:");
  for (const file of readdirSync(MIGRATIONS).sort()) db.exec(readFileSync(new URL(file, MIGRATIONS), "utf8"));
  return {
    db,
    writes: 0, // rows written, as D1 bills them
    prepare: (sql) => ({ bind: (...args) => ({ sql, args, all: async () => ({ results: db.prepare(sql).all(...args) }) }) }),
    async batch(list) {
      db.exec("BEGIN");
      try {
        for (const { sql, args } of list) this.writes += Number(db.prepare(sql).run(...args).changes);
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  };
}
