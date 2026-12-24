# token-efficient-work

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Release](https://img.shields.io/github/v/release/vannt-dev/token-efficient-work)](https://github.com/vannt-dev/token-efficient-work/releases)
[![test-install](https://github.com/vannt-dev/token-efficient-work/actions/workflows/test-install.yml/badge.svg)](https://github.com/vannt-dev/token-efficient-work/actions/workflows/test-install.yml)
![Compatible with](https://img.shields.io/badge/compatible-Claude%20Code%20%7C%20Codex%20%7C%20Copilot%20CLI%20%7C%20Gemini%20CLI%20%7C%20Cursor%20%7C%20Aider-blue)

**The problem.** A coding agent spends part of each task on work that
adds nothing. It reads a whole file to change two lines, reads a file
again right after an edit that worked, runs checks nobody asked for, and
explains in a paragraph what the diff already shows. You pay for each of
those tokens.

**What tew does.** token-efficient-work (tew) is five rules, each aimed
at one of those habits:

| Rule | The problem it targets |
|---|---|
| 1. Locate before you read | Whole-file reads to find or change a few lines |
| 2. A successful edit doesn't need a confirmation read | Reading a file again only to see an edit that already worked |
| 3. Verify proportionally to what's at stake, not by reflex | Test and lint runs "just to be safe" on changes that cannot break anything |
| 4. Reuse what you already established | Running the same search, or reading the same file, when nothing changed it |
| 5. Match output length to the question | Long answers that restate the task, the plan or the diff |

**Signs it is working.** You can count these:

- fewer whole-file reads, and fewer reads right after an edit;
- fewer repeated reads of the same file;
- fewer tool calls per task, and short answers to short questions.

[`scripts/read-report.mjs`](#measure-your-own-sessions) counts the
first two in your Claude Code sessions. [EXAMPLES.md](EXAMPLES.md) shows
each rule as a before/after on a task from [`evals/`](evals/).
[EVIDENCE.md](EVIDENCE.md) has the measured runs: the rules saved tokens
on Codex, and made no measurable difference on Claude Code with Opus 5.5.

Five short rules that stop coding agents from spending tokens on
redundant work: re-reading a file after a successful edit, reading a
whole file for a two-line change, adding unrequested "just to be safe"
checks, or writing over-long explanations. They ship as a rule block for
each agent's instructions file and as a skill with the detail behind
each rule.

How the rules reach your agents, and how you measure the reads:

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 300}}}%%
flowchart TB
  subgraph rules["Five rules"]
    direction LR
    block["Rule block, about 70 words<br/>read ranges, no re-read after an edit,<br/>checks by risk, reuse facts, short answers"]
    skill["Skill<br/>SKILL.md, the detail<br/>behind each rule"]
    block ~~~ skill
  end
  plugin["Claude Code plugins: the skill,<br/>optional read guard, failure-loop<br/>guard, cost band"]
  user["install.sh or install.ps1<br/>for you, in every project"]
  proj["install-project.sh or .ps1<br/>committed for your team"]
  agents["Your coding agents<br/>Claude Code, Codex, Copilot CLI,<br/>Gemini CLI, Cursor, Aider"]
  report["read-report.mjs: whole-file, after-edit<br/>and repeated reads in Claude Code"]
  rules --> plugin
  rules --> user
  rules --> proj
  plugin --> agents
  user --> agents
  proj --> agents
  agents --> report
```

Where it pays off, as measured in [EVIDENCE.md](EVIDENCE.md):

- **Codex CLI:** the rule block in `AGENTS.md` used fewer tokens and
  fewer tool calls than no guidance on most of the six test tasks.
- **Claude Code (Opus 5.5):** no measurable saving from the rules, because
  the model already searches first and reads ranges. Here the useful
  parts are the tools that find and stop waste in your own sessions: a
  read report over your transcripts, an opt-in guard against whole-file
  reads of long source files, and an opt-in cost band above the prompt.
- **Copilot CLI, Gemini CLI, Cursor, Aider:** the installers write the
  same rules; not measured.

It does not shrink command output. For that, [rtk](https://github.com/rtk-ai/rtk)
works alongside it.

**[→ Landing page](https://vannt-dev.github.io/token-efficient-work/)**
— the pitch, a real before/after transcript, and the install command.

## What's here

- `skills/token-efficient-work/SKILL.md` — the canonical skill (rules,
  rationalization table, red flags). Discovered natively by Codex,
  Copilot CLI, and Gemini CLI when placed under `~/.agents/skills/`;
  Claude Code reads its own copy under `~/.claude/skills/`.
- `hooks/global-rule.snippet.md` — a short (~70-word) always-loaded
  summary of the same 5 rules, and the part that measurably saved tokens
  on Codex (see [Does this actually save tokens?](#does-this-actually-save-tokens)). Installed into each tool's global instructions file
  (`~/.codex/AGENTS.md`, `~/.gemini/GEMINI.md`,
  `~/.copilot/copilot-instructions.md`).
- `install.sh` / `install.ps1` — copies/updates both onto the current
  machine (bash and PowerShell versions). Safe to re-run: it replaces
  its own rule block in place (upgrading blocks written by older
  versions) and leaves the rest of each file untouched.
- `install-project.sh` / `install-project.ps1` — same idea, scoped to a
  single project so it can be committed and shared with a team.
- `.github/workflows/test-install.yml` — CI: runs the project installer
  twice (bash on Linux, PowerShell on Windows) on every push/PR and
  fails if a file is missing, a hook gets duplicated on re-run, an old
  or stale rule block isn't upgraded, or a re-run changes any file.
- `scripts/read-report.mjs` — measures your own Claude Code sessions:
  how many reads were whole-file, how many only confirmed an edit, how
  many repeated an earlier read, counting `cat`, `head`, `sed -n` and
  `Get-Content` reads through the shell as well. See
  [Measure your own sessions](#measure-your-own-sessions).
- `scripts/learn.mjs` — finds the commands that keep failing in a
  project and what worked instead, across your Claude Code sessions,
  and can keep them in `CLAUDE.local.md`. See
  [Learn the commands that work](#learn-the-commands-that-work).
- `uninstall.sh` / `uninstall.ps1` — removes what `install.sh` /
  `install.ps1` wrote: the two skill copies and the marked rule block in
  each global instructions file. Your own text in those files stays.
- `hooks/claude-code/guard-full-read.mjs` — an opt-in Claude Code hook
  that refuses a whole-file read of a long source file. Not installed by
  the scripts above; see [hooks/claude-code/README.md](hooks/claude-code/README.md).
- `hooks/claude-code-fail-loop/guard-fail-loop.mjs` — an opt-in Claude
  Code hook that tells the agent to stop retrying when the same shell
  command has failed 3 times with no edit in between. Not installed by the scripts
  above; see [hooks/claude-code-fail-loop/README.md](hooks/claude-code-fail-loop/README.md).
- `hooks/codex-cost-line/codex-cost-line.mjs` — an opt-in Codex hook
  that shows one line after each turn with its tokens, requests and
  estimated cost, and the session's. Not installed by the scripts above;
  see [hooks/codex-cost-line/README.md](hooks/codex-cost-line/README.md).
- `hooks/claude-code-band/` — an opt-in Claude Code band above the
  prompt with the task's cost, tokens, repeated reads and a line per
  subagent; see
  [hooks/claude-code-band/README.md](hooks/claude-code-band/README.md).
- `.claude-plugin/marketplace.json` — a Claude Code plugin marketplace
  with four plugins: the skill, and the read guard, the failure-loop
  guard and the cost band as separate, optional plugins. See [Install in Claude Code](#install-in-claude-code-plugin).
- `docs/index.html` — the landing page, served via GitHub Pages.
- `.cursor/rules/token-efficient-work-skill.mdc` — the skill as a Cursor
  rule, built from SKILL.md by `scripts/build-cursor-rules.mjs`. See
  [Use the full skill in Cursor](#use-the-full-skill-in-cursor).
- `EXAMPLES.md` — one before/after per rule, each from a task in
  `evals/`.

## Install in Claude Code (plugin)

The skill is also listed in the Claude plugin directory as
[**Token Efficient Work**](https://claude.ai/customize/plugins/id/61a1bc02-5e94-42c7-bb86-c295c0fd282d%40anthropic-plugin-directory?via=directory):
open that page to install it in Claude Code, Cowork or the Claude apps. The directory copy is the
skill only; the read guard and the other hooks below come from this repository's marketplace.

No clone and no script — inside Claude Code:

```text
/plugin marketplace add vannt-dev/token-efficient-work
/plugin install token-efficient-work@token-efficient-work
```

From a terminal, the same two steps are `claude plugin marketplace add
vannt-dev/token-efficient-work` and `claude plugin install
token-efficient-work@token-efficient-work`. On Claude Code 2.1.275 or later
one line does both:

```text
/plugin install token-efficient-work --marketplace vannt-dev/token-efficient-work
```

This plugin is the skill only; it adds no hooks. The
[read guard](hooks/claude-code/README.md) is a second plugin in the same
marketplace, and installing it turns the guard on, so add it only if you
want it:

```text
/plugin install token-efficient-work-read-guard@token-efficient-work
```

The [cost band](hooks/claude-code-band/README.md) is a third, optional
plugin: a line above the prompt with what the task costs and how many of
its file reads repeated an earlier read or followed an edit, with a line
under it for each subagent the task started.

```text
/plugin install token-efficient-work-band@token-efficient-work
```

The [failure-loop guard](hooks/claude-code-fail-loop/README.md) is a
fourth, optional plugin: when the same shell command has failed 3 times
with no file edit in between, it adds one line telling the agent to stop retrying it and try
something else. It never blocks a call and calls no model.

```text
/plugin install token-efficient-work-fail-loop@token-efficient-work
```

`/plugin uninstall <name>@token-efficient-work` removes any of them. The
plugins cover Claude Code only; for Codex, Copilot CLI, Gemini CLI, Cursor
and Aider use an installer below. If you ran `install.sh` before, Claude
Code loads both the plugin and the copy in `~/.claude/skills/`;
`uninstall.sh` removes the script's copies.

## Install for yourself (every project on this machine)

```bash
git clone https://github.com/vannt-dev/token-efficient-work.git
cd token-efficient-work
bash install.sh
```

On native Windows without Git Bash/WSL, use `install.ps1` instead:

```powershell
git clone https://github.com/vannt-dev/token-efficient-work.git
cd token-efficient-work
.\install.ps1
```

Writes into your user dotfiles (`~/.claude`, `~/.agents`, `~/.codex`,
`~/.gemini`, `~/.copilot`) — applies everywhere you use these tools,
nothing to commit.

To see whether this machine is up to date without changing anything, run
`bash install.sh --check` (or `.\install.ps1 -Check`). It prints
`current`, `outdated` or `missing` for each skill copy and instructions
file, and exits 0 only when everything is current: `outdated` means an
older rule block or a skill copy that differs from this clone's.

To undo it, run `bash uninstall.sh` (or `.\uninstall.ps1`) from the same
clone. It deletes the two skill copies and, in each instructions file, only
the rule block from its heading to the `<!-- /token-efficient-work -->` end
marker; a file the installer created that holds nothing else is deleted.

## Install into a project (share it with your team)

No clone needed — run this from the project's root directory:

<!-- x-release-please-start-version -->

```bash
curl -fsSL https://raw.githubusercontent.com/vannt-dev/token-efficient-work/v0.11.0/install-project.sh | bash
```

On native Windows without Git Bash/WSL, use PowerShell instead:

```powershell
iwr https://raw.githubusercontent.com/vannt-dev/token-efficient-work/v0.11.0/install-project.ps1 -UseBasicParsing | iex
```

<!-- x-release-please-end -->

Either way, this writes `.claude/skills/token-efficient-work/`,
`.agents/skills/token-efficient-work/`, prepends the 5-rule summary
into `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, and
`.github/copilot-instructions.md`, adds a Cursor rule at
`.cursor/rules/token-efficient-work.mdc`, and sets up Aider's
`CONVENTIONS.md` (wiring it into `.aider.conf.yml`'s `read:` list if
that file doesn't already have one — existing content anywhere is
preserved, never overwritten). Review the diff, then commit — anyone
who clones the project afterward gets the rule automatically, no
install step for them.

To upgrade later, run the command from a newer release. The installer
replaces its own rule block in place — including blocks written by
v0.1.0 — and regenerates the Cursor rule; nothing else changes, and a
re-run on an up-to-date project leaves every file byte-identical. The
remote installer fetches the skill and snippet from the release tag it
belongs to; set `TEW_REF` (e.g. `TEW_REF=master`) to use another tag
or branch.

To check a project without changing it — in CI, for example — pass
`--check`: `bash install-project.sh --check [target-dir]` from a clone,
or end the `curl` command above with `| bash -s -- --check`. From a
PowerShell clone it is `.\install-project.ps1 -Check`. Each file is
reported as `current`, `outdated` (an older rule block, a skill copy or
Cursor rule that differs from the release, or an `.aider.conf.yml` that
does not list `CONVENTIONS.md`) or `missing`; the exit code is 0 only
when all are current, 1 otherwise.

## Use the full skill in Cursor

The project installer above gives Cursor a short rule that is always on:
the five rules in about 70 words. To give Cursor the whole skill as
well, copy this repository's `.cursor/` folder into the root of your
project and commit it. Its `.cursor/rules/token-efficient-work-skill.mdc`
is SKILL.md with Cursor's frontmatter: `alwaysApply: false` and no
globs, so Cursor shows the agent the skill's description and the agent
loads the rule when it fits the task.

The two work together: the short rule is always on, and the full skill
is pulled in when it is relevant. They have different file names, so
running the project installer again leaves the copied skill alone.

## Does this actually save tokens?

It depends on the agent, and on which part you install. The measured
runs are in [EVIDENCE.md](EVIDENCE.md), with the commands to repeat them:

- **Codex CLI:** the five rules in `AGENTS.md` (what `install.sh` and
  `install-project.sh` write) used fewer tokens and fewer tool calls than
  no guidance on most of the six tasks in `evals/`, and every run was
  right. The skill on its own did not save: reading it cost about what it
  saved. One unguided run answered a question about a file without
  opening it, and got it wrong.
- **Claude Code (Opus 5.5):** no measurable saving. Even unguided, it
  searched first and read ranges on a 1,500-line file, so there was
  little to save. A trial description that made Claude Code open the
  skill every time cost more, so the shipped description was kept.

On Codex the rule block in the instructions file is the part that pays
off; the skill adds the detail behind each rule. Copilot CLI, Gemini CLI,
Cursor and Aider have not been measured.

## Measure your own sessions

Claude Code keeps a transcript of every session. With Node.js 18+ and a
clone of this repo:

```bash
node scripts/read-report.mjs --days 30
```

What it prints, here for the one made-up session under
`tests/fixtures/sample` (`--dir tests/fixtures/sample`):

```text
Read calls                                          8
  with a range                                      3
  whole-file                                        5   63% of reads, about 16.3K tokens
Reads through the shell (cat, head, sed -n...)      3
  with a range                                      1
  whole-file                                        2   67% of them, about 3.6K tokens

Whole-file reads over 400 lines                     4   about 18.3K tokens   (rule 1)
  of which source code (the guard refuses)          2   about 10.6K tokens
  of which through the shell                        1   about 3.4K tokens
Reads right after a successful edit                 1   about 265 tokens   (rule 2)
  of which through the shell                        0   about 0 tokens
Repeat whole-file reads of an unchanged file        2   about 908 tokens   (rule 4)
  of which through the shell                        1   about 193 tokens
```

A file read through the Bash or PowerShell tool counts under the same
rules, and the "through the shell" rows show how much of each came that
way. Only a single reader on a single file is recognised: `cat`, `less`,
`more`, `head`, `tail` (`-n N`, `-N`) and `sed -n 'A,Bp'` in Bash;
`Get-Content`, `gc`, `cat` and `type` in PowerShell (`-TotalCount`,
`-Head`, `-First`, `-Tail`, `-Last` make it a ranged read). Anything
else is skipped, not guessed: pipelines (`Get-Content f | Select-Object
-First 5`), `cd dir && cat f`, redirects, globs, several files,
variables and unlisted options. Relative paths resolve against the
session's directory. A shell write (`sed -i`, `>`) is not seen as an
edit, and the read guard covers only the Read tool, so the source-code
row counts Read calls only.

Tokens are estimated at 4 characters each from what the tool returned,
and the report cannot know what a ranged read would have cost instead,
so read it as where the cost sits, not as a saving. `--project`,
`--max-lines` and `--json` narrow or export it; `--help` lists them.

If the source-code line is large, the opt-in
[read guard](hooks/claude-code/README.md) turns rule 1 into a gate for
Claude Code.

The report does not read Codex sessions. For Codex, the opt-in
[cost line](hooks/codex-cost-line/README.md) shows the tokens of each turn
and of the session as you work, and keeps the counts per model request in
a local file:

```text
tew · turn ~$0.04 · 52.1k in (45.0k cached) · 1.5k out · 5 requests · session ~$0.31 · 410.2k in · 9.8k out
```

## Learn the commands that work

An agent that runs `pytest` in a project where only `python -m pytest`
works pays for the error, then for the fix, in every new session.
`scripts/learn.mjs` reads the same transcripts as the read report and
lists the failed command and the working variant that followed it, when
the same pair turns up in 3 or more sessions. Run it from the project's
folder:

```bash
node /path/to/token-efficient-work/scripts/learn.mjs
```

What it prints for the three made-up sessions under
`tests/fixtures/learn` (`--dir tests/fixtures/learn --project demo-project`):

```text
sessions   times   failed -> worked
       3       3   pytest  ->  python -m pytest
       3       3   src/config.ts  ->  app/config.ts   (file path)
```

Add `--write` to keep them in `CLAUDE.local.md` in the current folder,
which Claude Code loads into every session in the project:

```markdown
<!-- tew-learn:start -->
## Learned from past sessions

In this project:
- use `python -m pytest`, not `pytest`
- the path is `app/config.ts`, not `src/config.ts`
<!-- tew-learn:end -->
```

Each run replaces that block in place and leaves the rest of the file
alone. A run that learns nothing (no pair, or no transcripts left on
disk for the project) does not touch the file; delete the block by hand
to drop it. `CLAUDE.local.md` is your own file, so keep it out of git.
`--file PATH` writes somewhere else.

What counts as a pair:

- **A command:** a Bash or PowerShell call failed, and one of the next
  three calls of the same tool worked and differs from it in one part
  that shares some text with the failed part (`npm test` then
  `npm run test:unit`, but not `npm test` then `git status`). Only
  the changed part is kept, and `2>&1` and filters such as `| tail -5`
  are ignored, so the same fix with other arguments, or after a
  `cd dir &&`, counts as one pair.
- **A path:** a Read failed because the file does not exist, and one of
  the next three Reads, of a file with the same name, worked.
- **Not a pair:** a file was edited in between (the edit was the fix),
  the command was retried unchanged, or the call was stopped by a
  permission rule or by you. A hook that refuses a command does count.

A pair is counted once per session, subagents included. It is listed
but not written when the failing form also worked in some session, as
written or with more after it (`pytest -q` for `pytest`): then the
failure came from something else, such as a failing test. Secrets are
replaced with `[REDACTED]` before anything is compared or printed (key
prefixes such as `ghp_` and `sk-`, Bearer and header values, passwords
in URLs and JSON, `curl -u` credentials, variables and options named
like a token, key or password), and a rule that held one is never
written. No model is called.

`--min-sessions N` changes the threshold, `--project TEXT` picks other
projects by part of their transcript folder name, and `--days`,
`--json` and `--help` work as in the read report. It reads Claude Code
transcripts only, not Codex sessions.

## Updating the rule

Edit `skills/token-efficient-work/SKILL.md` (the source of truth) and,
if the 5-point summary changed, `hooks/global-rule.snippet.md` too — keep
its first line (the heading) and last line (the `<!-- /token-efficient-work -->`
end marker), which the installers use to find and replace the block. Then
re-run `install.sh` on each machine (or `git pull && bash install.sh`);
existing rule blocks are updated in place.

After a SKILL.md edit, rebuild the Cursor rule with
`node scripts/build-cursor-rules.mjs`. CI runs
`node scripts/build-cursor-rules.mjs --check` (in
`tests/cursor-rules.test.mjs`) and fails while the committed rule
differs from SKILL.md.

Releases are made by merging the release pull request that
release-please opens. It bumps the version everywhere it is written:
`TEW_VERSION` / `$TewVersion` in both project installers and the pinned
URLs in this README and `docs/index.html` (the lines marked
`x-release-please`, listed under `extra-files` in
`release-please-config.json`), then tags `v<version>` so the pinned URLs
resolve. A new place that names the version needs the same marker.
