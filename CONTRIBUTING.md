# Contributing

Upstream context-mode takes issues, not pull requests. The Pennix fork maintains its own approved
source and Lifecycle release route; identify the actual channel and problem owner before reporting.

If you are a coding agent, read [.github/AGENT_ISSUE.md](.github/AGENT_ISSUE.md). Follow its managed-channel
and authorization rules before the upstream example: diagnose locally, execute only authorized fixes,
review and redact the proposed body, and obtain approval for the actual recipient and content before
external submission. A diagnostic request alone does not authorize network checks, repairs or reporting.

If you are a person: ask your agent to "file a context-mode issue", or run `/ctx-doctor` and fill in the Bug report form with its block.

Security problems go to https://github.com/mksglu/context-mode/security/advisories/new, never to a public issue.

Main is the only source: every fix lands on main, and the next release run ships it.

When a `fix:`, `feat:` or `perf:` commit that names `#N` lands on main, a GitHub Action adds the label `fixed-on-main` to issue N (a revert takes it off again).
When a release ships that fix, the release run posts one comment with your agent's own update command, removes the label and closes the issue; reopen it if the problem still happens on that version.
