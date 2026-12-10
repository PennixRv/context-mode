// src/core/ops/doctor-issue.ts — the ctx_doctor agent issue path (D-DOCTOR-ISSUE-1, ADR-0010, ADR-0014).
// Owner 2026-11-03: "User in AI Agent'i, issue yu oyle bir doldurmali ki o issueye oyle veriler vermeliyiz ki sen
// aninda onu fixleyebilmelisin". The report file is the issue body of .github/ISSUE_TEMPLATE/agent-report.yml:
// one "### <label>" section per form field (ISSUE_FORM_HEADINGS), filled with what a maintainer asked for in the
// tester replies (versions, install route, config entries, hook errors, journal rows, env paths, a repro script).
// Default reports omit raw configuration, logs, history and environment values. Home paths show as ~.
import { chmodSync, closeSync, lstatSync, mkdirSync, openSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  type UnsupportedHost, BUNDLE_SHA, DOCTOR_ENV_PREFIX, DOCTOR_GH_LINE, DOCTOR_GH_NEXT,
  DOCTOR_GIT_VERSION_TIMEOUT_MS, DOCTOR_REPORT_FILE_PREFIX, DOCTOR_REPORT_LINE,
  DOCTOR_REPORTS_DIR, DOCTOR_URL_LINE, DOCTOR_RULES_LINE,
  ISSUE_FORM_HEADINGS, ISSUE_FORM_URL, ISSUE_GUIDE_URL, ISSUE_REPO_SLUG, ISSUE_URL_MAX,
} from "../contracts/constants.ts";
import type { AdapterRow, DoctorRow, ToolContext } from "../contracts/types.ts";
import { findRuntime } from "../sandbox/runtimes.ts";
import { runProcess } from "../sandbox/spawn.ts";
import { homeDirOf, resolveConfigDir } from "../project/config-dir.ts";

/** Home paths as ~ (both the HOME text and its realpath, since macOS tmp dirs differ). */
export function tildeOf(env: NodeJS.ProcessEnv): (text: string) => string {
  const home = homeDirOf(env);
  if (home === null || home === "") return (t) => t;
  const homes = [home];
  try {
    const real = realpathSync.native(home);
    if (real !== home) homes.push(real);
  } catch { /* HOME is absent on disk; the text form is enough */ }
  homes.sort((a, b) => b.length - a.length);
  // D-DOCTOR-WIN-1: a Windows path under home prints with "/" after the "~", so the report, the gh line and the form agree on every OS.
  const slash = (rest: string): string => rest.replace(/^[^\s"'`|)>,;]*/, (run) => run.replace(/\\/g, "/"));
  return (t) => homes.reduce((acc, h) => acc.split(h).map((piece, n) => (n === 0 ? piece : slash(piece))).join("~"), t);
}

/** One line above the table: context-mode version and sha, agent and version, OS-arch, Node, shell. */
/** The runtime the server runs on and, under Bun, the PATH node that ctx_execute javascript runs (null: none on PATH). */
export interface RuntimeInfo { node: string; bun?: string; pathNode?: string | null; }

// #1350: under a Bun-compiled host (OpenCode 2, Pi) process.version is Bun's node-compat version. Those hosts run every hook
// in the host process (handleHook), so the PATH node is the one ctx_execute javascript runs (execute.ts findRuntime).
// Async (runProcess): doctorReply starts it beside the checks, so a slow node start (#1350: ~600-750 ms) does not add to
// the reply. Under Bun, D5 times nothing (in-process hosts), so this run does not touch a D5 timing.
export async function runtimeInfo(env: NodeJS.ProcessEnv, signal: AbortSignal,
  host: { bun: string | undefined; node: string } = { bun: process.versions.bun, node: process.version }): Promise<RuntimeInfo> {
  if (host.bun === undefined) return { node: host.node };
  const node = findRuntime("javascript", env);
  if (node === null) return { node: host.node, bun: host.bun, pathNode: null };
  const childEnv: Record<string, string> = {};
  for (const [k, v] of Object.entries(env)) if (v !== undefined) childEnv[k] = v;
  const r = await runProcess([node, "--version"], { cwd: dirname(node), env: childEnv, signal, timeoutMs: DOCTOR_GIT_VERSION_TIMEOUT_MS });
  const out = r.stdout.toString("utf8").trim();
  return { node: host.node, bun: host.bun, pathNode: r.exitCode === 0 && r.killed === null && r.held !== true && out !== "" ? out : null };
}

export function environmentLine(ctx: ToolContext, adapter: AdapterRow, env: NodeJS.ProcessEnv, version: string | undefined,
  rt: RuntimeInfo): string {
  const sha = BUNDLE_SHA === undefined ? "dev build" : BUNDLE_SHA.slice(0, 7);
  const client = ctx.clientInfo;
  const agent = client === undefined ? adapter.id
    : client.name === adapter.id ? `${adapter.id} ${client.version}` : `${adapter.id} ${client.version} (client ${client.name})`;
  const shell = env.SHELL ?? env.ComSpec ?? "sh";
  // D-DOCTOR-FIX-1: two lines, so each fits 80 columns: what runs, then where it runs.
  const what = `${DOCTOR_ENV_PREFIX}context-mode ${version ?? "source checkout"} (${sha}), agent ${agent}\n`;
  const os = `${DOCTOR_ENV_PREFIX}${process.platform}-${process.arch}`;
  if (rt.bun === undefined) return what + `${os}, Node ${rt.node}, shell ${shell}`;
  const pathNode = rt.pathNode === null || rt.pathNode === undefined ? "ctx_execute node: none on PATH" : `ctx_execute node ${rt.pathNode} (PATH)`;
  return what + `${os}, host runtime Bun ${rt.bun} (node-compat ${rt.node})\n${DOCTOR_ENV_PREFIX}${pathNode}, shell ${shell}`;
}

export interface IssueInput {
  unsupported?: UnsupportedHost; // D-UNSUPPORTED-HOSTS-1
  ctx: ToolContext;
  adapter: AdapterRow;
  env: NodeJS.ProcessEnv;
  bundleDir: string;
  rows: DoctorRow[];
  envLine: string; // environmentLine(...)
  table: string;   // buildReport(...) whole: rows, command line, env lines
}

function failing(rows: DoctorRow[]): DoctorRow[] {
  return rows.filter((r) => r.status === "FAIL");
}

export function issueTitle(agent: string, rows: DoctorRow[], other?: UnsupportedHost): string {
  return `ctx_doctor ${agent}${other === undefined ? "" : ` (${other.name} is not a supported host today)`}: ${failing(rows).map((r) => `${r.id} ${r.label}`).join(", ")} FAIL`;
}

export function summaryOf(agent: string, rows: DoctorRow[], other?: UnsupportedHost): string {
  const f = failing(rows)[0];
  const tag = other === undefined ? "" : `${other.name} is not a supported host today. `;
  return tag + (f === undefined ? `ctx_doctor ${agent}` : `${f.id} ${f.label} FAIL on ${agent}: ${f.detail}`);
}

/** The issue body; section order = ISSUE_FORM_HEADINGS (a test pins it). */
export async function buildIssueBody(i: IssueInput): Promise<string> {
  const tilde = tildeOf(i.env);
  const agent = i.adapter.id;
  const failRows = i.rows.filter((r) => r.status !== "PASS");
  const sections: Record<string, string[]> = {
    "Summary": [summaryOf(agent, i.rows, i.unsupported)],
    "ctx-report": [i.table],
    "What happened": [
      "Rows that need a look:",
      ...failRows.map((r) => `- ${r.id} ${r.label} ${r.status}: ${r.detail}${r.fixCommand ? ` (Fix: ${r.fixCommand})` : ""}`),
      "Error code and text: <the agent fills this in: the exact error the user saw>",
    ],
    "Hook errors": ["Raw hook logs are not collected. Review relevant failures locally before sharing."],
    "Journal rows": ["Session history is not collected."],
    "Agent config": ["Configuration contents and environment values are not collected."],
    "Expected": ["Expected: <the agent fills this in: what should happen, with the byte count>"],
    "Steps": [
      "Reproduced: <yes (2 of 2) or 1 of 2>",
      "Prompt or command: <the agent fills this in: the exact prompt or command>",
      "Actual: <the agent fills this in: what context-mode did, with the byte count>",
      "Installation or repair: use pennix-component-lifecycle to review the native owner plan.",
    ],
    "Environment": [
      i.envLine,
      "Install route: Pennix Lifecycle (pennix-component-lifecycle)",
      "Filed by: <your agent name, version, model id>",
    ],
  };
  const out: string[] = [];
  for (const h of ISSUE_FORM_HEADINGS) out.push(`### ${h}`, "", ...(sections[h] ?? []), "");
  return tilde(out.join("\n"));
}

/** Writes the report file and returns the lines printed under the table: path, gh command, form URL, filing rules. */
export async function writeIssueReport(i: IssueInput): Promise<string[]> {
  const tilde = tildeOf(i.env);
  const body = await buildIssueBody(i);
  const dir = join(resolveConfigDir(i.env), DOCTOR_REPORTS_DIR);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (!lstatSync(dir).isDirectory()) throw new Error("report directory is not a plain directory");
  chmodSync(dir, 0o700);
  const file = join(dir, `${DOCTOR_REPORT_FILE_PREFIX}${new Date().toISOString().replace(/[:.]/g, "-")}.md`);
  const fd = openSync(file, "wx", 0o600);
  try {
    writeFileSync(fd, body);
  } finally {
    closeSync(fd);
  }
  const shown = tilde(file);
  const title = issueTitle(i.adapter.id, i.rows, i.unsupported);
  // gh refuses --template together with --body-file; the body file already holds the form's sections.
  // D-DOCTOR-FIX-1: the command wraps with a trailing backslash, so each line fits 80 columns and a shell runs it as one.
  const gh = [`gh issue create --repo ${ISSUE_REPO_SLUG} --label bug \\`, `${DOCTOR_GH_NEXT}title ${JSON.stringify(title)} \\`, `${DOCTOR_GH_NEXT}body-file ${shown}`];
  return [DOCTOR_REPORT_LINE + shown, DOCTOR_GH_LINE + gh[0], gh[1]!, gh[2]!, DOCTOR_URL_LINE + formUrl(title, summaryOf(i.adapter.id, i.rows, i.unsupported)), DOCTOR_RULES_LINE + ISSUE_GUIDE_URL];
}

/** The prefilled agent-report.yml URL: title and summary only, under ISSUE_URL_MAX. */
export function formUrl(title: string, summary: string): string {
  const base = `${ISSUE_FORM_URL}&title=${encodeURIComponent(title)}`;
  const full = `${base}&summary=${encodeURIComponent(summary)}`;
  return full.length < ISSUE_URL_MAX ? full : base;
}
