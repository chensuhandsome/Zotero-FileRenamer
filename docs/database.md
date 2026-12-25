# Editing the FileRenamer database

The first **Update** creates `zoterofilerenamer/relations.sqlite` inside your Zotero data directory. This standalone file contains INSPIRE record numbers, positions, identifier mappings and refresh times. FileRenamer keeps basic labels, derived labels and title text in each Zotero item's `Extra` field.

Wait for Update to finish, make a backup of `relations.sqlite`, then open it in a SQLite editor. Leave Zotero's own `zotero.sqlite` untouched. Commit the edits before running Update again. To apply local edits without replacing them from INSPIRE, enable **Offline Mode**, select the affected items in a view containing the relevant basic papers, and click **Update**.

## Schema version 1

| Table | Key | Other columns |
| --- | --- | --- |
| `relation_lists` | `root_recid`, `kind` | `refreshed_at` |
| `relations` | `root_recid`, `kind`, `related_recid` | `position` |
| `identifiers` | `kind`, `identifier` | `recid`, `refreshed_at` |

- Record numbers are positive INSPIRE literature IDs. Two libraries can share the same paper's relationship data while using different labels.
- Each basic paper has separate lists for `references` (papers it cites) and `citations` (papers that cite it). Positions start at 1. For basic label `A1`, position 3 produces `A1-3` or `A1-C3`, respectively.
- A row in `relation_lists` with **no** corresponding `relations` rows represents an empty list. Keep this row when deleting the last relationship so Update can remove the last derived label.
- Identifier kinds are `arxiv` and `doi`. Use lowercase identifiers without URL prefixes or arXiv version suffixes. A null `recid` records a completed lookup with no match.
- `refreshed_at` is UTC Unix time in **milliseconds**. Set it to the current time for a complete edited list. Set it to 0 to request an online refresh on the next Update. A zero timestamp marks incomplete data, so absence alone will not remove a label.

The first Update imports version 1.2 JSON files and fills any missing lists from older FileRenamer preferences. Older preference data gets timestamp 0. The original files are left in place. Later updates use only SQLite. Leave `PRAGMA user_version` unchanged.

## Example correction

This example sets record 4328 as the first reference of record 1124337. Substitute the actual record numbers and position. The change applies to the entire list's refresh time, so check the other rows first.

```sql
PRAGMA foreign_keys = ON;
BEGIN IMMEDIATE;
INSERT INTO relation_lists (root_recid, kind, refreshed_at)
VALUES (1124337, 'references', CAST(strftime('%s', 'now') AS INTEGER) * 1000)
ON CONFLICT (root_recid, kind) DO UPDATE SET refreshed_at = excluded.refreshed_at;

INSERT INTO relations (root_recid, kind, related_recid, position)
VALUES (1124337, 'references', 4328, 1)
ON CONFLICT (root_recid, kind, related_recid) DO UPDATE SET position = excluded.position;
COMMIT;
```

To remove this relationship, delete just the matching row.

```sql
DELETE FROM relations
WHERE root_recid = 1124337 AND kind = 'references' AND related_recid = 4328;
```

Online updates replace each eligible list only after its full download succeeds. A manual change can therefore be replaced after the minimum interval expires. Setting the interval to 0 makes every online Update eligible.
