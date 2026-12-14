import { describe, expect, it } from 'vitest'
import type { JobSubagent, OpenCodeEvent } from '@opencode/client'
import { emptyRun, initialMonitorState, lifecycleOf, reduceMonitor, seedPendingInput, seedRunActivity } from '../src/core/reducer'
import type { MonitorState, PlanSnapshot, RunState } from '../src/core/types'

const event = (type: string, data: unknown, created = 100) => ({ type, data, created }) as unknown as OpenCodeEvent
const runState = (extra: Partial<RunState> = {}): RunState => ({ ...emptyRun(), ...extra })
const plan = (title: string): PlanSnapshot => ({ items: [{ title, status: 'pending' }], source: 'subagent_plan' })
const job = (id: string, childSessionID: string, extra: Partial<JobSubagent> = {}): JobSubagent =>
  ({
    kind: 'subagent',
    id,
    sessionID: 'root',
    status: 'running',
    time: { started: 5 },
    childSessionID,
    agent: 'agent',
    description: '',
    ...extra,
  }) as JobSubagent

const withRun = (sessionID: string, run: RunState, extra: Partial<MonitorState> = {}): MonitorState => ({
  ...initialMonitorState(),
  ...extra,
  runs: { [sessionID]: run },
})

describe('initial state', () => {
  it('creates empty runs and an empty monitor', () => {
    expect(emptyRun()).toEqual({ lifecycle: 'unknown', steps: 0, tools: 0, modelActive: false })
    expect(initialMonitorState()).toEqual({ jobs: {}, runs: {}, plans: {}, toolNames: {}, permissions: {}, forms: {} })
  })
})

describe('execution lifecycle', () => {
  it('starts a fresh running run and clears that session plan', () => {
    const state = withRun('s1', runState({ lifecycle: 'failed', steps: 4, tools: 2 }), {
      plans: { s1: plan('old'), s2: plan('keep') },
    })
    const next = reduceMonitor(state, event('session.execution.started', { sessionID: 's1' }, 10))
    expect(next.runs.s1).toEqual({ lifecycle: 'running', startedAt: 10, steps: 0, tools: 0, modelActive: false })
    expect(next.plans.s1).toBeUndefined()
    expect(next.plans.s2).toBe(state.plans.s2)
  })

  it('marks success and clears transient activity', () => {
    const state = withRun(
      's1',
      runState({
        lifecycle: 'running',
        startedAt: 1,
        steps: 2,
        tools: 3,
        modelActive: true,
        currentTool: 'bash',
        currentToolID: 't1',
        needsInput: 'permission',
      }),
    )
    const next = reduceMonitor(state, event('session.execution.succeeded', { sessionID: 's1' }, 20))
    expect(next.runs.s1).toEqual({
      lifecycle: 'succeeded',
      startedAt: 1,
      endedAt: 20,
      steps: 2,
      tools: 3,
      modelActive: false,
      currentTool: undefined,
      currentToolID: undefined,
      needsInput: undefined,
    })
  })

  it('marks failure with an error message', () => {
    const next = reduceMonitor(
      withRun('s1', runState({ lifecycle: 'running', modelActive: true })),
      event('session.execution.failed', { sessionID: 's1', error: { type: 'error', message: 'boom' } }, 30),
    )
    expect(next.runs.s1).toMatchObject({ lifecycle: 'failed', endedAt: 30, modelActive: false, error: 'boom' })
  })

  it('leaves the error undefined when the payload has no message', () => {
    const next = reduceMonitor(
      withRun('s1', runState({ lifecycle: 'running' })),
      event('session.execution.failed', { sessionID: 's1', error: { type: 'error' } }),
    )
    expect(next.runs.s1?.error).toBeUndefined()
  })

  it('marks interruption and clears needs-input', () => {
    const next = reduceMonitor(
      withRun('s1', runState({ lifecycle: 'running', needsInput: 'form', currentTool: 'bash', currentToolID: 't' })),
      event('session.execution.interrupted', { sessionID: 's1' }, 40),
    )
    expect(next.runs.s1).toMatchObject({
      lifecycle: 'interrupted',
      endedAt: 40,
      modelActive: false,
      currentTool: undefined,
      currentToolID: undefined,
      needsInput: undefined,
    })
  })
})

describe('session status', () => {
  it('records retry status and attempt', () => {
    const next = reduceMonitor(
      initialMonitorState(),
      event('session.status', { sessionID: 's1', status: { type: 'retry', attempt: 2, message: 'wait', next: 0 } }),
    )
    expect(next.runs.s1).toMatchObject({ lifecycle: 'retrying', retryAttempt: 2, retryReason: 'wait' })
  })

  it('keeps the previous retry reason when the status message is blank', () => {
    const next = reduceMonitor(
      withRun('s1', runState({ lifecycle: 'retrying', retryAttempt: 1, retryReason: 'rate limited' })),
      event('session.status', { sessionID: 's1', status: { type: 'retry', attempt: 2, message: '  ', next: 0 } }),
    )
    expect(next.runs.s1).toMatchObject({ retryAttempt: 2, retryReason: 'rate limited' })
  })

  it('moves an unknown session to running on busy', () => {
    const next = reduceMonitor(
      initialMonitorState(),
      event('session.status', { sessionID: 's1', status: { type: 'busy' } }),
    )
    expect(next.runs.s1?.lifecycle).toBe('running')
  })

  it('keeps retrying while busy', () => {
    const next = reduceMonitor(
      withRun('s1', runState({ lifecycle: 'retrying', retryAttempt: 3 })),
      event('session.status', { sessionID: 's1', status: { type: 'busy' } }),
    )
    expect(next.runs.s1).toMatchObject({ lifecycle: 'retrying', retryAttempt: 3 })
  })

  it.each(['succeeded', 'failed', 'interrupted'] as const)('reopens a %s run on busy', (lifecycle) => {
    const next = reduceMonitor(
      withRun('s1', runState({ lifecycle, endedAt: 10 })),
      event('session.status', { sessionID: 's1', status: { type: 'busy' } }),
    )
    expect(next.runs.s1).toMatchObject({ lifecycle: 'running', endedAt: undefined })
  })

  it.each(['running', 'retrying', 'starting'] as const)('goes idle from %s', (lifecycle) => {
    const next = reduceMonitor(
      withRun('s1', runState({ lifecycle, modelActive: true })),
      event('session.status', { sessionID: 's1', status: { type: 'idle' } }),
    )
    expect(next.runs.s1).toMatchObject({ lifecycle: 'idle', modelActive: false })
  })

  it('does not change a terminal run on idle', () => {
    const current = runState({ lifecycle: 'succeeded', endedAt: 10 })
    const next = reduceMonitor(
      withRun('s1', current),
      event('session.status', { sessionID: 's1', status: { type: 'idle' } }),
    )
    expect(next.runs.s1).toEqual(current)
  })

  it('records a scheduled retry and its reason without marking a failure', () => {
    const next = reduceMonitor(
      withRun('s1', runState({ lifecycle: 'running' })),
      event(
        'session.retry.scheduled',
        { sessionID: 's1', attempt: 4, at: 0, error: { type: 'error', message: 'rate limited' } },
        50,
      ),
    )
    expect(next.runs.s1).toMatchObject({ lifecycle: 'retrying', retryAttempt: 4, retryReason: 'rate limited' })
    expect(next.runs.s1?.error).toBeUndefined()
  })

  it('returns to running and clears retry details when a step ends after a retry', () => {
    const next = reduceMonitor(
      withRun('s1', runState({ lifecycle: 'retrying', retryAttempt: 2, retryReason: 'overloaded', steps: 1 })),
      event('session.step.ended', { sessionID: 's1' }),
    )
    expect(next.runs.s1).toMatchObject({ lifecycle: 'running', steps: 2 })
    expect(next.runs.s1?.retryAttempt).toBeUndefined()
    expect(next.runs.s1?.retryReason).toBeUndefined()
  })
})

describe('steps and tools', () => {
  it('tracks model activity and counts completed steps', () => {
    let state = reduceMonitor(initialMonitorState(), event('session.step.started', { sessionID: 's1' }))
    expect(state.runs.s1).toMatchObject({ modelActive: true, steps: 0 })
    state = reduceMonitor(state, event('session.step.ended', { sessionID: 's1' }))
    expect(state.runs.s1).toMatchObject({ modelActive: false, steps: 1 })
    state = reduceMonitor(state, event('session.step.started', { sessionID: 's1' }))
    state = reduceMonitor(state, event('session.step.ended', { sessionID: 's1' }))
    expect(state.runs.s1).toMatchObject({ modelActive: false, steps: 2 })
  })

  it('tracks the current tool and joins its name to success', () => {
    let state = reduceMonitor(
      initialMonitorState(),
      event('session.tool.input.started', { sessionID: 's1', id: 'tool-1', name: 'subagent_plan' }),
    )
    expect(state.runs.s1).toMatchObject({ currentTool: 'subagent_plan', currentToolID: 'tool-1' })
    expect(state.toolNames).toEqual({ 'tool-1': 'subagent_plan' })

    state = reduceMonitor(state, event('session.tool.called', { sessionID: 's1', id: 'tool-1' }))
    expect(state.runs.s1?.tools).toBe(1)

    state = reduceMonitor(
      state,
      event('session.tool.success', {
        sessionID: 's1',
        id: 'tool-1',
        metadata: { subagentPlan: { items: [{ title: 'From tool', status: 'in_progress' }] } },
      }),
    )
    expect(state.runs.s1).toMatchObject({ currentTool: undefined, currentToolID: undefined })
    expect(state.toolNames).toEqual({})
    expect(state.plans.s1).toEqual({
      items: [{ title: 'From tool', status: 'in_progress' }],
      source: 'subagent_plan',
    })
  })

  it('leaves the current tool alone when a different tool finishes', () => {
    let state = reduceMonitor(
      initialMonitorState(),
      event('session.tool.input.started', { sessionID: 's1', id: 'tool-1', name: 'bash' }),
    )
    state = reduceMonitor(
      state,
      event('session.tool.success', { sessionID: 's1', id: 'tool-2', metadata: { todos: [] } }),
    )
    expect(state.runs.s1).toMatchObject({ currentTool: 'bash', currentToolID: 'tool-1' })
  })

  it('updates plans from tool progress metadata', () => {
    const state = reduceMonitor(
      withRun('s1', runState({ lifecycle: 'running', steps: 1 })),
      event('session.tool.progress', {
        sessionID: 's1',
        id: 'tool-1',
        metadata: { subagentPlan: { items: [{ title: 'Progress', status: 'pending' }], updatedAt: 9 } },
      }),
    )
    expect(state.runs.s1).toMatchObject({ lifecycle: 'running', steps: 1 })
    expect(state.plans.s1).toEqual({
      items: [{ title: 'Progress', status: 'pending' }],
      source: 'subagent_plan',
      updatedAt: 9,
    })
  })

  it('keeps an existing plan when progress has no plan', () => {
    const state = withRun('s1', runState(), { plans: { s1: plan('Keep') } })
    const next = reduceMonitor(
      state,
      event('session.tool.progress', { sessionID: 's1', id: 'tool-1', metadata: { other: true } }),
    )
    expect(next.plans.s1).toBe(state.plans.s1)
  })

  it('reads todowrite plans from success metadata using the joined name', () => {
    let state = reduceMonitor(
      initialMonitorState(),
      event('session.tool.input.started', { sessionID: 's1', id: 'tool-1', name: 'todowrite' }),
    )
    state = reduceMonitor(
      state,
      event('session.tool.success', {
        sessionID: 's1',
        id: 'tool-1',
        metadata: { todos: [{ content: 'Todo item', status: 'pending' }] },
      }),
    )
    expect(state.plans.s1).toEqual({ items: [{ title: 'Todo item', status: 'pending' }], source: 'todowrite' })
  })

  it('clears current tool and forgets the name on failure', () => {
    let state = reduceMonitor(
      initialMonitorState(),
      event('session.tool.input.started', { sessionID: 's1', id: 'tool-1', name: 'bash' }),
    )
    state = reduceMonitor(state, event('session.tool.failed', { sessionID: 's1', id: 'tool-1' }))
    expect(state.runs.s1).toMatchObject({ currentTool: undefined, currentToolID: undefined })
    expect(state.toolNames).toEqual({})
  })
})

describe('needs input', () => {
  it('marks permission requests and clears them on reply', () => {
    let state = reduceMonitor(
      initialMonitorState(),
      event('permission.asked', { id: 'p1', sessionID: 's1', action: 'bash', resources: [] }),
    )
    expect(state.runs.s1?.needsInput).toBe('permission')
    expect(state.permissions).toEqual({ p1: 's1' })

    state = reduceMonitor(state, event('permission.replied', { requestID: 'p1', sessionID: 's1', reply: 'once' }))
    expect(state.runs.s1?.needsInput).toBeUndefined()
    expect(state.permissions).toEqual({})
  })

  it('ignores replies for unknown permission requests', () => {
    const state = withRun('s1', runState({ needsInput: 'permission' }))
    expect(reduceMonitor(state, event('permission.replied', { requestID: 'missing', sessionID: 's1' }))).toBe(state)
  })

  it('marks forms and clears them on reply or cancellation', () => {
    let state = reduceMonitor(
      initialMonitorState(),
      event('form.created', { form: { id: 'f1', sessionID: 's1', title: 'Question', fields: [] } }),
    )
    expect(state.runs.s1?.needsInput).toBe('form')
    expect(state.forms).toEqual({ f1: 's1' })

    state = reduceMonitor(state, event('form.replied', { id: 'f1', sessionID: 's1', answer: {} }))
    expect(state.runs.s1?.needsInput).toBeUndefined()
    expect(state.forms).toEqual({})

    state = reduceMonitor(
      state,
      event('form.created', { form: { id: 'f2', sessionID: 's1', title: 'Question', fields: [] } }),
    )
    state = reduceMonitor(state, event('form.cancelled', { id: 'f2', sessionID: 's1' }))
    expect(state.runs.s1?.needsInput).toBeUndefined()
    expect(state.forms).toEqual({})
  })

  it('ignores replies for unknown forms', () => {
    const state = withRun('s1', runState({ needsInput: 'form' }))
    expect(reduceMonitor(state, event('form.replied', { id: 'missing', sessionID: 's1', answer: {} }))).toBe(state)
  })

  it('keeps needs-input while another request is still pending', () => {
    let state = reduceMonitor(
      initialMonitorState(),
      event('permission.asked', { id: 'p1', sessionID: 's1', action: 'bash', resources: [] }),
    )
    state = reduceMonitor(
      state,
      event('form.created', { form: { id: 'f1', sessionID: 's1', title: 'Question', fields: [] } }),
    )
    state = reduceMonitor(state, event('permission.replied', { requestID: 'p1', sessionID: 's1', reply: 'once' }))
    expect(state.runs.s1?.needsInput).toBe('form')
    state = reduceMonitor(state, event('form.replied', { id: 'f1', sessionID: 's1', answer: {} }))
    expect(state.runs.s1?.needsInput).toBeUndefined()
  })

  it('does not recreate a deleted session when a late reply arrives', () => {
    let state = reduceMonitor(
      initialMonitorState(),
      event('permission.asked', { id: 'p1', sessionID: 's1', action: 'bash', resources: [] }),
    )
    state = reduceMonitor(state, event('session.deleted', { sessionID: 's1' }))
    const next = reduceMonitor(state, event('permission.replied', { requestID: 'p1', sessionID: 's1', reply: 'once' }))
    expect(next).toBe(state)
    expect(next.runs.s1).toBeUndefined()
  })

  it('does not create a phantom run from tool progress', () => {
    const state = reduceMonitor(
      initialMonitorState(),
      event('session.tool.progress', {
        sessionID: 's1',
        id: 'tool-1',
        metadata: { subagentPlan: { items: [{ title: 'Plan', status: 'pending' }] } },
      }),
    )
    expect(state.runs.s1).toBeUndefined()
    expect(state.plans.s1?.items[0]?.title).toBe('Plan')
  })
})

describe('jobs', () => {
  it('ignores non-subagent job updates', () => {
    const state = initialMonitorState()
    expect(reduceMonitor(state, event('experimental.job.updated', { info: { kind: 'shell', id: 'j' } }))).toBe(state)
  })

  it('records a running job and starts a run when none exists', () => {
    const info = job('j1', 'c1', { time: { started: 12 } })
    const next = reduceMonitor(initialMonitorState(), event('experimental.job.updated', { info }))
    expect(next.jobs.c1).toBe(info)
    expect(next.runs.c1).toEqual({ ...emptyRun(), lifecycle: 'starting', startedAt: 12 })
  })

  it('does not reset an existing run when a running job arrives', () => {
    const current = runState({ lifecycle: 'running', steps: 2 })
    const next = reduceMonitor(
      withRun('c1', current),
      event('experimental.job.updated', { info: job('j1', 'c1') }),
    )
    expect(next.jobs.c1).toBeDefined()
    expect(next.runs.c1).toBe(current)
  })

  it('records non-running jobs without creating runs', () => {
    const info = job('j1', 'c1', { status: 'completed', time: { started: 1, completed: 2 } })
    const next = reduceMonitor(initialMonitorState(), event('experimental.job.updated', { info }))
    expect(next.jobs.c1).toBe(info)
    expect(next.runs.c1).toBeUndefined()
  })
})

describe('session deletion', () => {
  it('removes jobs, runs and plans for the deleted session only', () => {
    const state: MonitorState = {
      ...initialMonitorState(),
      jobs: { s1: job('j1', 's1'), s2: job('j2', 's2') },
      runs: { s1: runState(), s2: runState() },
      plans: { s1: plan('one'), s2: plan('two') },
    }
    const next = reduceMonitor(state, event('session.deleted', { sessionID: 's1' }))
    expect(next.jobs).toEqual({ s2: state.jobs.s2 })
    expect(next.runs).toEqual({ s2: state.runs.s2 })
    expect(next.plans).toEqual({ s2: state.plans.s2 })
  })
})

describe('state cleanup', () => {
  it('clears pending input mappings when execution finishes', () => {
    let state = reduceMonitor(
      initialMonitorState(),
      event('permission.asked', { sessionID: 's1', id: 'permission-1' }),
    )
    expect(state.permissions).toEqual({ 'permission-1': 's1' })
    state = reduceMonitor(state, event('session.execution.succeeded', { sessionID: 's1' }))
    expect(state.permissions).toEqual({})
    expect(state.runs.s1?.needsInput).toBeUndefined()
  })

  it('recovers a plan from tool success metadata without input.started', () => {
    const state = reduceMonitor(
      withRun('s1', runState({ lifecycle: 'running' })),
      event('session.tool.success', {
        sessionID: 's1',
        id: 'tool-1',
        metadata: { subagentPlan: { items: [{ title: 'Recovered', status: 'in_progress' }] } },
      }),
    )
    expect(state.plans.s1?.items[0]?.title).toBe('Recovered')
  })

  it('clears a plan when a plan tool reports an empty snapshot', () => {
    let state = withRun('s1', runState({ lifecycle: 'running' }), { plans: { s1: plan('old') } })
    state = reduceMonitor(
      state,
      event('session.tool.input.started', { sessionID: 's1', id: 'tool-1', name: 'todowrite' }),
    )
    state = reduceMonitor(
      state,
      event('session.tool.success', { sessionID: 's1', id: 'tool-1', metadata: { todos: [] } }),
    )
    expect(state.plans.s1).toBeUndefined()
  })
})

describe('unknown events', () => {
  it('returns the same state', () => {
    const state = initialMonitorState()
    expect(reduceMonitor(state, event('something.else', { sessionID: 's1' }))).toBe(state)
  })
})

describe('lifecycleOf', () => {
  it('prefers needs-input and retry while running', () => {
    expect(lifecycleOf({ running: true, run: runState({ needsInput: 'permission', lifecycle: 'retrying' }) })).toBe(
      'needsInput',
    )
    expect(lifecycleOf({ running: true, run: runState({ lifecycle: 'retrying' }) })).toBe('retrying')
    expect(lifecycleOf({ running: true, run: runState({ lifecycle: 'running' }) })).toBe('running')
    expect(lifecycleOf({ running: true })).toBe('running')
  })

  it('keeps needs-input visible even when the session is not running', () => {
    expect(lifecycleOf({ running: false, run: runState({ needsInput: 'permission' }) })).toBe('needsInput')
  })

  it('uses terminal run state before job status and outcome', () => {
    expect(
      lifecycleOf({
        running: false,
        run: runState({ lifecycle: 'failed' }),
        job: job('j', 'c', { status: 'completed' }),
        outcome: 'succeeded',
      }),
    ).toBe('failed')
  })

  it('maps job status to lifecycle', () => {
    expect(lifecycleOf({ running: false, job: job('j', 'c', { status: 'completed' }) })).toBe('succeeded')
    expect(lifecycleOf({ running: false, job: job('j', 'c', { status: 'error' }) })).toBe('failed')
    expect(lifecycleOf({ running: false, job: job('j', 'c', { status: 'cancelled' }) })).toBe('interrupted')
  })

  it('falls back to outcome, then run lifecycle, then idle', () => {
    expect(lifecycleOf({ running: false, outcome: 'interrupted' })).toBe('interrupted')
    expect(lifecycleOf({ running: false, run: runState({ lifecycle: 'starting' }) })).toBe('starting')
    expect(lifecycleOf({ running: false, run: runState({ lifecycle: 'needsInput' }) })).toBe('needsInput')
    expect(lifecycleOf({ running: false, run: runState({ lifecycle: 'retrying' }) })).toBe('retrying')
    expect(lifecycleOf({ running: false, run: runState({ lifecycle: 'running' }) })).toBe('idle')
    expect(lifecycleOf({ running: false })).toBe('idle')
  })
})
describe('seedPendingInput', () => {
  it('marks sessions with pending permissions or forms as needing input, like live events', () => {
    const next = seedPendingInput(initialMonitorState(), {
      sessions: ['s1', 's2', 's3'],
      permissions: { p1: 's1' },
      forms: { f1: 's2' },
    })
    expect(next.permissions).toEqual({ p1: 's1' })
    expect(next.forms).toEqual({ f1: 's2' })
    expect(next.runs.s1?.needsInput).toBe('permission')
    expect(next.runs.s2?.needsInput).toBe('form')
    expect(next.runs.s3).toBeUndefined()
    expect(lifecycleOf({ running: true, run: next.runs.s1 })).toBe('needsInput')
    expect(lifecycleOf({ running: false, run: next.runs.s2 })).toBe('needsInput')
  })

  it('matches the state the live permission.asked event produces', () => {
    const live = reduceMonitor(initialMonitorState(), event('permission.asked', { id: 'p1', sessionID: 's1' }))
    const seeded = seedPendingInput(initialMonitorState(), { sessions: ['s1'], permissions: { p1: 's1' }, forms: {} })
    expect(seeded).toEqual(live)
  })

  it('prefers permission when a session has both kinds pending', () => {
    const next = seedPendingInput(initialMonitorState(), {
      sessions: ['s1'],
      permissions: { p1: 's1' },
      forms: { f1: 's1' },
    })
    expect(next.runs.s1?.needsInput).toBe('permission')
  })

  it('replaces stale requests for loaded sessions and clears their needs-input', () => {
    const state = withRun('s1', runState({ lifecycle: 'running', needsInput: 'permission' }), {
      permissions: { old: 's1', other: 's2' },
      forms: { f2: 's2' },
    })
    const next = seedPendingInput(state, { sessions: ['s1'], permissions: {}, forms: {} })
    expect(next.permissions).toEqual({ other: 's2' })
    expect(next.forms).toEqual({ f2: 's2' })
    expect(next.runs.s1).toMatchObject({ lifecycle: 'running', needsInput: undefined })
  })

  it('keeps sessions that failed to load untouched and ignores entries for them', () => {
    const state = withRun('s2', runState({ needsInput: 'form' }), { forms: { f2: 's2' } })
    const next = seedPendingInput(state, { sessions: ['s1'], permissions: { stray: 's2' }, forms: {} })
    expect(next.forms).toEqual({ f2: 's2' })
    expect(next.permissions).toEqual({})
    expect(next.runs.s2?.needsInput).toBe('form')
  })

  it('returns the same state when nothing was loaded', () => {
    const state = initialMonitorState()
    expect(seedPendingInput(state, { sessions: [], permissions: { p1: 's1' }, forms: {} })).toBe(state)
  })

  it('lets a later reply clear seeded input', () => {
    const seeded = seedPendingInput(initialMonitorState(), { sessions: ['s1'], permissions: { p1: 's1' }, forms: {} })
    const next = reduceMonitor(seeded, event('permission.replied', { requestID: 'p1', sessionID: 's1' }))
    expect(next.runs.s1?.needsInput).toBeUndefined()
    expect(next.permissions).toEqual({})
  })
})

describe('seedRunActivity', () => {
  it('creates a run with derived counts and the failure reason', () => {
    const next = seedRunActivity(initialMonitorState(), 's1', { steps: 3, tools: 5, error: 'boom' })
    expect(next.runs.s1).toEqual({ ...emptyRun(), steps: 3, tools: 5, error: 'boom' })
    expect(lifecycleOf({ running: false, run: next.runs.s1 })).toBe('idle')
  })

  it('never lowers live counts and keeps a live error', () => {
    const state = withRun('s1', runState({ lifecycle: 'failed', steps: 6, tools: 1, error: 'live' }))
    const next = seedRunActivity(state, 's1', { steps: 2, tools: 4, error: 'transcript' })
    expect(next.runs.s1).toMatchObject({ lifecycle: 'failed', steps: 6, tools: 4, error: 'live' })
  })

  it('returns the same state when nothing changes', () => {
    const empty = initialMonitorState()
    expect(seedRunActivity(empty, 's1', { steps: 0, tools: 0 })).toBe(empty)
    const state = withRun('s1', runState({ steps: 2, tools: 2 }))
    expect(seedRunActivity(state, 's1', { steps: 1, tools: 2 })).toBe(state)
  })
})
