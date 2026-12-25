/** FileRenamer owns a standalone file, never a table in Zotero's library DB. */
export const sides = ["references", "citations"] as const;
export type Side = typeof sides[number];
export type IdentifierKind = "arxiv" | "doi";
type SqlValue = string | number | null;
interface Row { getResultByName(name: string): SqlValue }
interface Connection {
  execute(sql: string, params?: SqlValue[]): Promise<Row[]>;
  executeTransaction<T>(fn: () => Promise<T>, mode: "IMMEDIATE"): Promise<T>;
  close(): Promise<void>;
}
interface SqliteModule {
  openConnection(options: {
    path: string;
    openNotExclusive: boolean;
    sharedMemoryCache: boolean;
  }): Promise<Connection>;
}

const schema = [
  // A successful empty list needs its own timestamp, even with no edges.
  `CREATE TABLE relation_lists (
    root_recid INTEGER NOT NULL CHECK (root_recid > 0),
    kind TEXT NOT NULL CHECK (kind IN ('references', 'citations')),
    refreshed_at INTEGER NOT NULL CHECK (refreshed_at >= 0),
    PRIMARY KEY (root_recid, kind)
  )`,
  `CREATE TABLE relations (
    root_recid INTEGER NOT NULL,
    kind TEXT NOT NULL,
    related_recid INTEGER NOT NULL CHECK (related_recid > 0),
    position INTEGER NOT NULL CHECK (position > 0),
    PRIMARY KEY (root_recid, kind, related_recid),
    FOREIGN KEY (root_recid, kind) REFERENCES relation_lists ON DELETE CASCADE
  )`,
  `CREATE TABLE identifiers (
    kind TEXT NOT NULL CHECK (kind IN ('arxiv', 'doi')),
    identifier TEXT NOT NULL,
    recid INTEGER CHECK (recid > 0),
    refreshed_at INTEGER NOT NULL CHECK (refreshed_at >= 0),
    PRIMARY KEY (kind, identifier)
  )`,
];

export class RelationDatabase {
  constructor(private readonly db: Connection) {}

  async list(recid: string, side: Side) {
    const rows = await this.db.execute(
      `SELECT refreshed_at, related_recid, position FROM relation_lists
       LEFT JOIN relations USING (root_recid, kind)
       WHERE root_recid = ? AND kind = ?`, [Number(recid), side],
    );
    if (!rows.length) return undefined;
    const positions = new Map<string, number>();
    for (const row of rows) {
      const id = row.getResultByName("related_recid");
      if (id === null) continue;
      const position = Number(row.getResultByName("position"));
      if (!validID(id) || !Number.isSafeInteger(position) || position < 1) {
        throw new Error(`Invalid ${side} entry for INSPIRE ${recid}`);
      }
      positions.set(String(id), position);
    }
    return { timestamp: Number(rows[0].getResultByName("refreshed_at")), positions };
  }

  async replaceList(recid: string, side: Side, positions: Map<string, number>) {
    await this.db.executeTransaction(() =>
      this.writeList(recid, side, positions, Date.now()), "IMMEDIATE");
  }

  private async writeList(recid: string, side: Side, positions: Map<string, number>, timestamp: number) {
    const root = Number(recid);
    await this.db.execute("DELETE FROM relations WHERE root_recid = ? AND kind = ?", [root, side]);
    await this.db.execute(
      `INSERT INTO relation_lists (root_recid, kind, refreshed_at) VALUES (?, ?, ?)
       ON CONFLICT(root_recid, kind) DO UPDATE SET refreshed_at = excluded.refreshed_at`,
      [root, side, timestamp],
    );
    // Keep each statement under the 999-parameter limit of older SQLite builds.
    const entries = [...positions];
    for (let start = 0; start < entries.length; start += 200) {
      const batch = entries.slice(start, start + 200);
      await this.db.execute(
        `INSERT INTO relations (root_recid, kind, related_recid, position)
         VALUES ${batch.map(() => "(?, ?, ?, ?)").join(", ")}`,
        batch.flatMap(([id, position]) => [root, side, Number(id), position]),
      );
    }
  }

  async identifier(kind: IdentifierKind, value: string) {
    const [row] = await this.db.execute(
      "SELECT recid, refreshed_at FROM identifiers WHERE kind = ? AND identifier = ?", [kind, value],
    );
    if (!row) return undefined;
    const id = row.getResultByName("recid");
    if (id !== null && !validID(id)) throw new Error(`Invalid INSPIRE ID for ${value}`);
    return { recid: id === null ? null : String(id), timestamp: Number(row.getResultByName("refreshed_at")) };
  }

  async saveIdentifier(kind: IdentifierKind, value: string, recid: string | null, timestamp = Date.now()) {
    await this.db.execute(
      `INSERT INTO identifiers (kind, identifier, recid, refreshed_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(kind, identifier) DO UPDATE SET recid = excluded.recid, refreshed_at = excluded.refreshed_at`,
      [kind, value, recid === null ? null : Number(recid), timestamp],
    );
  }

  async initialize(directory: string, warnings: string[]) {
    await this.db.execute("PRAGMA foreign_keys = ON");
    const [row] = await this.db.execute("PRAGMA user_version");
    const version = Number(row.getResultByName("user_version"));
    if (version === 1) return;
    if (version !== 0) throw new Error(`Unsupported FileRenamer database version ${version}`);

    // Import once, so later manual edits and deletions cannot be undone by old files.
    const paths = await IOUtils.getChildren(directory);
    await this.db.executeTransaction(async () => {
      for (const sql of schema) await this.db.execute(sql);
      for (const path of paths) {
        const name = PathUtils.filename(path);
        const root = /^([1-9]\d*)\.json$/.exec(name)?.[1];
        if (!root && name !== "identifiers.json") continue;
        let data;
        try {
          data = await IOUtils.readJSON(path);
        } catch (err) {
          warnings.push(`Could not import ${name}.`);
          Zotero.logError(`[FileRenamer] Cannot import ${name}: ${err}`);
          continue;
        }
        if (root) {
          for (const side of sides) {
            const entry = data?.[side];
            const positions = parsePositions(entry?.positions);
            if (positions && validTime(entry?.timestamp)) {
              await this.writeList(root, side, positions, entry.timestamp);
            }
          }
        } else {
          for (const [key, entry] of Object.entries<any>(data ?? {})) {
            const [kind, ...parts] = key.split(":");
            if ((kind === "doi" || kind === "arxiv") && parts.length &&
              validID(entry?.recid) && validTime(entry?.timestamp)) {
              await this.saveIdentifier(kind, parts.join(":"), entry.recid, entry.timestamp);
            }
          }
        }
      }
      await this.importLegacyPreferences();
      await this.db.execute("PRAGMA user_version = 1");
    }, "IMMEDIATE");
  }

  private async importLegacyPreferences() {
    // Pre-1.2 maps were sometimes partial. Timestamp zero marks them as
    // fallback only and makes them immediately eligible for a real refresh.
    for (const name of ["inspireCache", "localRelationCache"]) {
      let data;
      try {
        const raw = Zotero.Prefs.get(`extensions.zotero.filerenamer.${name}`, true);
        if (!raw || typeof raw !== "string") continue;
        data = JSON.parse(raw);
      } catch (err) {
        Zotero.logError(`[FileRenamer] Cannot import ${name}: ${err}`);
        continue;
      }
      for (const [id, entry] of Object.entries<any>(data ?? {})) {
        if (!validID(id) || (name === "localRelationCache" && !entry?.hasFetchedRelations)) continue;
        for (const side of sides) {
          const positions = parsePositions(entry?.[side]);
          if (!positions?.size) continue;
          const exists = await this.db.execute(
            "SELECT 1 FROM relation_lists WHERE root_recid = ? AND kind = ?", [Number(id), side],
          );
          if (!exists.length) await this.writeList(id, side, positions, 0);
        }
      }
    }
  }
}

function validID(id: unknown): boolean {
  return /^[1-9]\d*$/.test(String(id)) && Number.isSafeInteger(Number(id));
}

function validTime(value: unknown): boolean {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function parsePositions(data: unknown): Map<string, number> | undefined {
  if (!data || typeof data !== "object" || Array.isArray(data)) return;
  const positions = new Map<string, number>();
  for (const [id, n] of Object.entries(data)) {
    if (!validID(id) || !Number.isSafeInteger(n) || n < 1) return;
    positions.set(id, n);
  }
  return positions;
}

// Open only for an explicit Update. No transaction spans an HTTP request.
export async function withRelationDatabase<T>(
  warnings: string[],
  work: (store: RelationDatabase) => Promise<T>,
): Promise<T> {
  const directory = PathUtils.join(Zotero.DataDirectory.dir, "zoterofilerenamer");
  await IOUtils.makeDirectory(directory, { ignoreExisting: true });
  const sqlite = Zotero.DB.Sqlite as SqliteModule;
  const db = await sqlite.openConnection({
    path: PathUtils.join(directory, "relations.sqlite"),
    openNotExclusive: true,
    sharedMemoryCache: false,
  });
  try {
    const store = new RelationDatabase(db);
    await store.initialize(directory, warnings);
    return await work(store);
  } finally {
    await db.close();
  }
}
