import { describe, expect, it } from 'vitest'
import type { SessionMessageInfo } from '@opencode/client'
import {
  extractDelegatedPrompt,
  extractPlanFromMessages,
  parsePlanItems,
  planFromMetadata,
  planFromTool,
  planProgress,
} from '../src/core/plan'
import type { PlanSnapshot } from '../src/core/types'

const snapshot = (items: PlanSnapshot['items'], source: PlanSnapshot['source'] = 'subagent_plan'): PlanSnapshot => ({ items, source })

const user = (text: string) => ({ type: 'user', text }) as unknown as SessionMessageInfo
const assistant = (...content: unknown[]) => ({ type: 'assistant', content }) as unknown as SessionMessageInfo
const toolPart = (name: string, state: unknown) => ({ type: 'tool', name, state })
const completed = (name: string, metadata?: unknown, input?: unknown) =>
  toolPart(name, { status: 'completed', input: input ?? {}, content: [], ...(metadata === undefined ? {} : { metadata }) })

describe('parsePlanItems', () => {
  it('accepts a bare array or an object with an items array', () => {
    const items = [
      { title: '  First  ', status: 'pending' },
      { title: 'Second', status: 'in_progress' },
    ]
    expect(parsePlanItems(items)).toEqual([
      { title: 'First', status: 'pending' },
      { title: 'Second', status: 'in_progress' },
    ])
    expect(parsePlanItems({ items })).toEqual(parsePlanItems(items))
  })

  it('accepts todowrite content as the title', () => {
    expect(parsePlanItems([{ content: '  From todo  ', status: 'completed' }])).toEqual([
      { title: 'From todo', status: 'completed' },
    ])
  })

  it('drops malformed entries and unknown statuses', () => {
    expect(
      parsePlanItems([
        null,
        'nope',
        {},
        { title: '   ', status: 'pending' },
        { title: 'Missing status' },
        { title: 'Bad status', status: 'done' },
        { title: 'Numeric status', status: 1 },
        { title: 'Keep me', status: 'cancelled' },
      ]),
    ).toEqual([{ title: 'Keep me', status: 'cancelled' }])
  })

  it('truncates long titles and returns empty for non-list input', () => {
    expect(parsePlanItems([{ title: 'x'.repeat(200), status: 'pending' }])[0]?.title).toHaveLength(160)
    expect(parsePlanItems(undefined)).toEqual([])
    expect(parsePlanItems(null)).toEqual([])
    expect(parsePlanItems('items')).toEqual([])
    expect(parsePlanItems({})).toEqual([])
    expect(parsePlanItems({ items: 'nope' })).toEqual([])
  })
})

describe('planFromMetadata', () => {
  it('reads subagent_plan metadata', () => {
    expect(
      planFromMetadata({ subagentPlan: { items: [{ title: '  A  ', status: 'pending' }], updatedAt: 123 } }),
    ).toEqual({ items: [{ title: 'A', status: 'pending' }], source: 'subagent_plan', updatedAt: 123 })
  })

  it('leaves updatedAt undefined when it is not numeric', () => {
    const plan = planFromMetadata({ subagentPlan: { items: [{ title: 'A', status: 'pending' }], updatedAt: 'soon' } })
    expect(plan?.updatedAt).toBeUndefined()
    expect(plan?.source).toBe('subagent_plan')
  })

  it('rejects missing, malformed or empty plans', () => {
    expect(planFromMetadata(undefined)).toBeUndefined()
    expect(planFromMetadata(null)).toBeUndefined()
    expect(planFromMetadata('nope')).toBeUndefined()
    expect(planFromMetadata({})).toBeUndefined()
    expect(planFromMetadata({ subagentPlan: null })).toBeUndefined()
    expect(planFromMetadata({ subagentPlan: {} })).toBeUndefined()
    expect(planFromMetadata({ subagentPlan: { items: [] } })).toBeUndefined()
    expect(planFromMetadata({ subagentPlan: { items: [{ title: 'bad', status: 'nope' }] } })).toBeUndefined()
  })
})

describe('planFromTool', () => {
  const inputPlan = { items: [{ title: 'From input', status: 'pending' }] }
  const metaPlan = { subagentPlan: { items: [{ title: 'From metadata', status: 'in_progress' }], updatedAt: 7 } }

  it('prefers subagent_plan metadata over input', () => {
    expect(planFromTool('subagent_plan', metaPlan, inputPlan)).toEqual({
      items: [{ title: 'From metadata', status: 'in_progress' }],
      source: 'subagent_plan',
      updatedAt: 7,
    })
  })

  it('falls back to subagent_plan input', () => {
    expect(planFromTool('subagent_plan', undefined, inputPlan)).toEqual({
      items: [{ title: 'From input', status: 'pending' }],
      source: 'subagent_plan',
    })
    expect(planFromTool('subagent_plan', { subagentPlan: { items: [] } }, inputPlan)?.items).toEqual([
      { title: 'From input', status: 'pending' },
    ])
    expect(planFromTool('subagent_plan', {}, { items: [] })).toBeUndefined()
  })

  it('reads todowrite metadata first and input second', () => {
    expect(planFromTool('todowrite', { todos: [{ content: 'Meta todo', status: 'pending' }] }, inputPlan)).toEqual({
      items: [{ title: 'Meta todo', status: 'pending' }],
      source: 'todowrite',
    })
    expect(planFromTool('todowrite', undefined, { todos: [{ content: 'Input todo', status: 'pending' }] })).toEqual({
      items: [{ title: 'Input todo', status: 'pending' }],
      source: 'todowrite',
    })
  })

  it('uses an explicitly empty metadata todo list instead of falling back', () => {
    expect(planFromTool('todowrite', { todos: [] }, { todos: [{ content: 'Stale', status: 'pending' }] })).toBeUndefined()
  })

  it('ignores other tools', () => {
    expect(planFromTool('bash', metaPlan, inputPlan)).toBeUndefined()
    expect(planFromTool(undefined, metaPlan, inputPlan)).toBeUndefined()
  })
})

describe('extractPlanFromMessages', () => {
  it('returns undefined when there are no completed plan tools', () => {
    expect(extractPlanFromMessages([])).toBeUndefined()
    expect(
      extractPlanFromMessages([
        user('hello'),
        assistant({ type: 'text', text: 'working' }),
        assistant(toolPart('subagent_plan', { status: 'running', input: { items: [{ title: 'A', status: 'pending' }] } })),
        assistant(toolPart('subagent_plan', { status: 'error', input: { items: [{ title: 'A', status: 'pending' }] } })),
      ]),
    ).toBeUndefined()
  })

  it('reads plans from completed tool metadata and input after the latest user message', () => {
    const messages = [
      user('old turn'),
      assistant(completed('subagent_plan', undefined, { items: [{ title: 'Old', status: 'completed' }] })),
      user('current turn'),
      assistant(completed('subagent_plan', { subagentPlan: { items: [{ title: 'Meta', status: 'pending' }], updatedAt: 1 } })),
      assistant(completed('subagent_plan', undefined, { items: [{ title: 'Input', status: 'in_progress' }] })),
    ]
    expect(extractPlanFromMessages(messages)).toEqual({
      items: [{ title: 'Input', status: 'in_progress' }],
      source: 'subagent_plan',
    })
  })

  it('does not resurrect a plan from before the latest user message', () => {
    const messages = [
      user('old turn'),
      assistant(completed('subagent_plan', undefined, { items: [{ title: 'Old', status: 'in_progress' }] })),
      user('new turn'),
      assistant({ type: 'text', text: 'No plan yet' }),
    ]
    expect(extractPlanFromMessages(messages)).toBeUndefined()
  })

  it('keeps the latest valid plan and ignores later non-plan tools', () => {
    const messages = [
      user('do work'),
      assistant(
        completed('subagent_plan', { subagentPlan: { items: [{ title: 'One', status: 'completed' }] } }),
        completed('bash', { output: 'ok' }),
      ),
      assistant(completed('todowrite', { todos: [{ content: 'Two', status: 'in_progress' }] })),
      assistant(completed('bash', { output: 'done' })),
    ]
    expect(extractPlanFromMessages(messages)).toEqual({
      items: [{ title: 'Two', status: 'in_progress' }],
      source: 'todowrite',
    })
  })

  it('clears the previous plan when todowrite writes an explicitly empty list', () => {
    const messages = [
      user('do work'),
      assistant(completed('subagent_plan', undefined, { items: [{ title: 'Old', status: 'in_progress' }] })),
      assistant(
        completed('todowrite', { todos: [] }, { todos: [{ content: 'Stale input', status: 'pending' }] }),
      ),
    ]
    expect(extractPlanFromMessages(messages)).toBeUndefined()
  })

  it('clears the previous plan when subagent_plan writes an explicitly empty snapshot', () => {
    const messages = [
      user('do work'),
      assistant(completed('todowrite', { todos: [{ content: 'Old', status: 'in_progress' }] })),
      assistant(completed('subagent_plan', { subagentPlan: { items: [] } }, { items: [] })),
    ]
    expect(extractPlanFromMessages(messages)).toBeUndefined()
  })
})

describe('planProgress', () => {
  it('returns undefined without an active plan', () => {
    expect(planProgress(undefined)).toBeUndefined()
    expect(planProgress(snapshot([]))).toBeUndefined()
    expect(planProgress(snapshot([{ title: 'Gone', status: 'cancelled' }]))).toBeUndefined()
  })

  it('excludes cancelled items from totals, counts them separately and finds the current item', () => {
    const progress = planProgress(
      snapshot([
        { title: 'Done', status: 'completed' },
        { title: 'Now', status: 'in_progress' },
        { title: 'Later', status: 'pending' },
        { title: 'Skipped', status: 'cancelled' },
      ]),
    )
    expect(progress).toStrictEqual({ completed: 1, total: 3, cancelled: 1, current: 'Now', fraction: 1 / 3 })
  })

  it('reports no current item when nothing is in progress', () => {
    const progress = planProgress(
      snapshot([
        { title: 'Done', status: 'completed' },
        { title: 'Also done', status: 'completed' },
      ]),
    )
    expect(progress).toStrictEqual({ completed: 2, total: 2, cancelled: 0, current: undefined, fraction: 1 })
  })

  it('uses the first in-progress item and reports zero progress', () => {
    const progress = planProgress(
      snapshot([
        { title: 'First', status: 'in_progress' },
        { title: 'Second', status: 'in_progress' },
      ]),
    )
    expect(progress).toStrictEqual({ completed: 0, total: 2, cancelled: 0, current: 'First', fraction: 0 })
  })
})

describe('extractDelegatedPrompt', () => {
  const prefix = 'You are a subagent spawned by another session.'

  it('returns the first user message without the subagent prefix', () => {
    expect(extractDelegatedPrompt([user(`${prefix}\nDo the work`), user('Later')])).toBe('Do the work')
    expect(extractDelegatedPrompt([user(`  ${prefix}\nIndented`)])).toBe('Indented')
  })

  it('returns ordinary prompts unchanged', () => {
    expect(extractDelegatedPrompt([user('  Ordinary prompt  ')])).toBe('Ordinary prompt')
  })

  it('returns undefined without a non-empty user message', () => {
    expect(extractDelegatedPrompt([])).toBeUndefined()
    expect(extractDelegatedPrompt([assistant({ type: 'text', text: 'Hi' })])).toBeUndefined()
    expect(extractDelegatedPrompt([user('   ')])).toBeUndefined()
  })
})