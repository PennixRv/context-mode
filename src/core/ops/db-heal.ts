// D19: repair only inside SQLite's write transaction; never replace a live database or its WAL.
import { pathToFileURL } from "node:url";
import {
  D8_HEALED_LOSSLESS_DETAIL,
  D8_INTEGRITY_FIX,
  DB_TIMEOUT_MS,
  INTEGRITY_OK,
  PRAGMA_INTEGRITY_CHECK,
  SQLITE_MODULE,
} from "../contracts/constants.ts";
import { CtxError } from "../contracts/errors.ts";
import type { DoctorRow, ProjectContext } from "../contracts/types.ts";
import { withWrite } from "../store/db.ts";
import { listLiveOwners } from "../store/owners.ts";

export interface HealD8Input {
  project: ProjectContext;
  configDir: string;
  serverId: string;
  row: DoctorRow;
}

/** REINDEX and verification share the write lock; a failed repair, check or COMMIT rolls back. */
async function healLossless(project: ProjectContext): Promise<void> {
  const { DatabaseSync } = (await import(SQLITE_MODULE)) as typeof import("node:sqlite");
  // mode=rw refuses a missing file, including a file removed since the diagnostic read.
  const raw = new DatabaseSync(pathToFileURL(project.dbPath).href + "?mode=rw", { timeout: DB_TIMEOUT_MS });
  try {
    withWrite({ raw, projectKey: project.projectKey, path: project.dbPath }, () => {
      raw.exec("REINDEX");
      const rows = raw.prepare(PRAGMA_INTEGRITY_CHECK).all();
      if (rows.length !== 1 || rows[0].integrity_check !== INTEGRITY_OK) throw new CtxError("DB_CORRUPT");
    });
  } finally {
    raw.close();
  }
}

/** Unknown ownership and other owners require offline recovery, not a new empty database. */
export async function healD8(input: HealD8Input): Promise<DoctorRow> {
  const { project, configDir, serverId, row } = input;
  const live = listLiveOwners(configDir, project.projectKey);
  if (serverId === "" || live.length !== 1 || live[0] !== serverId) {
    return { ...row, status: "FAIL", detail: row.detail + "; database and WAL files retained: ownership unknown or another live owner", fixCommand: D8_INTEGRITY_FIX };
  }
  try {
    await healLossless(project);
    const { fixCommand: _omit, ...rest } = row;
    return { ...rest, status: "PASS", detail: D8_HEALED_LOSSLESS_DETAIL };
  } catch (err) {
    const cause = err instanceof Error ? err.message : String(err);
    return { ...row, status: "FAIL", detail: row.detail + "; transaction repair failed; database retained: " + cause, fixCommand: D8_INTEGRITY_FIX };
  }
}
