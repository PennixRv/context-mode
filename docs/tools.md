# Tools reference

Context Mode v2 has nine MCP tools, in this fixed order (`TOOL_ORDER`, `src/core/contracts/constants.ts`).
Each tool rejects an unknown input field with `UNKNOWN_FIELD`.

| Tool | Inputs | What it does | Source |
|---|---|---|---|
| `ctx_execute` | `language`, `code`, `file?`, `intent?`, `timeoutMs?`, `background?`, `summary?` | Runs code or a shell command; retains stdout and labelled stderr even on exit 0. The reply is bounded by `OUTPUT_CAP` (16,384 B); capture is separately bounded at 16 MiB shared across both streams. Timeout, cancellation and capture overflow preserve available diagnostics and report incomplete execution. Default and max timeout: `EXEC_TIMEOUT_MS` (600,000 ms) | `src/core/tools/execute.ts` |
| `ctx_batch` | `commands[]`, `queries[]` | Runs the commands, indexes and searches only this call's combined output; misses never fall back to historical output. Use `ctx_search` explicitly for history | `src/core/tools/batch.ts` |
| `ctx_index` | `path?`, `content?`, `url?`, `source?` | Indexes a file, a folder, a text or a URL into the project database. A path source is labelled relative to the project with forward slashes on every OS (`nested/notes.md`); `ctx_search` and `ctx_purge` take `source` in either slash form | `src/core/tools/index.ts` |
| `ctx_search` | `queries[]`, `scope?` (`session`, `worktree`, `project`; default `worktree`), `source?`, `offset?`, `sort?` (`relevance`, `timeline`), `after?` | Searches the index; returns the matching parts only, `SEARCH_REPLY_HITS` (5) per reply; relevance `offset` is a dynamic page position, while timeline `after` is an epoch-ms cursor. Neither promises a stable snapshot across writes | `src/core/tools/search.ts` |
| `ctx_resume` | `session?`, `seq?` | Returns the state block (at most `RESUME_CAP`, 2,048 B), or one full row by `seq` | `src/core/tools/resume.ts` |
| `ctx_stats` | none | Shows how much output stayed out of context, per session, project and all time | `src/core/tools/stats.ts` |
| `ctx_doctor` | none | Checks the install (D1–D11, D11 is the shell); each FAIL row names its fix. This MCP tool can repair indexes inside a verified SQLite transaction, write a report, and index a report over `REPORT_CAP` (4,096 B) as `ctx_doctor:report`, with a `ctx_search` pointer; it is not read-only. The native `context-mode doctor --agents <agent>` CLI is the strictly read-only diagnostic route. Repairs and updates require their owner and applicable authorization. | `src/core/tools/doctor.ts` |
| `ctx_upgrade` | `mode?` (`upgrade`, `uninstall`), `confirmDelete?` | Returns the Pennix Lifecycle owner route without changing files; installation, updates and removal use that owner | `src/core/tools/upgrade.ts` |
| `ctx_purge` | `session?`, `source?`, `project?` | Session deletes only events (keeps indexed content); source deletes one resolved source ID; project deletes all events and indexed sources | `src/core/tools/purge.ts` |

An explicit indexed source is resolved once to its ID for matching, fallback, JSON rows, timeline and deletion. A unique label (including either path slash form) remains accepted; ambiguous labels require a short source handle. Source-scoped queries still obey their requested session/worktree/project scope. Session purge is event-log cleanup, not a request to forget indexed content.

Relevance pages are evaluated against the current index on each call. If content is written between
pages, a later `offset` can repeat or skip a hit; use an exact source read or timeline search when
you need a complete, auditable sequence.

全文阅读须覆盖原文的连续范围及末尾，并核对期间来源是否变化。搜索无更多命中或时间线
耗尽只说明当前查询结果结束，不证明原文件全文已读。`ctx_resume({})`的2048字节限制
仅适用于状态摘要；`ctx_resume({seq:N})`返回同session的完整原行，不受该摘要预算裁切。
已注入且足够的状态直接复用，只为缺失原文或具体冲突补取，不在每次恢复重读全部历史。

MCP doctor never renames or replaces a database or its WAL/SHM. If transactional repair cannot pass integrity verification and commit, or ownership is unknown, it reports failure with [offline recovery instructions](architecture/database-recovery.md).

Native CLI doctor inspects configuration and recorded installation files only. It does not start host list commands, app servers, MCP servers or hook probes, and does not open project databases. Its `PASS` means the reported disk checks passed; host loading, hook trust and execution remain `UNKNOWN`. Use the authorized installation or running-host verification route for active checks.

MCP doctor reports contain the check table and runtime facts. Raw host configuration,
environment values, hook logs and session history are not collected into the issue file.
On POSIX, the reports directory is private (`0700`) and each new file is exclusive and
owner-only (`0600`). Review the local report and obtain approval before sharing it.
Installation repairs use Pennix Lifecycle; database self-healing remains the separate
MCP operation described above.

An MCP handshake proves protocol reachability. The wire version `dev` does not identify
a release; use the bundle's package version and source stamp for that. Registration,
hook trust, actual execution and model-visible effects require their own evidence.
On stdin EOF the server cleans up its owners and closes the database before its
SIGTERM shutdown path. An unexpected signal or crash does not establish that cleanup
ran, even when both processes have stopped.

## ctx_execute

Code Mode: the agent writes a short script instead of reading the data.
The script runs in the sandbox on your machine, and only what it prints goes into the context.

A real bench run ([a-git-log-stat-vite](../bench/a-sandbox/README.md#a-git-log-stat-vite)): 300 commits of `git log --stat` are 164,385 B. The bench script ([source](../bench/a-sandbox/usecases.mjs)) prints 268 B ([results row](../bench/results/2026-11-01-darwin-arm64.json)).

A real call from the Try-it run (Claude Code 2.1.312, Context Mode 2.0.0-next.26, [04-api-json.json](../bench/evidence/try-it-2026-11-02/04-api-json.json)), as the terminal shows it. The data is 1,039,898 B; the agent gets 254 B:

```text
⏺ context-mode - ctx_execute (MCP)(language: "javascript", c…jsonplaceholder.typicode.com/photos\");
  if (!res.ok) throw new Error(\"HTTP \" + res.status);
  const photos = await res.json();
  let longest = null;
  for (const p of photos) {
    if (!longest || p.title.length > longest.title.length) longest = p;
  }
  const withEst = photos.filter(p => p.title.includes(\"est\")).length;
  const ties = photos.filter(p => p.title.length === longest.title.length).map(p => p.id);
  console.log(JSON.stringify({ total: photos.length, longest…nd count of titles containing \"est\"")
  ⎿  exit 0 · 239 B
     {
       "total": 5000,
       "longest": {
         "id": 653,
         "title": "temporibus commodi et fugit doloremque re…rit exercitationem necessitatibus aut",
         "length": 86
       },
       "longestTieIds": [
         653
       ],
       "titlesContainingEst": 892
     }
```

The hosted Gateway has its own Code Mode tools, apart from this plugin: [Gateway](https://contextmode.ai/docs/engine/gateway?utm_source=github&utm_medium=docs&utm_content=tools-tic).

## ctx_batch

Code Mode for many commands at once: the agent names the commands and the questions in one call.
The output stays in the local index, and only the parts that answer the questions come back.

A real bench run ([c-install-log](../bench/c-batch/README.md#c-install-log)): an install log and a long git log are 228,881 B. One call returns 12,797 B ([results row](../bench/results/2026-11-01-darwin-arm64.json)).

A live call with the same two files and two of those queries (Context Mode 2.0.0-next.36, 2026-11-03, [2026-11-03-ctx-batch.json](../bench/evidence/code-mode/2026-11-03-ctx-batch.json)), in the form the Claude Code terminal shows it. The commands print 228,881 B; the agent gets 8,667 B:

```text
⏺ context-mode - ctx_batch (MCP)(commands: ["cat npm-install… queries: ["cache miss","feat commit"])
  ⎿  ## cache miss
     js.org/@esbuild%2fwin32-x64 282ms (cache miss)
     npm http fetch GET 200 https://registry.npmjs.org/@esbuild%2flinux-s390x 79ms (cache miss)
     npm http fetch GET 200 https://registry.npmjs.org/@esbuild%2fopenbsd-x64 101ms (cache miss)
     npm http fetch GET 200 https://registry.npmjs.org/@esbuild%2fwin32-arm64 99ms (cache miss)
     npm http fetch GET 200 https://registry.npmjs.org/@esbuild%2fdarwin-arm64 99ms (cache miss)
     … +95 lines (ctrl+o to expand)
```

See [how-it-works.md](how-it-works.md) and [algorithms.md](algorithms.md) for how the tools work.
