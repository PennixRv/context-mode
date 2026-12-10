# Preserve the database before recovery

If doctor reports corruption, another live owner, or a missing `context.db` with
WAL/SHM files left behind, keep those files together. Do not delete the WAL, move
the main file out from under a running server, or start a new empty index in its
place.

## Automatic repair now stays inside SQLite

MCP `ctx_doctor` may rebuild ordinary SQLite indexes with `REINDEX` when its
server is the sole registered live owner. It opens only an existing database,
starts `BEGIN IMMEDIATE`, rebuilds the indexes, runs `PRAGMA integrity_check`,
and commits only if verification succeeds. SQLite serializes this transaction
with other writers; an owner-count observation does not grant permission to
replace a database.

A repair, verification, lock-timeout, or commit failure rolls back an open
transaction and leaves D8 at `FAIL`, with offline recovery instructions. Missing
or uncertain ownership and orphan WAL/SHM files are retained in place. There is
no rename-aside, `VACUUM INTO` swap, WAL deletion, or empty-database fallback.
SQLite still manages its normal transaction, recovery, and checkpoint files;
the guarantee is preservation of committed logical data, not identical physical
bytes after a transactional repair.

**Migration change:** earlier versions could replace the database with a rebuilt
copy or move its files aside and create an empty index. That automatic whole-file
replacement has been removed. A second doctor call does not turn unrecoverable
data or an orphan WAL into a passing empty database.

The native `context-mode doctor --agents <agent>` CLI remains strictly read-only.
It inspects configuration and recorded installation files without starting host
list commands, app servers, MCP servers or hook probes, or opening project
databases. A passing disk check does not verify loading or execution: runtime
and hook-trust evidence remain `UNKNOWN`. Active checks belong to the separately
authorized installation or running-host verification route, not this CLI.

Project retention ignores directories that
are not project keys, missing main databases, and unrecognized schema versions;
opening a new project must not turn an unrelated directory into an empty
database eligible for deletion.

## Recover offline into a separate candidate

These are operator steps, not authorization for an agent to change a real
database:

1. Identify the exact project directory shown in the diagnostic. Stop **all**
   related MCP servers, in-process hosts, hooks, and other SQLite writers. A PID
   file count alone does not establish that they have stopped.
2. Make an untouched backup of `context.db`, `context.db-wal`, and
   `context.db-shm`, including which siblings were absent. Copy the whole family
   only after the writers are stopped. Keep this backup separate from every
   recovery attempt.
3. Work on another copy at a new path. If the main file is missing, an arbitrary
   new SQLite database is not a substitute: locate the matching original main
   file or a suitable backup first. If that is unavailable, preserve the WAL
   and seek specialist recovery rather than claiming an empty index is repaired.
4. Open only the candidate. Verify `PRAGMA integrity_check` returns exactly
   `ok`. An unreadable candidate or failed verification is a failed recovery:
   keep the originals and the untouched backup, and do not switch paths.
5. Compare complete logical data against the retained readable database or a
   trusted pre-failure inventory. Compare all rows and values, not just file
   existence or counts: events and their sequence numbers; source IDs, labels,
   sessions and worktrees; every chunk and line unit; metadata and
   `sqlite_sequence`. Check FTS searches against the retained content as well.
   Include commits that were only in the WAL. A candidate that omits a recent
   commit is incomplete even when its integrity check passes. If no trustworthy
   comparison is possible, record that recovery is unverified.
6. Have the exact candidate, logical comparison, stopped-writer state, switch
   plan, and recovery plan reviewed separately before replacing anything. Keep
   the complete previous family available. Never combine a candidate main file
   with old WAL/SHM files from a different database generation.
7. Only after an authorized switch, reopen the intended project and verify the
   same data and expected searches. If verification fails, stop writers again
   and restore the previous **whole family** from the preserved backup; do not
   restore a main file alone over newer committed WAL data.

The isolated tests in `tests/0010-doctor-upgrade.test.mjs` exercise transactional
repair and failures, committed WAL data with a concurrent commit, an orphan-WAL
candidate recovery, and rejection of corrupt or logically incomplete candidates.
They do not operate on user databases.
