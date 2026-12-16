import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { RULE_PATH, render } from '../scripts/build-cursor-rules.mjs';

// .cursor/rules/token-efficient-work-skill.mdc is generated from SKILL.md. These checks keep the
// committed copy in step: a SKILL.md edit without a rebuild fails the --check run below.
const root = fileURLToPath(new URL('..', import.meta.url));
const script = join(root, 'scripts', 'build-cursor-rules.mjs');
const read = (...parts) => readFileSync(join(root, ...parts), 'utf8').replace(/\r\n/g, '\n');
const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });

const skill = read('skills', 'token-efficient-work', 'SKILL.md');
const [, front, body] = skill.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
const description = front.match(/^description: (.+)$/m)[1];

test('render keeps the description, leaves globs empty and does not always apply', () => {
  const mdc = render(skill);
  const [, mdcFront] = mdc.match(/^---\n([\s\S]*?)\n---\n/);
  assert.deepEqual(mdcFront.split('\n'), [`description: ${description}`, 'globs:', 'alwaysApply: false']);
});

test('render carries the SKILL.md body unchanged after a generated-file note', () => {
  const mdc = render(skill);
  assert.ok(mdc.endsWith(body), 'body differs from SKILL.md');
  assert.match(mdc, /<!-- Generated from skills\/token-efficient-work\/SKILL\.md/);
});

test('render quotes a description that YAML would misread', () => {
  const mdc = render('---\nname: x\ndescription: Use when: reading # files\n---\n\nbody\n');
  assert.match(mdc, /^---\ndescription: "Use when: reading # files"\n/);
});

test('render refuses a SKILL.md without frontmatter or description', () => {
  assert.throws(() => render('# no frontmatter\n'), /frontmatter/);
  assert.throws(() => render('---\nname: x\n---\n\nbody\n'), /description/);
});

test('the committed rule matches SKILL.md (--check passes)', () => {
  const result = run('--check');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(read('.cursor', 'rules', 'token-efficient-work-skill.mdc'), render(skill));
});

test('--check fails after a SKILL.md edit that was not rebuilt, and a build fixes it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tew-cursor-'));
  try {
    cpSync(join(root, 'skills'), join(dir, 'skills'), { recursive: true });
    cpSync(join(root, '.cursor'), join(dir, '.cursor'), { recursive: true });
    const copy = join(dir, 'skills', 'token-efficient-work', 'SKILL.md');
    writeFileSync(copy, `${readFileSync(copy, 'utf8')}\nOne more line.\n`);

    const stale = run('--check', '--root', dir);
    assert.equal(stale.status, 1);
    assert.match(stale.stderr, /out of date/);

    assert.equal(run('--root', dir).status, 0);
    assert.equal(run('--check', '--root', dir).status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('--check fails when the rule file is missing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tew-cursor-'));
  try {
    cpSync(join(root, 'skills'), join(dir, 'skills'), { recursive: true });
    const result = run('--check', '--root', dir);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /missing/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the full-skill rule does not take the file name the project installer writes', () => {
  assert.notEqual(RULE_PATH.at(-1), 'token-efficient-work.mdc');
  assert.match(readFileSync(join(root, 'install-project.sh'), 'utf8'), /\.cursor\/rules\/token-efficient-work\.mdc/);
});
