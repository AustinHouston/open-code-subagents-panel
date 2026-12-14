import { describe, expect, it } from 'vitest'
import type { SessionMessageInfo } from '@opencode/client'
import { activityFromMessages, currentExecution, failureFromMessages } from '../src/core/activity'

const user = (text = 'go') => ({ type: 'user', text, time: { created: 0 } }) as unknown as SessionMessageInfo
const tool = (status: string) => ({ type: 'tool', id: status, name: 'bash', state: { status }, time: { created: 0 } })
const assistant = (extra: Record<string, unknown> = {}, ...content: unknown[]) =>
  ({ type: 'assistant', content, time: { created: 0, completed: 1 }, ...extra }) as unknown as SessionMessageInfo
const idle = (outcome: string, message?: string) =>
  ({
    type: 'idle',
    outcome,
    time: { created: 0 },
    ...(message ? { error: { type: 'error', message } } : {}),
  }) as unknown as SessionMessageInfo

describe('currentExecution', () => {
  it('keeps the messages after the last user message', () => {
    const a = assistant()
    const b = assistant()
    expect(currentExecution([user(), a, user(), b])).toEqual([b])
  })

  it('keeps everything when there is no user message', () => {
    const list = [assistant(), assistant()]
    expect(currentExecution(list)).toEqual(list)
  })
})

describe('activityFromMessages', () => {
  it('counts completed steps and called tools of the current execution', () => {
    const messages = [
      user(),
      assistant({}, tool('completed')),
      user(),
      assistant({}, tool('completed'), tool('error'), tool('streaming')),
      assistant({}, tool('running')),
      assistant({ time: { created: 0 } }),
    ]
    expect(activityFromMessages(messages)).toEqual({ steps: 2, tools: 3 })
  })

  it('does not count failed steps and reports the failure', () => {
    const messages = [
      user(),
      assistant({}),
      assistant({ error: { type: 'api', message: 'overloaded' } }),
      idle('failed', 'Provider overloaded'),
    ]
    expect(activityFromMessages(messages)).toEqual({ steps: 1, tools: 0, error: 'Provider overloaded' })
  })

  it('tolerates messages without time or content', () => {
    const messages = [{ type: 'assistant' } as unknown as SessionMessageInfo]
    expect(activityFromMessages(messages)).toEqual({ steps: 0, tools: 0 })
  })
})

describe('failureFromMessages', () => {
  it('uses the failed idle error', () => {
    expect(failureFromMessages([user(), assistant(), idle('failed', 'boom')])).toBe('boom')
  })

  it('falls back to the last assistant or compaction error when the idle carries none', () => {
    const failedStep = assistant({ error: { type: 'api', message: 'bad gateway' } })
    expect(failureFromMessages([user(), failedStep, idle('failed')])).toBe('bad gateway')
    const compaction = { type: 'compaction', status: 'failed', error: { type: 'e', message: 'too long' } }
    expect(failureFromMessages([user(), compaction as unknown as SessionMessageInfo, idle('failed')])).toBe('too long')
  })

  it('uses the last assistant error while no idle message exists', () => {
    expect(failureFromMessages([user(), assistant({ error: { type: 'api', message: 'timeout' } })])).toBe('timeout')
  })

  it('returns undefined when the execution did not fail', () => {
    const failedStep = assistant({ error: { type: 'api', message: 'retried' } })
    expect(failureFromMessages([user(), failedStep, idle('succeeded')])).toBeUndefined()
    expect(failureFromMessages([user(), idle('interrupted')])).toBeUndefined()
    expect(failureFromMessages([])).toBeUndefined()
  })

  it('ignores failures from earlier executions', () => {
    expect(failureFromMessages([user(), idle('failed', 'old'), user(), assistant()])).toBeUndefined()
  })
})
