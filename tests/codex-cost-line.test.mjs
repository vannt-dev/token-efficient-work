import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const hook = join(root, 'hooks', 'codex-cost-line', 'codex-cost-line.mjs');
let dir;

beforeEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = mkdtempSync(join(tmpdir(), 'tew-codex-cost-'));
});
after(() => rmSync(dir, { recursive: true, force: true }));

// Every run points the hook at a temporary folder, so a test never touches the real ~/.codex.
function run(payload, env = {}) {
  const input = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const result = spawnSync(process.execPath, [hook], {
    input,
    encoding: 'utf8',
    env: { ...process.env, TEW_CODEX_COST_DIR: dir, ...env },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  return result.stdout ? JSON.parse(result.stdout) : null;
}

// The payload of codex-rs/hooks/schema/generated/model-request.command.input.schema.json (0.172.0).
const request = (usage = {}, extra = {}) => ({
  hook_event_name: 'PostModelRequest',
  kind: 'sampling',
  request_id: '7d3c0c56-0000-4000-8000-000000000001',
  attempt_number: 1,
  session_id: 'session-a',
  thread_id: 'session-a',
  turn_id: 'turn-1',
  cwd: '/home/me/secret-project',
  transcript_path: '/home/me/.codex/sessions/rollout.jsonl',
  model: 'gpt-5.6-terra',
  status: 'completed',
  error: null,
  response_id: 'resp_1',
  token_usage: {
    input_tokens: 20_000,
    cached_input_tokens: 15_000,
    cache_write_input_tokens: 1_000,
    output_tokens: 500,
    reasoning_output_tokens: 200,
    total_tokens: 20_500,
    ...usage,
  },
  ...extra,
});
const stop = (extra = {}) => ({
  hook_event_name: 'Stop',
  session_id: 'session-a',
  turn_id: 'turn-1',
  cwd: '/home/me/secret-project',
  transcript_path: null,
  model: 'gpt-5.6-terra',
  permission_mode: 'default',
  stop_hook_active: false,
  last_assistant_message: 'done',
  ...extra,
});
const line = (extra, env) => run(stop(extra), env)?.systemMessage ?? null;
const prices = (value) => writeFileSync(join(dir, 'prices.json'), typeof value === 'string' ? value : JSON.stringify(value));
const recordFile = () => join(dir, readdirSync(dir).find((name) => name.endsWith('.jsonl')));
const records = () => readFileSync(recordFile(), 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));

test('a model request is recorded and prints nothing', () => {
  assert.equal(run(request()), null);
  const [record] = records();
  assert.equal(record.turn_id, 'turn-1');
  assert.equal(record.model, 'gpt-5.6-terra');
  assert.equal(record.status, 'completed');
  assert.equal(record.input_tokens, 20_000);
  assert.equal(record.cached_input_tokens, 15_000);
  assert.equal(record.cache_write_input_tokens, 1_000);
  assert.equal(record.output_tokens, 500);
  assert.equal(record.reasoning_output_tokens, 200);
  assert.ok(!Number.isNaN(Date.parse(record.time)));
});

test('the record holds counts only: no path, no error text, no message', () => {
  run(request({}, { status: 'failed', error: 'stream failed for https://internal.example/x', token_usage: null }));
  run(stop({ last_assistant_message: 'a private answer' }));
  const text = readFileSync(recordFile(), 'utf8');
  assert.doesNotMatch(text, /secret-project|rollout|internal\.example|private answer|resp_1/);
});

test('the end of a turn shows one line with the turn and the session', () => {
  run(request());
  run(request({ input_tokens: 32_100, cached_input_tokens: 30_000, output_tokens: 1_000 }));
  const out = run(stop());
  assert.deepEqual(Object.keys(out), ['systemMessage'], 'no field that could continue, stop or block the turn');
  assert.equal(
    out.systemMessage,
    'tew · turn 52.1k in (45.0k cached) · 1.5k out · 2 requests · session 52.1k in · 1.5k out',
  );
});

test('reasoning tokens are part of the output count and are not added again', () => {
  run(request({ output_tokens: 900, reasoning_output_tokens: 800 }));
  assert.match(line(), /· 900 out · 1 request ·/);
});

test('a second turn starts at zero and the session keeps adding up', () => {
  run(request());
  line();
  run(request({ input_tokens: 1_000, cached_input_tokens: 0, output_tokens: 10 }, { turn_id: 'turn-2' }));
  assert.equal(
    line({ turn_id: 'turn-2' }),
    'tew · turn 1.0k in (0 cached) · 10 out · 1 request · session 21.0k in · 510 out',
  );
});

test('a turn continued by another Stop hook shows its running total, not a double count', () => {
  run(request());
  assert.match(line(), /turn 20\.0k in/);
  assert.match(line({ stop_hook_active: true }), /turn 20\.0k in .* 1 request /);
  run(request());
  assert.match(line({ stop_hook_active: true }), /turn 40\.0k in .* 2 requests /);
});

test('requests of a subagent count in the turn they ran in', () => {
  run(request());
  run(request({ input_tokens: 5_000, cached_input_tokens: 0 }, { turn_id: 'sub-turn', agent_id: 'a1', agent_type: 'worker' }));
  assert.match(line(), /turn 25\.0k in .* 2 requests \(1 by subagents\) ·/);
});

test('an attempt without a token count is said, not counted as zero in silence', () => {
  run(request({}, { status: 'failed', error: 'overloaded', token_usage: null }));
  run(request({}, { attempt_number: 2 }));
  assert.match(line(), /turn 20\.0k in .* 2 requests \(1 without a token count\) ·/);
});

test('sessions do not mix', () => {
  run(request());
  run(request({ input_tokens: 70_000 }, { session_id: 'session-b' }));
  assert.match(line(), /session 20\.0k in/);
});

test('a turn with no recorded request prints nothing', () => {
  assert.equal(line(), null);
  run(request());
  assert.equal(line({ turn_id: 'turn-9' }), null);
});

test('the payload of Codex 0.164 to 0.170, without kind, request_id and attempt_number, is read', () => {
  const { kind, request_id, attempt_number, thread_id, response_id, ...old } = request();
  delete old.token_usage.cache_write_input_tokens;
  run(old);
  assert.match(line(), /turn 20\.0k in \(15\.0k cached\)/);
});

test('with prices.json the line starts with an estimated cost', () => {
  prices({ 'gpt-5.6-terra': { input: 2, cached_input: 0.2, cache_write: 2.5, output: 12 } });
  // 4,000 x $2 + 15,000 x $0.2 + 1,000 x $2.5 + 500 x $12, per million = $0.0195
  for (let i = 0; i < 20; i += 1) run(request());
  assert.equal(
    line(),
    'tew · turn ~$0.39 · 400.0k in (300.0k cached) · 10.0k out · 20 requests · session ~$0.39 · 400.0k in · 10.0k out',
  );
});

test('a missing cached or cache-write price means the input price', () => {
  prices({ 'gpt-5.6-terra': { input: 100, output: 0 } });
  run(request());
  assert.match(line(), /turn ~\$2\.00 /);
});

test('each request is priced at its own model', () => {
  prices({ big: { input: 100, output: 0 }, small: { input: 10, output: 0 } });
  run(request({ input_tokens: 10_000, cached_input_tokens: 0, cache_write_input_tokens: 0 }, { model: 'big' }));
  run(request({ input_tokens: 10_000, cached_input_tokens: 0, cache_write_input_tokens: 0 }, { model: 'small' }));
  assert.match(line(), /turn ~\$1\.10 /);
});

test('a model without a usable price shows $?, never a partial sum', () => {
  prices({ 'gpt-5.6-terra': { input: 2, output: 12 }, broken: { input: '2', output: 12 }, negative: { input: -1, output: 1 } });
  run(request());
  for (const model of ['gpt-unknown', 'broken', 'negative', '__proto__', 'constructor']) {
    run(request({}, { model, turn_id: `turn-${model}` }));
    assert.match(line({ turn_id: `turn-${model}` }), /turn \$\? .* session \$\? /, model);
  }
});

test('a request without a token count does not hide the cost of the others', () => {
  prices({ 'gpt-5.6-terra': { input: 100, output: 0 } });
  run(request());
  run(request({}, { status: 'cancelled', token_usage: null, model: 'gpt-unknown' }));
  assert.match(line(), /turn ~\$2\.00 .*1 without a token count/);
});

test('prices.json saved by PowerShell with a byte order mark is read; a broken one shows $?', () => {
  run(request());
  prices('\uFEFF{ "gpt-5.6-terra": { "input": 100, "output": 0 } }');
  assert.match(line(), /turn ~\$2\.00 /);
  for (const bad of ['{ "gpt-5.6-terra": ', '[]', 'null', '7']) {
    prices(bad);
    assert.match(line(), /turn \$\? /, bad);
  }
});

test('a small cost is not rounded to nothing', () => {
  prices({ 'gpt-5.6-terra': { input: 0.1, output: 0.1 } });
  run(request());
  assert.match(line(), /turn <\$0\.01 /);
});

test('the default folder is inside CODEX_HOME', () => {
  const env = { CODEX_HOME: dir };
  const result = spawnSync(process.execPath, [hook], {
    input: JSON.stringify(request()),
    encoding: 'utf8',
    env: Object.fromEntries(Object.entries({ ...process.env, ...env }).filter(([key]) => key !== 'TEW_CODEX_COST_DIR')),
  });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readdirSync(join(dir, 'tew-cost')), ['session-a.jsonl']);
});

test('a session id cannot write outside the folder', () => {
  const inner = join(dir, 'state');
  run(request({}, { session_id: '../../escape/x' }), { TEW_CODEX_COST_DIR: inner });
  assert.deepEqual(readdirSync(dir), ['state']);
  assert.deepEqual(readdirSync(inner), ['______escape_x.jsonl']);
});

test('bad input is ignored without a record, a message or an error', () => {
  const inputs = [
    '', 'not json', '[]', 'null', '7', '{}',
    { ...request(), session_id: undefined },
    { ...request(), session_id: 7 },
    { ...request(), turn_id: null },
    { ...request(), hook_event_name: 'PreModelRequest' },
    { ...request(), hook_event_name: 'PostToolUse' },
    '['.repeat(1_000_000),
  ];
  for (const input of inputs) assert.equal(run(input), null);
  assert.deepEqual(readdirSync(dir), []);
});

test('counts that are not plausible are treated as missing', () => {
  const bad = [
    { input_tokens: -5 }, { input_tokens: 1.5 }, { input_tokens: '20000' }, { output_tokens: null },
    { cached_input_tokens: 1e300 }, { cache_write_input_tokens: -1 }, { input_tokens: {} },
  ];
  for (const usage of bad) run(request(usage));
  run(request({}, { token_usage: [] }));
  run(request());
  assert.match(line(), /turn 20\.0k in .* 9 requests \(8 without a token count\)/);
});

test('an oversized payload is dropped quickly', () => {
  const started = Date.now();
  assert.equal(run(JSON.stringify(request({}, { error: 'x'.repeat(40 * 1024 * 1024) }))), null);
  assert.ok(Date.now() - started < 10_000);
  assert.deepEqual(readdirSync(dir), []);
});

test('damaged lines in the record are skipped', () => {
  run(request());
  const file = recordFile();
  const good = readFileSync(file, 'utf8');
  const noise = ['', 'garbage', 'null', '[1]', '{"turn_id":"turn-1"', '['.repeat(100_000), `{"turn_id":"${'x'.repeat(100_000)}"}`];
  writeFileSync(file, `${good}${noise.join('\n')}\n${good}`);
  assert.match(line(), /turn 40\.0k in .* 2 requests ·/);
});

test('a record that reaches its size limit stops growing, and the line says so', () => {
  run(request());
  const file = recordFile();
  writeFileSync(file, `${readFileSync(file, 'utf8')}${'x'.repeat(8 * 1024 * 1024)}\n`);
  const size = statSync(file).size;
  run(request());
  assert.equal(statSync(file).size, size);
  assert.match(line(), /^tew · .*record of this session is full/);
});

test('requests that finish at the same time are all recorded', async () => {
  const one = (n) =>
    new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [hook], { env: { ...process.env, TEW_CODEX_COST_DIR: dir }, stdio: ['pipe', 'ignore', 'ignore'] });
      child.on('error', reject);
      child.on('exit', resolve);
      child.stdin.end(JSON.stringify(request({ input_tokens: 1_000 + n, cached_input_tokens: 0 })));
    });
  await Promise.all(Array.from({ length: 12 }, (_, n) => one(n)));
  assert.equal(records().length, 12);
  assert.match(line(), / 12 requests ·/);
});

test('a folder it cannot write to does not disturb Codex', () => {
  const file = join(dir, 'taken');
  writeFileSync(file, '');
  assert.equal(run(request(), { TEW_CODEX_COST_DIR: file }), null);
  assert.equal(run(stop(), { TEW_CODEX_COST_DIR: file }), null);
});

test('the README configuration registers both events, in the foreground, for this script', () => {
  const readme = readFileSync(join(root, 'hooks', 'codex-cost-line', 'README.md'), 'utf8');
  const blocks = [...readme.matchAll(/```json\r?\n([\s\S]*?)```/g)].map((m) => JSON.parse(m[1]));
  const { hooks } = blocks.find((block) => block.hooks);
  assert.deepEqual(Object.keys(hooks).sort(), ['PostModelRequest', 'Stop']);
  for (const [group] of Object.values(hooks)) {
    const [handler] = group.hooks;
    assert.equal(handler.type, 'command');
    assert.equal(handler.async, undefined, 'a background hook could miss the last request of a turn');
    assert.match(handler.command, /^node "\$HOME\/\.codex\/hooks\/codex-cost-line\.mjs"$/);
    // %USERPROFILE% would not work: Codex runs hooks in PowerShell on Windows, not in cmd.exe.
    assert.equal(handler.commandWindows, undefined);
    assert.ok(handler.timeout <= 10);
  }
  const example = blocks.find((block) => !block.hooks);
  mkdirSync(dir, { recursive: true });
  prices(example);
  run(request({}, { model: Object.keys(example)[0] }));
  assert.match(line(), /turn ~\$0\.02 /);
});

test('the hook is opt-in: no installer and no plugin mentions it', () => {
  for (const file of ['install.sh', 'install.ps1', 'install-project.sh', 'install-project.ps1', '.claude-plugin/marketplace.json']) {
    assert.doesNotMatch(readFileSync(join(root, file), 'utf8'), /codex-cost-line/, file);
  }
  assert.ok(existsSync(hook));
});
