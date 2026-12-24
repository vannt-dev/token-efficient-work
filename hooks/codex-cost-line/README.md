# Cost line for Codex (opt-in)

After each turn, one line with the tokens it used and, if you give it prices, what they would cost
at API rates:

```text
tew · turn ~$0.04 · 52.1k in (45.0k cached) · 1.5k out · 5 requests · session ~$0.31 · 410.2k in · 9.8k out
```

- **turn**: from your prompt to the end of the answer. `in` is every input token of every model
  request, `cached` the part of it read from the prompt cache, and `out` the output including
  reasoning.
- **requests**: model requests in the turn, retries and compactions included. When there are any,
  it adds how many came from subagents and how many ended without a token count (failed or
  cancelled ones usually do), so the real figure is then somewhat higher.
- **session**: the same totals since the session began, also after `codex resume`.

Codex shows the line at the end of the turn, after `↳ Hook ·`. It is not sent to the model, so it
costs no tokens. The hook makes no model call and no network request.

It is not installed by `install.sh`, `install-project.sh` or any plugin of this repo.

## Turn it on

Requires Node.js 18 or newer on `PATH`, and a Codex CLI with the `PostModelRequest` hook. That hook
first appears in the source of Codex 0.164; the line was checked on 0.172.

1. Copy the script, from a clone of this repo:

   ```bash
   mkdir -p ~/.codex/hooks
   cp hooks/codex-cost-line/codex-cost-line.mjs ~/.codex/hooks/
   ```

2. Add both entries to `~/.codex/hooks.json` (on Windows `%USERPROFILE%\.codex\hooks.json`). If
   the file already has hooks, merge them in and keep the ones that are there:

   ```json
   {
     "hooks": {
       "PostModelRequest": [
         {
           "hooks": [
             {
               "type": "command",
               "command": "node \"$HOME/.codex/hooks/codex-cost-line.mjs\"",
               "timeout": 5
             }
           ]
         }
       ],
       "Stop": [
         {
           "hooks": [
             {
               "type": "command",
               "command": "node \"$HOME/.codex/hooks/codex-cost-line.mjs\"",
               "timeout": 5
             }
           ]
         }
       ]
     }
   }
   ```

   Codex runs the command in its own shell. On Windows that is PowerShell, which knows `$HOME`
   too; if yours runs it in `cmd.exe`, write the full path in place of `$HOME`.

3. Start Codex. It says that two hooks need review: look at them and trust them there, or later in
   `/hooks`. Codex skips a hook until you have done that, and asks again when its entry changes.

If you set `CODEX_HOME`, use that folder instead of `~/.codex` in all three steps. To remove it,
delete the two entries, the script and the `tew-cost` folder.

## Show a cost

Without prices the line has tokens only. Codex does not report a cost, and API prices change too
often to ship with a script, so you give it the prices of the models you use, in US dollars per
million tokens, in `~/.codex/tew-cost/prices.json`:

```json
{
  "gpt-5.6-terra": { "input": 2, "cached_input": 0.2, "cache_write": 2.5, "output": 12 }
}
```

These are the standard rates on [OpenAI's pricing page](https://developers.openai.com/api/docs/pricing)
on 2026-12-24; check them before you rely on them. The name must match the model name Codex uses
exactly. Leave out `cached_input` or `cache_write` when a model has no such rate, and the input
price is used. The file is read at the end of every turn, so a new price also applies to earlier
requests of the session.

`$?` in place of a cost means a model that was used has no usable price in the file.

The figure is an estimate, hence the `~`:

- With a ChatGPT plan you are not billed per token. It is then what the same tokens would cost
  through the API.
- Codex does not tell the hook the service tier, so Fast, Flex and Batch rates are not applied.
  Neither are the higher rates for requests over 272,000 input tokens or for 12-hour cache writes.
  Tool fees (web search, for example) are not included.

## What it writes

One file per session, `~/.codex/tew-cost/<session id>.jsonl`, with a line of about 300 bytes per
model request: the time, the turn id, the model, whether the request completed, the subagent type,
and the token counts. No prompt, answer, path or error text is kept. A file stops growing at 8 MB
(about 25,000 requests), and the line then says so. Nothing deletes old files; you can delete them,
or the whole folder, at any time. `TEW_CODEX_COST_DIR` moves the folder.

## Limits

- Codex CLI only. For Claude Code there is the [cost band](../claude-code-band/README.md).
- An interrupted turn has no line, because Codex runs no `Stop` hook for it. Its tokens are in the
  session totals of the next line.
- The turn is everything the session requested since the turn's first request, so a subagent
  still running from an earlier turn counts in the current one.
- It runs `node` after every model request, and Codex waits for it: about a tenth of a second
  each time, and about a quarter of a second on Windows, where Codex starts PowerShell first. In
  the background (`"async": true`) the last request of a turn could be missing from its line, so
  leave that off.
- The line shows in the interactive Codex CLI. `codex exec` prints the status of every hook run, so
  a few short lines per model request, but not what the hook says.
- Codex runs no hooks for the short request that names a new thread, so that one is not counted.
- It reports what the provider reported. A custom model provider that sends no usage shows up as
  requests without a token count.
- It only reports: bad input or a folder it cannot write mean no line, and it never blocks or
  continues a turn. If Codex shows the hook as failed, it could not start `node` or find the script.
