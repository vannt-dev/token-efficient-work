#!/usr/bin/env node
// Codex hook: one line with the tokens, and an estimated cost, of each turn.
//
// Registered on PostModelRequest, it appends the token counts of that request to one local file
// per session. Registered on Stop, it adds them up and hands Codex one line to show you: the turn
// that just ended, then the session. Codex shows the line as a warning; it is not sent to the
// model. No model call, no network.
//
// The event and its fields: https://learn.chatgpt.com/docs/hooks#premodelrequest-and-postmodelrequest
// The counts inside token_usage: codex-rs/hooks/schema/generated/model-request.command.input.schema.json
// in github.com/openai/codex (first released in Codex 0.164).
//
// It only reports: bad input, no session id or a file it cannot write mean it stays quiet. It
// never blocks, stops or continues a turn, and always exits 0.

import { appendFileSync, closeSync, mkdirSync, openSync, readSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const MB = 1024 * 1024;
const MAX_INPUT = 16 * MB; // a Stop payload holds the whole last answer
const MAX_RECORD = 8 * MB; // of one session, about 25,000 requests
const MAX_PRICES = MB;
const MAX_LINE = 4096;
const MAX_COUNT = 1e9;

const COUNTS = ['input_tokens', 'cached_input_tokens', 'cache_write_input_tokens', 'output_tokens', 'reasoning_output_tokens'];
const OPTIONAL_COUNTS = new Set(['cache_write_input_tokens', 'reasoning_output_tokens']);

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value) => (typeof value === 'string' ? value.slice(0, 128) : '');

function parse(json) {
  try {
    const value = JSON.parse(json);
    return isObject(value) ? value : null;
  } catch {
    return null;
  }
}

// The counts of one request, or null when any of them is missing or cannot be right.
function countsOf(source) {
  if (!isObject(source)) return null;
  const counts = {};
  for (const name of COUNTS) {
    const value = source[name] ?? (OPTIONAL_COUNTS.has(name) ? 0 : null);
    if (!Number.isInteger(value) || value < 0 || value > MAX_COUNT) return null;
    counts[name] = value;
  }
  return counts;
}

function readHead(path, max) {
  const file = openSync(path, 'r');
  try {
    const buffer = Buffer.alloc(Math.min(max, statSync(path).size));
    let length = 0;
    while (length < buffer.length) {
      const read = readSync(file, buffer, length, buffer.length - length, null);
      if (read === 0) break;
      length += read;
    }
    return buffer.toString('utf8', 0, length);
  } finally {
    closeSync(file);
  }
}

function sizeOf(path) {
  return statSync(path, { throwIfNoEntry: false })?.size ?? 0;
}

function record(payload, dir, path) {
  if (sizeOf(path) >= MAX_RECORD) return;
  const entry = {
    time: new Date().toISOString(),
    turn_id: text(payload.turn_id),
    model: text(payload.model),
    status: text(payload.status),
    kind: text(payload.kind) || undefined,
    agent_type: payload.agent_id ? text(payload.agent_type) || 'subagent' : undefined,
    ...countsOf(payload.token_usage),
  };
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  // One append per request, so requests that finish together do not overwrite each other.
  appendFileSync(path, `${JSON.stringify(entry)}\n`, { mode: 0o600 });
}

function readPrices(dir) {
  const path = join(dir, 'prices.json');
  if (sizeOf(path) === 0) return null;
  // PowerShell 5.1 writes a byte order mark, which JSON.parse refuses.
  return parse(readHead(path, MAX_PRICES).replace(/^\uFEFF/, '')) ?? {};
}

// Dollars for one request, or null when the file has no usable price for its model. Cached and
// cache-write tokens are part of the input count, and reasoning tokens part of the output count.
function costOf(entry, prices) {
  const price = Object.hasOwn(prices, entry.model) ? prices[entry.model] : null;
  if (!isObject(price)) return null;
  const { input, cached_input = input, cache_write = input, output } = price;
  if (![input, cached_input, cache_write, output].every((p) => Number.isFinite(p) && p >= 0)) return null;
  const { cached_input_tokens: cached, cache_write_input_tokens: written } = entry.counts;
  const ordinary = Math.max(0, entry.counts.input_tokens - cached - written);
  return (ordinary * input + cached * cached_input + written * cache_write + entry.counts.output_tokens * output) / 1e6;
}

function sum(entries, prices) {
  const total = { input: 0, cached: 0, output: 0, cost: prices ? 0 : undefined, uncounted: 0, subagents: 0 };
  for (const entry of entries) {
    if (entry.agent_type) total.subagents += 1;
    if (!entry.counts) {
      total.uncounted += 1;
      continue;
    }
    total.input += entry.counts.input_tokens;
    total.cached += entry.counts.cached_input_tokens;
    total.output += entry.counts.output_tokens;
    if (!prices || total.cost === null) continue;
    const cost = costOf(entry, prices);
    total.cost = cost === null ? null : total.cost + cost;
  }
  return total;
}

function tokens(value) {
  if (value >= 999_950) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return String(value);
}

function dollars(value) {
  if (value === undefined) return '';
  if (value === null) return ' $? ·';
  if (value > 0 && value < 0.01) return ' <$0.01 ·';
  return ` ~$${value.toFixed(2)} ·`;
}

function summary(turnId, dir, path) {
  if (sizeOf(path) >= MAX_RECORD) {
    return `tew · the token record of this session is full (${MAX_RECORD / MB} MB), so it shows no more figures`;
  }
  const entries = [];
  for (const row of readHead(path, MAX_RECORD).split('\n')) {
    const entry = row.length > 0 && row.length <= MAX_LINE ? parse(row) : null;
    if (entry) entries.push({ ...entry, counts: countsOf(entry) });
  }
  // Subagents have turn ids of their own, so the turn is everything since its own first request.
  const first = entries.findIndex((entry) => entry.turn_id === turnId);
  if (first === -1) return null;

  const prices = readPrices(dir);
  const turn = sum(entries.slice(first), prices);
  const session = sum(entries, prices);
  const requests = entries.length - first;
  const notes = [
    turn.subagents > 0 && `${turn.subagents} by subagents`,
    turn.uncounted > 0 && `${turn.uncounted} without a token count`,
  ].filter(Boolean);
  return [
    `tew · turn${dollars(turn.cost)} ${tokens(turn.input)} in (${tokens(turn.cached)} cached)`,
    `${tokens(turn.output)} out`,
    `${requests} request${requests === 1 ? '' : 's'}${notes.length > 0 ? ` (${notes.join(', ')})` : ''}`,
    `session${dollars(session.cost)} ${tokens(session.input)} in`,
    `${tokens(session.output)} out`,
  ].join(' · ');
}

async function readInput() {
  const chunks = [];
  let size = 0;
  // Read to the end even when it is too much, so Codex can finish writing.
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size <= MAX_INPUT) chunks.push(chunk);
    else chunks.length = 0;
  }
  return size <= MAX_INPUT ? Buffer.concat(chunks).toString('utf8') : '';
}

try {
  const payload = parse(await readInput());
  const session = text(payload?.session_id).replace(/[^A-Za-z0-9_-]/g, '_');
  const turnId = text(payload?.turn_id);
  if (session && turnId) {
    const dir = process.env.TEW_CODEX_COST_DIR || join(process.env.CODEX_HOME || join(homedir(), '.codex'), 'tew-cost');
    const path = join(dir, `${session}.jsonl`);
    if (payload.hook_event_name === 'PostModelRequest') {
      record(payload, dir, path);
    } else if (payload.hook_event_name === 'Stop') {
      const systemMessage = summary(turnId, dir, path);
      if (systemMessage) process.stdout.write(`${JSON.stringify({ systemMessage })}\n`);
    }
  }
} catch {
  // Not worth an error in the Codex window.
}
