import { describe, expect, it } from 'vitest'
import type { SessionMessageInfo } from '@opencode/client'
import {
  changeBucket,
  changeSignature,
  compareRows,
  displayAgent,
  failureReason,
  isHideableFinished,
  isMeaningfulChange,
  lifecycleAnnouncement,
  lifecycleDescriptions,
  lifecycleGroup,
  lifecycleLabels,
  retryReason,
  rowComparator,
  shouldShowRow,
  statusLabel,
  type SortableRow,
} from '../src/core/rows'
import type { Lifecycle } from '../src/core/types'

const lifecycles: Lifecycle[] = [
  'starting',
  'running',
  'retrying',
  'needsInput',
  'idle',
  'succeeded',
  'failed',
  'interrupted',
  'unknown',
]

describe('labels', () => {
  it('labels every lifecycle, with idle as Waiting and interrupted as Cancelled', () => {
    for (const lifecycle of lifecycles) {
      expect(lifecycleLabels[lifecycle]).toBeTruthy()
      expect(lifecycleDescriptions[lifecycle]).toBeTruthy()
    }
    expect(lifecycleLabels.idle).toBe('Waiting')
    expect(lifecycleLabels.interrupted).toBe('Cancelled')
    expect(lifecycleLabels.unknown).toBe('Unknown')
    expect(lifecycleLabels.succeeded).toBe('Done')
  })

  it('makes needs-input and retry labels specific', () => {
    expect(statusLabel('needsInput', { needsInput: 'permission' })).toBe('Needs permission')
    expect(statusLabel('needsInput', { needsInput: 'form' })).toBe('Needs answer')
    expect(statusLabel('needsInput')).toBe('Needs input')
    expect(statusLabel('retrying', { retryAttempt: 2 })).toBe('Retry 2')
    expect(statusLabel('retrying', {})).toBe('Retrying')
    expect(statusLabel('running', { retryAttempt: 2, needsInput: 'form' })).toBe('Running')
    expect(statusLabel('idle')).toBe('Waiting')
  })

  it('capitalises agent names for sentences', () => {
    expect(displayAgent('general')).toBe('General')
    expect(displayAgent(' explore ')).toBe('Explore')
    expect(displayAgent('')).toBe('Agent')
  })
})

describe('failure and retry reasons', () => {
  const failedTranscript = [
    { type: 'user', text: 'go' },
    { type: 'idle', outcome: 'failed', error: { type: 'api', message: 'Quota exceeded\nstack' } },
  ] as unknown as SessionMessageInfo[]

  it('prefers the live error as a single line', () => {
    expect(failureReason({ error: '  Boom\n  at line 3' }, failedTranscript)).toBe('Boom')
  })

  it('falls back to the transcript after a refresh', () => {
    expect(failureReason({}, failedTranscript)).toBe('Quota exceeded')
    expect(failureReason(undefined, failedTranscript)).toBe('Quota exceeded')
  })

  it('returns undefined without any reason and caps the length', () => {
    expect(failureReason({})).toBeUndefined()
    expect(failureReason({ error: '   ' }, [])).toBeUndefined()
    expect(failureReason({ error: 'x'.repeat(300) }, undefined, 20)).toHaveLength(20)
  })

  it('reads the retry reason as one line', () => {
    expect(retryReason({ retryReason: 'Rate limited\nretry in 5s' })).toBe('Rate limited')
    expect(retryReason({})).toBeUndefined()
    expect(retryReason(undefined)).toBeUndefined()
  })
})

describe('change signature', () => {
  const row = (lifecycle: Lifecycle, completed?: number, goal = 'Draft plan') => ({
    lifecycle,
    goal,
    progress: completed === undefined ? undefined : { completed },
  })

  it('buckets running, retrying, starting, idle and unknown together', () => {
    expect(new Set(['starting', 'running', 'retrying', 'idle', 'unknown'].map((l) => changeBucket(l as Lifecycle)))).toEqual(
      new Set(['open']),
    )
    expect(changeSignature(row('running', 1))).toBe(changeSignature(row('retrying', 1)))
    expect(changeSignature(row('starting'))).toBe(changeSignature(row('running', 0)))
  })

  it('ignores tool, plan timestamp, token, step and tool counts', () => {
    const base = { ...row('running', 1), run: { currentTool: 'bash', steps: 1, tools: 1 }, tokens: 10 }
    const busier = { ...row('running', 1), run: { currentTool: 'read', steps: 9, tools: 9 }, tokens: 99999 }
    expect(changeSignature(base)).toBe(changeSignature(busier))
  })

  it('changes with lifecycle bucket, completed count and goal', () => {
    const base = changeSignature(row('running', 1))
    expect(changeSignature(row('needsInput', 1))).not.toBe(base)
    expect(changeSignature(row('running', 2))).not.toBe(base)
    expect(changeSignature(row('running', 1, 'Other goal'))).not.toBe(base)
  })

  it('treats moves into notable states, goal and completed changes as meaningful', () => {
    const running = changeSignature(row('running', 1))
    for (const lifecycle of ['needsInput', 'failed', 'succeeded', 'interrupted'] as const) {
      expect(isMeaningfulChange(running, changeSignature(row(lifecycle, 1)))).toBe(true)
    }
    expect(isMeaningfulChange(running, changeSignature(row('running', 2)))).toBe(true)
    expect(isMeaningfulChange(running, changeSignature(row('running', 1, 'New goal')))).toBe(true)
    expect(isMeaningfulChange(changeSignature(row('needsInput', 1)), changeSignature(row('failed', 1)))).toBe(true)
  })

  it('does not treat churn or leaving a notable state as meaningful', () => {
    const running = changeSignature(row('running', 1))
    expect(isMeaningfulChange(running, running)).toBe(false)
    expect(isMeaningfulChange(running, changeSignature(row('retrying', 1)))).toBe(false)
    expect(isMeaningfulChange(changeSignature(row('needsInput', 1)), running)).toBe(false)
    expect(isMeaningfulChange(changeSignature(row('succeeded', 1)), changeSignature(row('idle', 1)))).toBe(false)
  })

  it('treats an unreadable previous signature as a baseline', () => {
    const next = changeSignature(row('failed', 1))
    expect(isMeaningfulChange('running|Draft plan|1/2/|bash', next)).toBe(false)
    expect(isMeaningfulChange('[1,2]', next)).toBe(false)
    expect(isMeaningfulChange('{"a":1}', next)).toBe(false)
  })
})

describe('lifecycleAnnouncement', () => {
  const row = (lifecycle: Lifecycle, run: { needsInput?: 'permission' | 'form'; error?: string } = {}) => ({
    agent: 'general',
    goal: 'Draft migration plan',
    lifecycle,
    run,
  })

  it('announces needs-input with its kind', () => {
    expect(lifecycleAnnouncement('running', row('needsInput', { needsInput: 'permission' }))).toBe(
      'General · Draft migration plan needs input: permission',
    )
    expect(lifecycleAnnouncement('running', row('needsInput', { needsInput: 'form' }))).toBe(
      'General · Draft migration plan needs input: form',
    )
    expect(lifecycleAnnouncement('running', row('needsInput'))).toBe('General · Draft migration plan needs input')
  })

  it('announces failure with a one-line reason when known', () => {
    expect(lifecycleAnnouncement('running', row('failed', { error: 'Rate limited\ntrace' }))).toBe(
      'General · Draft migration plan failed: Rate limited',
    )
    expect(lifecycleAnnouncement('running', row('failed'), 'From transcript')).toBe(
      'General · Draft migration plan failed: From transcript',
    )
    expect(lifecycleAnnouncement('running', row('failed'))).toBe('General · Draft migration plan failed')
  })

  it('announces done and cancelled', () => {
    expect(lifecycleAnnouncement('running', row('succeeded'))).toBe('General · Draft migration plan is done')
    expect(lifecycleAnnouncement('needsInput', row('interrupted'))).toBe('General · Draft migration plan was cancelled')
  })

  it('stays silent on first sight, no change and routine transitions', () => {
    expect(lifecycleAnnouncement(undefined, row('failed'))).toBeUndefined()
    expect(lifecycleAnnouncement('failed', row('failed'))).toBeUndefined()
    expect(lifecycleAnnouncement('running', row('retrying'))).toBeUndefined()
    expect(lifecycleAnnouncement('needsInput', row('running'))).toBeUndefined()
    expect(lifecycleAnnouncement('running', row('idle'))).toBeUndefined()
    expect(lifecycleAnnouncement('starting', row('running'))).toBeUndefined()
  })
})

describe('row ordering', () => {
  const row = (id: string, lifecycle: Lifecycle, startedAt?: number, created = 0): SortableRow => ({
    id,
    lifecycle,
    startedAt,
    session: { time: { created } },
  })

  it('groups needs-input, failed, active, waiting, done, cancelled', () => {
    expect(lifecycles.map((lifecycle) => [lifecycle, lifecycleGroup(lifecycle)])).toEqual([
      ['starting', 2],
      ['running', 2],
      ['retrying', 2],
      ['needsInput', 0],
      ['idle', 3],
      ['succeeded', 4],
      ['failed', 1],
      ['interrupted', 5],
      ['unknown', 6],
    ])
    const rows = [
      row('done', 'succeeded', 1),
      row('cancel', 'interrupted', 1),
      row('wait', 'idle', 1),
      row('run', 'running', 1),
      row('fail', 'failed', 1),
      row('ask', 'needsInput', 1),
    ]
    expect(rows.sort(compareRows).map((r) => r.id)).toEqual(['ask', 'fail', 'run', 'wait', 'done', 'cancel'])
  })

  it('keeps running, retrying and starting in start order', () => {
    const rows = [row('c', 'retrying', 30), row('a', 'starting', 10), row('b', 'running', 20)]
    expect(rows.sort(compareRows).map((r) => r.id)).toEqual(['a', 'b', 'c'])
  })

  it('falls back to created time, then ID, and puts unknown starts last', () => {
    const rows = [row('z', 'running', undefined, 1), row('y', 'running', 5, 9), row('b', 'running', 5, 3), row('a', 'running', 5, 3)]
    expect(rows.sort(compareRows).map((r) => r.id)).toEqual(['a', 'b', 'y', 'z'])
  })

  it('does not depend on update time', () => {
    const a = { ...row('a', 'running', 1), session: { time: { created: 0, updated: 1 } } }
    const b = { ...row('b', 'running', 2), session: { time: { created: 0, updated: 999 } } }
    expect([b, a].sort(compareRows).map((r) => r.id)).toEqual(['a', 'b'])
  })

  it('puts unseen failures first inside the failed group only', () => {
    const unseen = new Set(['late-fail', 'late-run'])
    const compare = rowComparator((id) => unseen.has(id))
    const rows = [
      row('early-fail', 'failed', 1),
      row('late-fail', 'failed', 9),
      row('early-run', 'running', 1),
      row('late-run', 'running', 9),
    ]
    expect(rows.sort(compare).map((r) => r.id)).toEqual(['late-fail', 'early-fail', 'early-run', 'late-run'])
  })
})

describe('finished filter', () => {
  it('hides only succeeded rows', () => {
    expect(lifecycles.filter(isHideableFinished)).toEqual(['succeeded'])
    expect(shouldShowRow('succeeded', false)).toBe(false)
    expect(shouldShowRow('failed', false)).toBe(true)
    expect(shouldShowRow('interrupted', false)).toBe(true)
    expect(shouldShowRow('running', false)).toBe(true)
    expect(shouldShowRow('succeeded', true)).toBe(true)
  })
})
