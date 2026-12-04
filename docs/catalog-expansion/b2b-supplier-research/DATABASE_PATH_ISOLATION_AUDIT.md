# Database path isolation audit

Research date: 3 December 2026 (Europe/Berlin).

Batch 20 compared `path.resolve` with the exact `server/data/buzzard.db` string. These aliases reached past that comparison and are now refused before SQL:

| Input | Result code |
| --- | --- |
| Absolute catalog path | `live_database_refused` |
| `server/data/buzzard.db` | `live_database_refused` |
| `./server/data/buzzard.db` | `live_database_refused` |
| `server/data/../data/buzzard.db` | `live_database_refused` |
| `file:` URI with `mode=ro` | `live_database_refused` |
| Symlink under the OS temp directory whose target is the catalog file | `live_database_refused` |
| `server/data/other.db` | `catalog_directory_refused` |
| `BUZZARD_DB_PATH=/var/data/buzzard.db` when that string is the database name | `configured_database_refused` |
| `:memory:` | accepted |
| File created under `os.tmpdir()` | accepted |

The check uses `fs.realpathSync` when the path exists, and `readlinkSync` when the path is a symlink whose target is missing. The tests passed the name into the classifier. They did not construct `better-sqlite3` on the catalog file.

`server/lib/db.js` is unchanged. It still opens `BUZZARD_DB_PATH` or `server/data/buzzard.db` for the application. The sandbox does not call it.

A path that is neither memory nor under the OS temp directory is still refused, even when it is not the catalog file. The thrown message for those cases remains `disposable_path_required`, and `error.code` carries the specific reason.
