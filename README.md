# Zotero FileRenamer

Zotero FileRenamer adds structured labels to Zotero item titles using references and citations from the INSPIRE-HEP API. It works independently of the zotero-inspire plugin.

Typical results look like:

- `[N1] A basic paper`
- `[N1-4] A paper referenced by N1`
- `[N1-C2] A paper that cites N1`
- `[N1][N2-C3] A paper related to more than one basic paper`

FileRenamer writes the visible prefix to the Zotero title and saves the full set of labels in `Extra`. Zotero's native tags stay unchanged.

## What It Does

- marks selected items as first-order or basic papers
- derives second-layer labels from INSPIRE references and citations
- keeps managed labels stable in `Extra`
- preserves the editable title body separately from the label prefix
- updates the editable SQLite citation database and selected labels on demand
- supports offline updates using local data
- can color basic and derived items differently in the Zotero item list

## Requirements

- Zotero 7, 8, 9 or 10 (Zotero 10 is supported from v1.1.0)
- An identifier that links each basic paper and each target paper to an INSPIRE record

FileRenamer recognizes these sources of an INSPIRE record number (`recid`).

1. A numeric `archiveLocation` when the archive is INSPIRE or INSPIRE-HEP.
2. An INSPIRE literature or record link in `URL` or `Extra`, or an `INSPIRE ID: 123456` line in `Extra`.
3. A numeric `archiveLocation` when the archive is blank.

If the record number is missing, FileRenamer can look it up by DOI or arXiv ID. It accepts identifiers in Zotero fields, `DOI:` or `arXiv:` lines in `Extra`, and DOI or arXiv links in `URL`. The first lookup requires a network connection and a unique match in INSPIRE.

## Installation

### Install From Release

1. Download the latest `.xpi` from GitHub Releases.
2. In Zotero, open `Tools -> Plugins`.
3. Click the gear icon and choose `Install Plugin From File...`.
4. Select the `.xpi`.
5. Restart Zotero if needed.

### Build Locally

```bash
npm install
npm run build
```

The packaged add-on is written to `build/`.

## Basic Workflow

1. Put related papers in the same collection, or work from a library-level view.
2. Check that the papers have INSPIRE identifiers, DOIs or arXiv IDs.
3. Select one or more root papers, right-click and choose `FileRenamer -> Mark`.
4. Select the papers you want to label and choose `FileRenamer -> Update`. To update the whole view, use **Select All** first.
5. Adjust settings in the Zotero `FileRenamer` preference pane if needed.

## Menu Actions

The plugin adds a `FileRenamer` submenu to the Zotero item right-click menu.

### Update

Only **Update** can contact INSPIRE or refresh the citation database. Starting Zotero, editing an item, using `Mark` or `Clear`, and browsing a library do not trigger lookups. There is no background timer.

1. FileRenamer finds **all basic papers in the current view**, including unselected ones. Online, it fetches missing or outdated INSPIRE data according to the [minimum interval](#update-interval). Offline, it uses local data only.
2. Every click recalculates derived labels for **selected regular items only**, even when no network request is due. FileRenamer keeps each item's own basic label, adopts a single valid hand-written basic label and adds derived labels for matching relationships. It leaves unmatched unlabeled papers and invalid hand-written prefixes alone.
3. Update removes obsolete derived labels. If a request fails, existing labels for the relationships it could not verify are preserved. Other relationships can still be updated.

**Check the current view before updating.** If a filter hides `[N1]`, Update removes labels such as `[N1-4]` from selected papers, even if the relationship is still in the database. If no basic papers remain in view, Update clears all derived labels on the selection.

### Mark

Assigns a new first-order or basic label to the selected items.

Examples:

- with prefix `N`: `N1`, `N2`, `N3`
- with empty prefix: `1`, `2`, `3`

Use `Mark` to create new root papers. `Update` never assigns a new basic label.

### Clear

Removes both basic and derived labels from the selected items' titles and `Extra`. It keeps the title body and `FileRenamerBase:`. To remove labels derived from a cleared basic paper on other items, select those items and run `Update`.

## Label Model

### Basic Labels

Basic labels identify first-order papers.

Examples:

- `[N1]`
- `[A3]`
- `[1]`

Legal format:

```text
^(?:[A-Za-z]+)?\d+$
```

That means:

- only ASCII letters are allowed in the prefix
- the label must end with digits
- the prefix may be empty
- non-ASCII prefixes are not treated as legal basic labels

### Derived Labels

Derived labels describe relationships to the current basic set.

Examples:

- `[N1-4]` means the item is the 4th reference in `N1`
- `[N1-C2]` means the item is the 2nd citing paper of `N1`

Legal format:

```text
^(?:[A-Za-z]+)?\d+-(?:\d+|C\d+)$
```

Rules:

- references sort before citations at the same layer
- citations use `C`
- third-layer labels such as `[N1-2-3]` are discarded
- derived labels are not accepted as hand-written unmanaged labels

### Truncation Label

If an item has more labels than the display limit, the title shows a summary such as `[+3]`.

Example:

```text
[N1][N2-C1][+3] Some paper
```

`[+N]` is only a display summary. It is rebuilt from the managed metadata whenever the title is refreshed.

## Managed Data on an Item

The plugin separates the visible title from the editable title body.

Visible title:

```text
[labels] base title
```

Managed metadata in `Extra`:

```text
FileRenamerBasic: N1
FileRenamerDerived: N2-C3
FileRenamerBase: Base title without labels
```

Meaning:

- `FileRenamerBasic:` stores the item's own basic label
- `FileRenamerDerived:` stores the full list of reference and citation labels
- `FileRenamerBase:` stores the title body without the label prefix

FileRenamer still reads the combined `FileRenamer:` line from older versions. It separates the labels the next time it rewrites the item's managed data.

Once an item is managed:

- editing the title body updates `FileRenamerBase:`
- managed labels stay under plugin control
- later refreshes rebuild the visible title from the stored base title

## How Label Resolution Works

### Scope

Manual updates use the current Zotero item view to find basic papers.

That means:

- collection views use the visible items in that collection
- library roots use the visible items in that library view
- saved searches and filtered views follow what is currently shown

### Basic Set Detection

Inside the current view, the plugin treats an item as part of the basic set only when it:

- is a regular Zotero item
- has exactly one basic label
- can be matched to an INSPIRE recid

Those items become the roots used for derived labeling.

### Derived Label Resolution

FileRenamer compares a target's record number with each basic paper's two lists.

- `Base-N` when its recid appears in the base paper's references
- `Base-CN` when its recid appears in the base paper's citations

An item may receive labels from more than one basic paper.

### Ordering

- References retain their original positions in the INSPIRE list, counting from 1. Entries without a record number still occupy a position. Repeated references use the first occurrence.
- FileRenamer retrieves citing papers across pages, including results beyond 10,000. It numbers them from 1 by `earliest_date`, oldest first. Ties are sorted by numeric record number, and undated papers come last.
- For a given basic paper, reference labels appear before citation labels.

## Local Citation Database

FileRenamer stores INSPIRE relationships and identifier mappings in a standalone SQLite file at `zoterofilerenamer/relations.sqlite` inside the Zotero data directory. The labels and title body remain on the Zotero items. See the [database guide](docs/database.md) for the schema and editing instructions.

After editing the database, select the affected items and click `Update` to recalculate their labels. To apply local edits without an online refresh replacing them, enable `Offline Mode` first.

The first manual `Update` after upgrading migrates the previous per-record JSON files and identifier mappings to SQLite. FileRenamer can still read the older `localRelationCache` and `inspireCache` preferences as a fallback.

## Settings

The plugin registers a `FileRenamer` pane in Zotero settings.

### Update interval

Under `Update`, the `Minimum update interval (hours)` setting defaults to **24**. Set it to **0** to request fresh data each time you click `Update` while online. The interval never delays label recalculation.

FileRenamer checks the age of each identifier lookup and each paper's reference and citation lists independently. For example, if a paper's references were refreshed today but its citations are missing, `Update` can fetch just its citations.

### Network

- `Offline Mode`: use cached INSPIRE data only

When offline mode is enabled, the plugin does not make network requests. Cached INSPIRE data is still used when available.

### Labeling

- `Max labels shown per item`
- `Basic label prefix`
- `Highlight basic titles`
- `First-order title color`
- `Highlight derived titles`
- `Derived title color`

Notes:

- leaving the basic prefix empty creates numeric labels such as `1`, `2`, `3`
- changing the basic prefix affects newly created basic labels
- existing labels are not mass-rewritten automatically

## Notifications

The plugin reports status through Zotero corner notifications.

Typical warnings include:

- no basic references found in the current view
- missing INSPIRE recids
- invalid hand-written prefixes left unchanged
- items with multiple basic labels skipped
- selected items with no matching reference or citation

## Limitations

- derived labels require both papers to match INSPIRE records
- `Update` uses all basic papers in the current view, even when only a few items are selected
- only `Mark` creates a new basic label on demand
- only basic labels may be created by hand on an unlabeled item

## Changelog

### 1.3.0

- Moved citation data and identifier mappings into an editable standalone SQLite database.
- Replaced automatic refreshes with a minimum interval between manual INSPIRE requests.
- Separated basic and derived labels in `Extra`. Update now clears obsolete derived labels while retaining each item's own basic label.

### 1.2.0

- The item menu now contains `Update`, `Mark` and `Clear`. A single update refreshes the database and selected labels.
- Direct INSPIRE-HEP lookups support DOI and arXiv IDs, paginated citations and consistent chronological numbering.
- The local JSON database supports offline use and independent recovery of reference and citation lists. Background refreshes use each library's own basic papers.

### 1.1.0

- Zotero 10 support: the manifest now allows Zotero up to `10.0.*`, and Zotero 7-9 remain supported.
- Title highlighting works again with the Zotero 10 items list, which no longer has the render hook used in 1.0.0.
- When the current view has no items, the label scope falls back to every selected collection or library, so selecting several rows in the Zotero 10 collections pane no longer raises an error.

## Development

Useful commands:

```bash
npm test
npm run build
npm start
```

`npm test` runs the automated test suite with Vitest. Use Node.js 24 for the SQLite integration tests.

Source layout:

- `src/modules/labeler.ts`: label parsing, storage, and update logic
- `src/modules/menu.ts`: right-click menu actions
- `src/modules/inspireApi.ts`: INSPIRE data and cache handling
- `src/modules/relationDatabase.ts`: SQLite schema, migration and storage
- `src/modules/inspireClient.ts`: INSPIRE requests, pagination and numbering
- `src/modules/inspireIdentifiers.ts`: INSPIRE record numbers, DOIs and arXiv IDs
- `src/modules/settings.ts`: preference access
- `src/modules/titleStyler.ts`: title coloring
- `addon/content/preferences.xhtml`: preference pane UI
