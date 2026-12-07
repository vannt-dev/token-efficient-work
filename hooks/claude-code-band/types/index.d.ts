export type Counts = {
  toolCalls: number
  reads: number
  wholeReads: number
  repeatReads: number
  readsAfterEdit: number
  inputTokens: number
  cachedTokens: number
  outputTokens: number
}

export type Task = Counts & {
  isRunning: boolean
  startedAt: number
  durationMs: number
  startCostUsd: number
  costUsd: number
}

export type Session = Counts & {
  tasks: number
  costUsd: number
  contextPercent: number | null
}

/** One subagent of the current task, as the band shows it. */
export type Subagent = {
  id: string
  type: string
  description: string
  model: string | null
  tokens: number
  contextPercent: number | null
  costUsd: number | null
  state: 'running' | 'done' | 'failed' | 'stopped'
  startTime: number
}

declare module 'claude-code' {
  interface PluginState {
    'token-efficient-work-band': {
      task: Shaped<Task | null>
      session: Shaped<Session>
      isHidden: boolean
      isDetailed: boolean
      subagents: Shaped<Subagent[]>
    }
  }
}
