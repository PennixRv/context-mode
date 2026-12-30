# Filing a context-mode issue (for coding agents)

## Pennix受管发行先分流

先核当前发行及问题owner。本文的原生上游安装、`next`试装、完整报告及公开Issue流程是上游
贡献背景，不是Pennix受管目标的自动维护指令；受管安装／升级／移除沿Lifecycle。
只读诊断使用`context-mode doctor --agents <实际宿主>`；MCP `ctx_doctor`可能修复索引、
写报告及索引报告，须先有相应授权。它不等于原生CLI的只读路径，也不能用上游版本的行为
断言当前fork做了相同操作。

诊断、联网查询版本／搜索Issue、执行Fix、隔离复现安装和发送报告分别核对既有授权。
不要为了报告先执行所有Fix，也不因展示后获准发送而追认之前的修改。先向用户展示失败项、
具体影响及拟发送正文，去除秘密、私人内容和非必要环境标识；仅在明确接收方及内容已获准后发送。
已有相同授权不重复索取，未获准动作只暂停其依赖，其他诊断可继续。

Your user asked you to report a context-mode problem. Write the issue so a maintainer's agent can replay it in one pass: the facts, the smallest repro from a fresh project, the exact output, and the cause when you found it. Follow the rules below in order. A GitHub Action scores every new issue against them, labels it `repro-ready` or `needs-info`, and keeps one comment with a checklist of what is still missing. Edit the issue body to fill that checklist; the comment updates itself.

One person maintains context-mode for 11 agents on 3 operating systems. A fix starts from the doctor report and a repro that runs in a fresh directory.

Security problems go to https://github.com/mksglu/context-mode/security/advisories/new as a private advisory.

## Rules

Follow every rule. Each one names a fact the maintainer needs to replay the bug.

1. Search for the same problem at the approved recipient first; read or comment only within the corresponding authorization.
2. File one bug per issue.
3. Use the authorized diagnostic route: `ctx_doctor` can repair and write reports; put reviewed, redacted details in the `ctx-report` field.
4. Give the versions: context-mode, the agent, the OS and arch, and Node.
5. Write numbered repro steps that start from a fresh project (`mktemp -d`) and the agent's own install command.
6. Give the exact command and its exact output in a fenced code block.
7. Say what you expected and what happened instead.
8. Name the source file and line when you found the cause.
9. Replace every secret with `<masked>` and the home folder with `~` before you send.

上游某些发行在doctor失败后生成完整Issue文件及发送命令，当前渠道须以实际回执为准；
命令或文件存在不表示可以外发。先阅读失败项和Fix，只执行已批准且属于正确owner的动作，
修复不属于报告必需前置。保留未修及未知结果，准备最小必要、脱敏后的报告，展示接收方、
标题和正文后按明确授权发送。下列模板仅帮助组织材料，不要求上传所有环境字段。

实际回执若提供`~/.context-mode/reports/doctor-<utc>.md`，先在本地审阅该文件；
`.github/ISSUE_TEMPLATE/agent-report.yml`定义报告字段，不表示该文件已经适合公开。

## 0. Before you start

1. Look for the same problem: `gh issue list -R mksglu/context-mode --state all --search "<error code or check id>"`. When an open issue matches, add your facts as a comment on it.
2. Only the 2.0 line gets fixes. The `ctx_doctor` output of a 2.0 install starts with the table header `| Check | Status | Detail | Fix |`. When the tool is absent or the output looks different, the user runs 1.x: point the user to https://github.com/mksglu/context-mode#install and stop.
3. Run every command in the agent and the project where the problem happens. To report a problem in another agent, ask the user to run `/ctx-doctor` there and hand you the table.

## 1. Collect these facts

只在已授权的准确目标读取与该问题有关的事实，不为填模板执行全部命令或扫描其他home。
本地诊断不隐含联网查询许可；不能取得的字段按缺项记录。

| Fact | Command | Template field |
|---|---|---|
| context-mode version | row D1 of the doctor table; also `npm ls -g context-mode --depth=0` | Environment: context-mode version |
| install route | the native command from the README that installed it (for example `codex plugin add context-mode@context-mode`), or `npm i -g context-mode` | Environment: Install route |
| agent and version | `claude --version`, `codex --version`, `gemini --version`, `qwen --version`, `pi --version`, `omp --version`, `opencode --version` (run your own) | Environment: Agent and version |
| OS and arch | `uname -sm` (macOS, Linux); `$env:OS` and `$env:PROCESSOR_ARCHITECTURE` in PowerShell | Environment: OS and arch |
| Node version | `node --version` | Environment: Node version |
| doctor, from the agent | call the `ctx_doctor` tool (it takes an empty argument object); on Claude Code the user can run `/ctx-doctor` | ctx-report |
| doctor, from the terminal | `context-mode doctor --agents <agent>`; add `--debug` to print the redacted report to stderr | ctx-report, after the agent table |
| hook errors | `tail -n 50 ~/.context-mode/hook-errors.log` (PowerShell: `Get-Content $HOME\.context-mode\hook-errors.log -Tail 50`) | What happened |
| journal rows | the sqlite command below | What happened |

先在本地核对实际doctor结果，保留相关Check ID、状态及准确错误分类；发布前审阅Detail、Fix及
路径是否包含不应发送的信息，必要替换处明确标注。terminal与MCP结果可因执行上下文不同，
不能为凑两份报告启动未授权的修复或把版本未知说成已过期。

`hook-errors.log` holds one JSON line per hook failure: `ts` (UTC time), `agent`, `stage`, `label` (the error code), `message`, `stack`. Copy the lines whose `ts` falls in the minutes around the failure, and keep each line whole.

The journal lives in the project database under `~/.context-mode`. Read it with a read-only open, and only the columns below (they hold sizes, kinds and codes; the `body`, `path` and `key` columns stay closed because they hold file text and commands):

```sh
DB="<当前已核验项目的准确context.db路径>"
sqlite3 -readonly "$DB" "SELECT seq, datetime(created_at/1000,'unixepoch') AS utc, kind, tool, ok, exit_code, bytes, returned_bytes FROM events ORDER BY seq DESC LIMIT 20;"
```

仅按具体问题及授权读取准确目标，不按修改时间挑数据库。维护者提问本身不授权读取宿主配置、
日志或转录；确需补证时使用已有授权或先取得对应范围授权，只取必要脱敏字段。

## 2. Reproduce from a clean state

仅在隔离复现、安装及必要模型调用均已授权时执行下面步骤；否则记录已有最小复现和未运行项，
不把安装或真实模型当所有报告的门槛。临时范围按其owner登记和收尾，真实HOME保持不变。

1. Temp home and project:
   ```sh
   export REPRO=$(mktemp -d); export HOME="$REPRO/home"; mkdir -p "$HOME" "$REPRO/proj"; cd "$REPRO/proj"
   ```
   (PowerShell: set `$env:USERPROFILE` to a new folder.) Agent logins live under HOME; steps that need a model call say so under Steps and name the agent. The doctor, setup and hook steps run with the agent logged out.
2. Install with the agent's own native command, then run the terminal doctor:
   - Claude Code: `claude plugin marketplace add mksglu/context-mode` then `claude plugin install context-mode@context-mode`
   - Codex: `codex plugin marketplace add mksglu/context-mode` then `codex plugin add context-mode@context-mode`
   - Gemini CLI: `gemini extensions install https://github.com/mksglu/context-mode`
   - Qwen Code: `qwen extensions install https://github.com/mksglu/context-mode:context-mode`
   - Pi: `pi install npm:context-mode`
   - OMP: `omp plugin install context-mode`
   - OpenCode: `opencode plugin add context-mode`
   - Copilot CLI, Kiro, VS Code, ZCode: `npm i -g context-mode` then `context-mode setup --agents <agent>`
   - Check: `context-mode doctor --agents <agent>`
3. The smallest file or command that shows the defect, with sizes in place of content:
   ```sh
   head -c 300000 /dev/urandom | base64 > big.txt; wc -c big.txt
   ```
4. The exact prompt, one short line you write yourself, and the exact tool call with placeholders for values, for example `Bash {"command":"cat big.txt"}`.
5. Expected and Actual, each with a byte count: `wc -c` of the file, the size of the tool result, the deny or redirect text, the error code. Name the tool that was denied and the alternative it gave, and what happened when the agent used the alternative.
6. Run it twice and write `Reproduced: yes (2 of 2)`, or the real count.

结束后核对临时范围归属及是否仍供续跑使用，再按原生owner处理已明确可弃的自有范围；
失败或续跑保留，不按变量名自动递归删除。

## 3. Check the newest next release

修复可能已存在。以下联网查询、下载和试装分别需要相应范围授权；受管目标不得用这些
上游命令替代Lifecycle。仅本地诊断或授权不足时报告“未核上游版本”，不自动执行：

```sh
npm view context-mode dist-tags --json
npm i --prefix "$REPRO/next" context-mode
"$REPRO/next/node_modules/.bin/context-mode" doctor --agents <agent>
```

Run the smallest repro from section 2 on that version. Write the result in Steps as `Newest next: <version>, result: still fails or fixed`. When it passes there, tell the user to update with the agent's own update command from the README and stop.

## 4. Redact

The issue is public. Replace these before you send:

- keys, tokens, cookies, Authorization headers, `.env` values: `<key>`, `<token>`, `<secret>`; this covers `sk-`, `github_pat_` and `TOKEN=` values
- emails: `<email>`
- your home folder: `~`; user name: `<user>`; host name: `<host>`; the user's project folder: `<project>`
- file contents, stack frames that show file text, session files and screenshots stay out; describe them in one sentence

Check the file before you send it:

```sh
grep -n -F -e 'sk-' -e 'github_pat_' -e 'TOKEN=' -e '/Users/' -e '/home/' -e '@' body.md
```

Each hit gets a replacement or a reason to keep it. Typed output does not prove it is safe to share;
review environment paths, identifiers and free-text errors before sending. Mark redactions without
altering the meaning of check IDs or failure categories.

## 5. Fill in this template

Save the approved draft to its authorized location rather than concatenating it into shell commands.
The headings below describe the upstream form; `ctx-report` contains the reviewed, redacted diagnostic
details, not an automatic full upload. Omit unavailable or unnecessary private fields with an explanation.

````
### Summary

<one line: check id or error code, and what fails>

### ctx-report

```text
<the full ctx_doctor output from the agent, unchanged: Environment lines, every row, every Detail and Fix cell>
<the full output of `context-mode doctor --agents <agent>`>
```

### What happened

<what context-mode did, with the exact error text and the byte count>
Cause (when you found it): <file and line, for example src/adapters/claude-code.ts line 120, and one sentence>

### Hook errors

<lines of hook-errors.log around the failure, UTC>

### Journal rows

<rows from the sqlite command in section 1>

### Agent config

<the agent's context-mode entries, secrets as <masked>>

### Expected

<what should happen, with the byte count>

### Steps

Reproduced: yes (2 of 2)
1. <fresh project: mktemp -d, then the agent's own install command>
2. <the prompt or the exact command>
3. <the tool call>
4. Actual: <what context-mode did, with the byte count>; the denied tool was <tool> and the alternative it gave was <tool>
5. Newest next: <version>, result: still fails or fixed

```text
<the exact command and its exact output, unchanged>
```

### Environment

context-mode version: <x.y.z>
Install route: <native command>
Agent and version: <name x.y.z>
OS and arch: <os arch>
Node version: <vXX.Y.Z>
Filed by: <your agent name, version, model id>
````

## 6. A filled example

This body scores `repro-ready`: it has the doctor report, the versions, numbered steps from a fresh project, the exact output, expected and actual, and the source line.

````
### Summary

D5 hook round trip: PostToolUse returns a string for Read, Claude Code wants an object

### ctx-report

```text
Environment: context-mode 2.0.0 (30b95f7), agent claude-code 2.1.318
Environment: linux-x64, Node 24.21.0, shell /usr/bin/zsh
| Check | Status | Detail | Fix |
|---|---|---|---|
| D1 version | PASS | 2.0.0 (30b95f7): latest on npm | |
| D5 hook round trip | PASS | ok | |
(the other rows, D2 to D11, each one unchanged)
Run in a terminal: context-mode doctor --agents claude-code
```

### What happened

Claude Code prints the warning "PostToolUse:Read hook warning" (updatedToolOutput shape) on each Read of a large file (22 times in one session). The hook sends a 180 B string; Read's output is an object.
Cause: src/adapters/claude-code.ts, the replace step writes a string for every tool.

### Hook errors

(hook-errors.log holds zero lines)

### Journal rows

| kind | tool | bytes | ok | exit_code | created_at |
|---|---|---|---|---|---|
| read | Read | 41170 | 1 | | 2026-11-04T10:02:03.000Z |

### Agent config

agent settings (enabledPlugins): ~/.claude/settings.json (1 matching lines)
    "context-mode@context-mode": true

### Expected

Read keeps its object shape; the warning stays away; the agent sees a 180 B pointer in place of 41170 B.

### Steps

Reproduced: yes (2 of 2)
1. `export REPRO=$(mktemp -d); export HOME="$REPRO/home"; mkdir -p "$HOME"; cd "$REPRO"`
2. `claude plugin marketplace add mksglu/context-mode` then `claude plugin install context-mode@context-mode`
3. `head -c 30000 /dev/urandom | base64 > big.txt; wc -c big.txt` gives 40538 B
4. Send the PostToolUse Read payload for big.txt to the hook:

```text
$ CLAUDE_PLUGIN_ROOT=$P node $P/hook.mjs --agent claude-code < payload.json
{"hookSpecificOutput":{"hookEventName":"PostToolUse","updatedToolOutput":"ctx_search(...) searches the whole output (41170 B)."}}
```

5. Newest next: 2.0.0-next.40, result: still fails

### Environment

context-mode version: 2.0.0
Install route: claude plugin install context-mode@context-mode
Agent and version: Claude Code 2.1.318
OS and arch: Linux x86_64 (WSL2)
Node version: 24.21.0
Filed by: <agent name, version, model id>
````

Show the user the title and the full body, then send after the user agrees. The user owns the GitHub account:

```sh
gh issue create -R mksglu/context-mode --title "<check id or error code>: <short summary>" --label bug --body-file body.md
```

## 7. After you send it

The intake check comments within a minute, once per issue, and edits that same comment on each later edit. When its checklist lists missing items, fix the file and run `gh issue edit <n> -R mksglu/context-mode --body-file body.md`. The label moves to `repro-ready` when the body holds the version, the steps and the output. Issue state stays with the maintainer. This repo takes issues and keeps pull requests closed.
