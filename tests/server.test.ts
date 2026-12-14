import { afterEach, describe, expect, it, vi } from 'vitest'
import plugin from '../src/index'

const instruction = [
  'This task is tracked by the subagents panel. You MUST call the subagent_plan tool before any other tool.',
  'Create 1-7 concrete plan items, then send the full updated list whenever an item changes state.',
  'Keep exactly one item in_progress when possible. Mark items completed only when their work is actually done.',
  'Use cancelled for work that is no longer needed. Do not report a percentage.',
].join(' ')

type ToolInfo = {
  name: string
  description: string
  input: any
  options?: unknown
  execute: (input: any, context: { progress: ReturnType<typeof vi.fn> }) => Promise<any>
}

function setupContext(
  options: Record<string, unknown> = {},
  agents: Array<{ id: string; permissions?: unknown[] }> = [{ id: 'explore' }, { id: 'build' }],
) {
  const tools: ToolInfo[] = []
  const hooks: Record<string, (event: any) => Promise<void> | void> = {}
  const editor = { add: vi.fn((tool: ToolInfo) => tools.push(tool)) }
  const transform = vi.fn(async (callback: (editor: any) => void) => {
    callback(editor)
    return { dispose: vi.fn() }
  })
  const hook = vi.fn(async (name: string, callback: (event: any) => Promise<void> | void) => {
    hooks[name] = callback
    return { dispose: vi.fn() }
  })
  const agentUpdates: Array<{ id: string; draft: any }> = []
  const agentEditor = {
    list: vi.fn(() => agents),
    update: vi.fn((id: string, update: (draft: any) => void) => {
      const agent = agents.find((item) => item.id === id)
      const draft = { ...agent, permissions: [...(agent?.permissions ?? [])] }
      update(draft)
      agentUpdates.push({ id, draft })
    }),
  }
  const agentTransform = vi.fn(async (callback: (editor: any) => void) => {
    callback(agentEditor)
    return { dispose: vi.fn() }
  })
  const ctx = { options, tool: { transform, hook }, agent: { transform: agentTransform } } as any
  return { ctx, tools, hooks, transform, hook, agentEditor, agentTransform, agentUpdates }
}

async function setupTool(options: Record<string, unknown> = {}) {
  const context = setupContext(options)
  await plugin.setup(context.ctx)
  expect(context.tools).toHaveLength(1)
  return { ...context, tool: context.tools[0]! }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('plugin setup', () => {
  it('registers nothing when reportPlans is false', async () => {
    const { ctx, transform, hook, agentTransform } = setupContext({ reportPlans: false })
    await plugin.setup(ctx)
    expect(transform).not.toHaveBeenCalled()
    expect(hook).not.toHaveBeenCalled()
    expect(agentTransform).not.toHaveBeenCalled()
  })

  it('registers the plan tool and execute.before hook by default', async () => {
    const { ctx, tools, hooks, transform, hook, agentTransform } = setupContext()
    await plugin.setup(ctx)
    expect(transform).toHaveBeenCalledTimes(1)
    expect(hook).toHaveBeenCalledWith('execute.before', expect.any(Function))
    expect(agentTransform).toHaveBeenCalledTimes(1)
    expect(tools.map((tool) => tool.name)).toEqual(['subagent_plan'])
    expect(tools[0]?.options).toEqual({ codemode: false })
    expect(hooks['execute.before']).toBeTypeOf('function')
  })

  it('allows subagent_plan for every agent without dropping existing permissions', async () => {
    const existing = { action: 'bash', resource: '*', effect: 'deny' }
    const { ctx, agentEditor, agentUpdates } = setupContext({}, [
      { id: 'explore', permissions: [existing] },
      { id: 'build' },
    ])
    await plugin.setup(ctx)

    expect(agentEditor.list).toHaveBeenCalledTimes(1)
    expect(agentEditor.update.mock.calls.map(([id]) => id)).toEqual(['explore', 'build'])
    expect(agentUpdates.map(({ id }) => id)).toEqual(['explore', 'build'])
    for (const { draft } of agentUpdates) {
      expect(draft.permissions).toContainEqual({ action: 'subagent_plan', resource: '*', effect: 'allow' })
    }
    expect(agentUpdates[0]?.draft.permissions).toContainEqual(existing)
  })

  it('exposes a schema that requires 1-12 titled, status-bearing items', async () => {
    const { tool } = await setupTool()
    expect(tool.input).toMatchObject({
      type: 'object',
      required: ['items'],
      additionalProperties: false,
      properties: {
        items: {
          type: 'array',
          minItems: 1,
          maxItems: 12,
          items: {
            type: 'object',
            required: ['title', 'status'],
            additionalProperties: false,
            properties: {
              title: { type: 'string', minLength: 1, maxLength: 160 },
              status: { type: 'string', enum: ['pending', 'in_progress', 'completed', 'cancelled'] },
            },
          },
        },
      },
    })
  })
})

describe('subagent_plan tool', () => {
  it('cleans input, emits progress and returns a summary with metadata', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1234)
    const { tool } = await setupTool()
    const progress = vi.fn().mockResolvedValue(undefined)

    const result = await tool.execute(
      {
        items: [
          { title: '  Done  ', status: 'completed' },
          { title: 'Now', status: 'in_progress' },
          { title: 'Skipped', status: 'cancelled' },
          { title: '', status: 'pending' },
          { title: 'Bad status', status: 'done' },
        ],
      },
      { progress },
    )

    const expectedPlan = {
      items: [
        { title: 'Done', status: 'completed' },
        { title: 'Now', status: 'in_progress' },
        { title: 'Skipped', status: 'cancelled' },
      ],
      updatedAt: 1234,
    }
    expect(progress).toHaveBeenCalledWith({ subagentPlan: expectedPlan })
    expect(result).toEqual({ content: 'Plan: 1/2 completed. Now: Now', metadata: { subagentPlan: expectedPlan } })
  })

  it('truncates long titles and omits the current clause when nothing is in progress', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1)
    const { tool } = await setupTool()
    const result = await tool.execute(
      { items: [{ title: 'x'.repeat(200), status: 'pending' }] },
      { progress: vi.fn() },
    )
    expect(result.metadata.subagentPlan.items[0].title).toHaveLength(160)
    expect(result.content).toBe('Plan: 0/1 completed')
  })

  it.each([null, undefined, {}, { items: 'nope' }, { items: [] }, { items: [{ title: ' ', status: 'pending' }] }])(
    'rejects invalid input %j without emitting progress',
    async (input) => {
      const { tool } = await setupTool()
      const progress = vi.fn()
      const result = await tool.execute(input, { progress })
      expect(result).toEqual({ content: 'No valid plan items supplied.' })
      expect(progress).not.toHaveBeenCalled()
    },
  )
})

describe('execute.before hook', () => {
  async function beforeHook() {
    const context = setupContext()
    await plugin.setup(context.ctx)
    return context.hooks['execute.before']!
  }

  it('appends the plan instruction to a subagent tool prompt', async () => {
    const before = await beforeHook()
    const event = { tool: 'subagent', input: { prompt: 'Do the work', other: 1 } }
    await before(event)
    expect(event.input).toEqual({ prompt: `Do the work\n\n${instruction}`, other: 1 })
  })

  it('does not append twice', async () => {
    const before = await beforeHook()
    const event = { tool: 'subagent', input: { prompt: 'Do the work' } }
    await before(event)
    const once = event.input.prompt
    await before(event)
    expect(event.input.prompt).toBe(once)
    expect(event.input.prompt.match(/subagent_plan/g)).toHaveLength(1)
  })

  it('appends the instruction when a prompt only mentions subagent_plan', async () => {
    const before = await beforeHook()
    const event = { tool: 'subagent', input: { prompt: 'Please call subagent_plan first' } }
    await before(event)
    expect(event.input.prompt).toBe(`Please call subagent_plan first\n\n${instruction}`)
  })

  it('skips prompts that already contain the plan instruction', async () => {
    const before = await beforeHook()
    const prompt = `Do the work\n\n${instruction}`
    const event = { tool: 'subagent', input: { prompt } }
    await before(event)
    expect(event.input.prompt).toBe(prompt)
  })

  it('leaves non-subagent tools untouched', async () => {
    const before = await beforeHook()
    const event = { tool: 'bash', input: { prompt: 'Do the work' } }
    await before(event)
    expect(event.input).toEqual({ prompt: 'Do the work' })
  })

  it('ignores missing or malformed input', async () => {
    const before = await beforeHook()
    for (const input of [undefined, null, 'text', {}, { prompt: 1 }, { prompt: null }]) {
      const event = { tool: 'subagent', input }
      await before(event)
      expect(event.input).toBe(input)
    }
  })
})