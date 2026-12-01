# Agent Orchestrator

A self-hosted orchestrator that lets Claude Code agents work through my GitHub issues while I sleep. I label an issue `agent`, and the orchestrator picks it up on my home Linux server, runs a headless Claude Code session in a fresh clone, checks the result with the repo's own tests and opens a pull request for me to review.

Plain Node.js (ESM), no npm dependencies, 67 unit and integration tests.

```
 issue labelled "agent"      ┌──────────────────────────────────────────────┐
 ──────────────────────────▶ │ unprivileged user "agent" (no sudo, no docker) │
                             │                                              │
   GitHub  ◀───────────────▶ │ orchestrator (systemd timer, every 15 min)   │
     ▲                       │   1. quota + kill-switch checks              │
     │                       │   2. pick oldest eligible issue              │
     │   pull request        │   3. clone, branch, run `claude -p`          │
     └───────────────────────│   4. run tests, push, open PR                │
                             │ morning report (07:00)                       │
                             └──────────────────────────────────────────────┘
```

## How it works

1. **Picking work.** Only issues written by the repo owner and labelled `agent` are eligible, so a stranger cannot turn an issue into instructions. Labels track state: `agent-jobbar` (working), `agent-klar` (PR open), `agent-misslyckad` (failed, reason in a comment).
2. **Running the agent.** Each job gets its own clone and an `agent/...` branch. Claude Code runs headless with `--max-budget-usd`, a timeout and an allowlist of tools (read/edit files, `node`, `npm test`, `git`; no `curl`, `sudo`, `ssh` or package installs).
3. **Checking the result.** The orchestrator, not the agent, decides if the job succeeded: there must be new commits and the repo's test command must pass. Only then does it push and open the PR. The agent's own push URL is disabled.
4. **Quota guard.** Daily and weekly job caps, a dollar budget per period, a night window with a last start time, and automatic pause when Claude reports a rate limit (the reset time is parsed from the reply).
5. **Kill switches.** A `PAUS` file on the server, or an `agent-paus` label on GitHub, stops new jobs. A running job and its test run are aborted too.

## Security model

- Agents run as a separate Linux user with no password, no `sudo` and no `docker` group (docker access is effectively root), so they cannot touch other services on the server.
- SSH is key-only.
- Every job is logged in full, and each run is recorded with outcome and cost.

## Repository layout

```
dirigent/lib/    orchestrator logic: issue selection, job run, quota, state, PR text
dirigent/test/   node:test suites with fake `gh` and `claude` binaries
setup/           server provisioning: 01-root.sh (user), 02-agent.sh (Node + Claude Code)
```

Identifiers and comments are in Swedish (`dirigent` = conductor, `kvot` = quota, `korning` = run).

## Run the tests

```bash
node --test dirigent/test/*.test.mjs
```

## Status

The core logic and tests are done. Wiring it to systemd timers and the morning report is in progress.
