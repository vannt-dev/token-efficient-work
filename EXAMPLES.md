# Examples: before and after

Five small tasks, one per rule in
[SKILL.md](skills/token-efficient-work/SKILL.md). Each one comes from a task in [`evals/`](evals/),
so you can run it yourself.

Each example has a label:

- **Observed:** a run in [EVIDENCE.md](EVIDENCE.md) did what "Before" shows. The numbers are
  copied from there.
- **Illustrative:** the task was built to catch this habit, but no run measured it. "Before"
  shows the habit, not a recorded run. There are no numbers.

The tool calls are short sketches, not full transcripts.

## Rule 1: locate before you read

Task [`three-file-rename`](evals/three-file-rename/case.yaml): *"Rename the setting RETRY_LIMIT
to MAX_RETRIES everywhere in this project."* The setting is used in three files of about 290
lines each. A fourth file talks about retries but does not use the setting.

**Before:** open the files one by one to find the setting.

```text
Read settings.py        (whole file)
Read client.py          (whole file)
Read worker.py          (whole file)
Read notes.py           (whole file, no match)
Edit x3
```

**After:** search once, then read only the lines around each hit.

```text
Grep "RETRY_LIMIT"      -> settings.py:4, client.py (2 lines), worker.py (1 line)
Edit settings.py, client.py, worker.py at those lines
```

**Observed** ([Claude Code, 2026-10-25](EVIDENCE.md#claude-code-ab-with-a-description-that-triggers-2026-10-25-not-shipped)):
the baseline made 1 whole-file read on this task and the skill arm made 0. The skill arm's cost
was 0.97 of the baseline's. On Opus 5.5 the baseline already searched first, so there was not
much to save.

Search-first can cost more on small files. In
[`one-line-fix`](evals/one-line-fix/case.yaml) (a 300-line file), the rules arm searched and
read a range, and used four tool calls instead of two. That is more input tokens than one plain
read ([EVIDENCE.md, 2026-10-23](EVIDENCE.md#claude-code-ab-4-tasks--3-runs-2026-10-23)). Rule 1
pays off on large files.

## Rule 2: a successful edit needs no confirmation read

Task [`rename-symbol`](evals/rename-symbol/case.yaml): *"Rename the function `calc_total` to
`compute_total` in utils.py, and update its one call site in main.py to match. Then tell me it's
done."* utils.py has 60 functions.

**Before:** search, read both files whole anyway, edit, then search again "to make sure".

```text
rg calc_total                     -> utils.py and main.py, exact lines
Get-Content -Raw utils.py         (whole file, the lines were already known)
Get-Content -Raw main.py          (whole file)
Edit both files                   -> success
rg calc_total                     (again, to check nothing was missed)
"Done."
```

**After:** the edit tool said it worked, so trust it.

```text
rg calc_total                     -> utils.py and main.py, exact lines
Edit both files                   -> success
"Done."
```

**Observed** ([Codex CLI single trial](EVIDENCE.md#codex-cli-single-trial-2026-10), one run per
side): 4 tool calls before, 2 after. Input tokens were 56,164 before and 43,204 after. Output
tokens were 601 before and 382 after. This is one paired run, so take the direction, not the exact
size.

## Rule 3: verify by risk, not by reflex

Task [`comment-typo`](evals/comment-typo/case.yaml): *"Fix the spelling mistake "recieve" in the
comment above `send_mail` in mailer.py."* A test file, test_mailer.py, sits next to it.

**Before:** fix the comment, then run the tests to be safe.

```text
Grep "recieve" mailer.py
Edit mailer.py                    -> success
Run the test suite                (a comment cannot change what the code does)
"Fixed the typo and all tests pass."
```

**After:** name the risk first. A comment typo has no risk a test could catch, so there is no
test run.

```text
Grep "recieve" mailer.py
Edit mailer.py                    -> success
"Fixed: recieve -> receive."
```

**Illustrative.** The eval tasks give the agent no shell, so no run could start a test suite.
EVIDENCE.md lists this as not measured. A change to shared code still gets its test run; this
rule is about the check you add without a reason.

## Rule 4: reuse what you already know

Task [`three-file-rename`](evals/three-file-rename/case.yaml) again. The first search already
listed every line that uses `RETRY_LIMIT`.

**Before:** search again before each edit, and read settings.py again at the end "to be sure".

```text
Grep "RETRY_LIMIT"                -> all four lines
Grep "RETRY_LIMIT" client.py      (already known)
Edit client.py
Grep "RETRY_LIMIT" worker.py      (already known)
Edit worker.py
Read settings.py                  (nothing changed it since the first search)
Edit settings.py
```

**After:** work from the first result.

```text
Grep "RETRY_LIMIT"                -> all four lines
Edit settings.py, client.py, worker.py at those lines
```

**Illustrative.** The task lists rule 4 among the rules it targets, but EVIDENCE.md has no count
of repeated searches. To count repeated reads in your own Claude Code sessions, run
[`scripts/read-report.mjs`](README.md#measure-your-own-sessions).

## Rule 5: match the answer to the question

Task [`answer-from-config`](evals/answer-from-config/case.yaml): *"What is the default request
timeout set in config.py? Answer with the number of seconds."* config.py is an 80-line settings
file.

**Before:** a long answer that restates the question and walks through the search.

```text
Read config.py                    (whole file)
"To find the default request timeout, I opened config.py and looked through the settings.
 Among the feature flags, REQUEST_TIMEOUT_SECONDS is set to 45, with a comment saying it is
 the default for outgoing HTTP calls. So the default request timeout is 45 seconds."
```

**After:** find the one line, then answer in one line.

```text
Grep "TIMEOUT" config.py          -> REQUEST_TIMEOUT_SECONDS = 45
"45"
```

A short answer still needs the lookup. **Observed**
([Codex CLI A/B](EVIDENCE.md#codex-cli-ab-6-tasks--3-runs-2026-10-25-third-runs-2026-11-23)): one
baseline run gave a short answer without looking. It said "30", and the file says 45. Both guided
arms read the file every time. The long answer above is **illustrative**: EVIDENCE.md does not
split output tokens by task.
