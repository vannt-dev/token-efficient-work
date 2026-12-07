import type { AgentInfo } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

const BAND = {
  plugin: 'token-efficient-work-band',
  component: 'AbovePrompt',
  requestId: 'above-prompt',
  props: {
    hasSurvey: false,
    isWorking: false,
    maxRows: 4,
    bodyColumns: 160,
    scroll: { offset: 0, bodyRows: 4 },
    view: {},
  },
} as const

const usage = (usd: number) => ({
  value: { startedAt: 0, context: { window: 200_000, tokens: 50_000, percent: 25 }, rateLimits: [], cost: { usd } },
})

test('the band counts a repeated read and a read after an edit', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  let costUsd = 1
  on('command.register', () => ({ value: { command: 'tew-band' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => usage(costUsd))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('tool.call', () => ({ result: {} }))
  on('turn.complete', () => ({ text: '' }))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.prompt.submit({ text: 'fix the typo' })
  await $.tool.call({ tool: 'Grep', pattern: 'recieve' })
  await $.tool.call({ tool: 'Read', file_path: 'C:\\repo\\mailer.py', offset: 10, limit: 5 })
  await $.tool.call({ tool: 'Read', file_path: 'C:/repo/mailer.py' })
  await $.tool.call({ tool: 'Edit', file_path: 'C:/repo/mailer.py', old_string: 'recieve', new_string: 'receive' })
  await $.tool.call({ tool: 'Read', file_path: 'C:/repo/mailer.py' })
  costUsd = 1.25
  await $.turn.complete({
    answer: 'Fixed.',
    durationMs: 4_000,
    isAborted: false,
    turnId: 't1',
    reason: 'answer',
    usage: { model: 'm', input_tokens: 100, output_tokens: 1_500, cache_read_input_tokens: 900, cache_creation_input_tokens: 0 },
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const row = await ui.find({ type: 'Text', text: /^tew/ })
  expect(row?.text).toBe(
    'tew · task $0.25 · 1.5k out · 5 tools · 3 reads (2 whole) · 1 repeated · 1 after an edit · session $1.25',
  )
  await ui.press({ key: 'hide' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')
  await ui.unmount()
})

const agent = (over: Partial<AgentInfo>): AgentInfo => ({
  id: 'agent',
  tokenCount: 0,
  description: 'task',
  type: 'general-purpose',
  status: 'running',
  kind: 'local_agent',
  taskStatus: 'running',
  label: 'task',
  startTime: 0,
  cwd: '/',
  tokenSamples: [],
  hasRow: true,
  ...over,
})

test('the band shows a line per subagent of the task, and none without them', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  let agents: AgentInfo[] = [
    agent({ id: 'old', description: 'earlier task', status: 'completed', taskStatus: 'completed', tokenCount: 9 }),
  ]
  on('command.register', () => ({ value: { command: 'tew-band' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => usage(1))
  on('agent.list', () => ({ value: agents }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.prompt.submit({ text: 'look around' })
  let ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await ui.findAll({ type: 'Text', text: /^↳/ })).toHaveLength(0)
  await ui.unmount()

  agents = [
    ...agents,
    agent({
      id: 'a1',
      type: 'Explore',
      description: 'find the routes',
      model: 'claude-haiku-4-5-20251001',
      contextWindowSize: 200_000,
      tokenCount: 12_000,
      cost: { usd: 0.04 },
      startTime: 2,
    }),
    agent({
      id: 'a2',
      description: 'review the diff',
      model: 'claude-opus-5-5',
      contextWindowSize: 1_000_000,
      tokenCount: 310_000,
      cost: { usd: 0.62 },
      status: 'completed',
      taskStatus: 'completed',
      startTime: 1,
    }),
    agent({ id: 'mate', kind: 'in_process_teammate', type: 'teammate', tokenCount: 5 }),
  ]
  await $.session.measure({
    context: { window: 200_000, tokens: 50_000, percent: 25 },
    rateLimits: [],
    cost: { usd: 1.5 },
    changed: ['cost'],
  })

  ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const rows = await ui.findAll({ type: 'Text', text: /^↳/ })
  expect(rows.map(row => row.text)).toEqual([
    '↳ Explore · find the routes · haiku-4-5 · ctx 12.0k (6%) · $0.04 · running',
    '↳ general-purpose · review the diff · opus-5-5 · ctx 310.0k (31%) · $0.62 · done',
  ])
  await ui.unmount()
})

test('nothing is drawn before the first task', async ($, on) => {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')
  await ui.unmount()
})
