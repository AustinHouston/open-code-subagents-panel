import { describe, expect, it } from 'vitest'
import { avatarKey } from '../src/core/avatars'
import { changeSignature } from '../src/core/rows'
import {
  acknowledgeAllSeen,
  acknowledgeSeen,
  observeSeen,
  pruneSeen,
  seenKey,
  seenMaxAgeMs,
  unseenKeys,
  type SeenEntry,
} from '../src/core/seen'
import type { Lifecycle } from '../src/core/types'

const sig = (lifecycle: Lifecycle, completed = 0, goal = 'Goal') => changeSignature({ lifecycle, goal, progress: { completed } })
const entry = (key: string, signature: string, unseen = false, at = 0): SeenEntry => ({ key, signature, unseen, at })

describe('seenKey', () => {
  it('uses the avatar key shape', () => {
    expect(seenKey('server', 'session')).toBe(avatarKey('server', 'session'))
  })
})

describe('observeSeen', () => {
  it('records new rows as a baseline without marking them unseen', () => {
    const result = observeSeen([], [{ key: 'a', signature: sig('running') }], 5)
    expect(result).toEqual({ entries: [entry('a', sig('running'), false, 5)], changed: true })
  })

  it('reports no change and does not mutate when signatures are the same', () => {
    const entries = [entry('a', sig('running'), false, 1)]
    const result = observeSeen(entries, [{ key: 'a', signature: sig('running') }], 9)
    expect(result.changed).toBe(false)
    expect(result.entries).toEqual(entries)
    expect(result.entries[0]).not.toBe(entries[0])
  })

  it('marks a meaningful change unseen, as after a remount', () => {
    const stored = [entry('a', sig('running'), false, 1)]
    const result = observeSeen(stored, [{ key: 'a', signature: sig('succeeded') }], 7)
    expect(result.entries).toEqual([entry('a', sig('succeeded'), true, 7)])
    expect(unseenKeys(result.entries)).toEqual(new Set(['a']))
  })

  it('tracks churn silently and keeps an earlier unseen change', () => {
    const quiet = observeSeen([entry('a', sig('needsInput'))], [{ key: 'a', signature: sig('running') }], 2)
    expect(quiet.entries[0]).toEqual(entry('a', sig('running'), false, 2))
    const sticky = observeSeen([entry('a', sig('needsInput'), true)], [{ key: 'a', signature: sig('running') }], 3)
    expect(sticky.entries[0]?.unseen).toBe(true)
  })

  it('flags needs-input again after it was answered and acknowledged', () => {
    let entries = observeSeen([], [{ key: 'a', signature: sig('running') }], 1).entries
    entries = observeSeen(entries, [{ key: 'a', signature: sig('needsInput') }], 2).entries
    entries = acknowledgeSeen(entries, 'a', sig('needsInput'), 3)
    entries = observeSeen(entries, [{ key: 'a', signature: sig('running') }], 4).entries
    expect(unseenKeys(entries).size).toBe(0)
    entries = observeSeen(entries, [{ key: 'a', signature: sig('needsInput') }], 5).entries
    expect(unseenKeys(entries)).toEqual(new Set(['a']))
  })
})

describe('acknowledge', () => {
  it('clears unseen and stores the acknowledged signature', () => {
    const entries = [entry('a', sig('running'), true, 1), entry('b', sig('failed'), true, 1)]
    expect(acknowledgeSeen(entries, 'a', sig('succeeded'), 4)).toEqual([
      entry('a', sig('succeeded'), false, 4),
      entry('b', sig('failed'), true, 1),
    ])
  })

  it('acknowledges every row and adds unknown ones', () => {
    const entries = [entry('a', sig('running'), true, 1)]
    const next = acknowledgeAllSeen(entries, [{ key: 'a', signature: sig('failed') }, { key: 'b', signature: sig('idle') }], 8)
    expect(next).toEqual([entry('a', sig('failed'), false, 8), entry('b', sig('idle'), false, 8)])
    expect(entries[0]?.unseen).toBe(true)
  })
})

describe('pruneSeen', () => {
  it('drops entries older than the max age unless their row is present', () => {
    const now = seenMaxAgeMs + 100
    const entries = [entry('old', 's', true, 0), entry('present', 's', false, 0), entry('fresh', 's', false, 100)]
    expect(pruneSeen(entries, now, { keep: ['present'] }).map((e) => e.key)).toEqual(['present', 'fresh'])
  })

  it('keeps the newest entries up to the limit, present rows first', () => {
    const entries = [entry('a', 's', false, 1), entry('b', 's', false, 4), entry('c', 's', false, 3), entry('d', 's', false, 2)]
    expect(pruneSeen(entries, 10, { maxEntries: 2 }).map((e) => e.key)).toEqual(['b', 'c'])
    expect(pruneSeen(entries, 10, { maxEntries: 2, keep: ['a'] }).map((e) => e.key)).toEqual(['a', 'b'])
    expect(pruneSeen(entries, 10, { maxEntries: 1, keep: ['a', 'd'] }).map((e) => e.key)).toEqual(['a', 'd'])
  })
})
