import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

type Params = (string | number | null)[];

/** The plugin and an independent SQL editor share a private database per test. */
export function createTestSqlite() {
  const dir = mkdtempSync(join(tmpdir(), "filerenamer-test-"));
  const file = join(dir, "test.sqlite");
  const editor = new DatabaseSync(file);
  const connections = new Set<DatabaseSync>([editor]);

  class Connection {
    private db = new DatabaseSync(file);

    constructor() {
      connections.add(this.db);
    }

    async execute(sql: string, params: Params = []) {
      return this.db.prepare(sql).all(...params).map(row => ({
        getResultByName: (name: string) => row[name],
      }));
    }

    async executeTransaction<T>(fn: (conn: this) => Promise<T>, mode = "DEFERRED"): Promise<T> {
      this.db.exec(`BEGIN ${mode} TRANSACTION`);
      try {
        const result = await fn(this);
        this.db.exec("COMMIT");
        return result;
      } catch (err) {
        this.db.exec("ROLLBACK");
        throw err;
      }
    }

    async close() {
      this.db.close();
      connections.delete(this.db);
    }
  }

  return {
    Sqlite: {
      async openConnection(_options: { path: string; [key: string]: unknown }) {
        return new Connection();
      },
    },
    query(sql: string, params: Params = []) {
      return editor.prepare(sql).all(...params).map(row => ({ ...row }));
    },
    close() {
      for (const db of connections) db.close();
      connections.clear();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
