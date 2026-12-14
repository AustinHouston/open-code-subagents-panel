import { describe, expect, it } from 'vitest'
import { raccoons } from '../src/assets/raccoons'
import { affinityFor, assignAvatars, avatarFor, avatarKey, fallbackAvatar, hashString, isKnownAvatar } from '../src/core/avatars'

const ids = raccoons.map((raccoon) => raccoon.id)
const woodland = raccoons.filter((raccoon) => raccoon.group === 'woodland').map((raccoon) => raccoon.id)
const crew = raccoons.filter((raccoon) => raccoon.group === 'crew').map((raccoon) => raccoon.id)

describe('avatarKey', () => {
  it('combines server and session ids without collision-prone concatenation', () => {
    expect(avatarKey('server', 'session')).toBe('server\nsession')
    expect(avatarKey('a', 'bc')).not.toBe(avatarKey('ab', 'c'))
  })
})

describe('hashString', () => {
  it('is deterministic and returns an unsigned 32-bit integer', () => {
    expect(hashString('')).toBe(2166136261)
    expect(hashString('same')).toBe(hashString('same'))
    expect(hashString('a')).not.toBe(hashString('b'))
    const value = hashString('some key')
    expect(Number.isInteger(value)).toBe(true)
    expect(value).toBeGreaterThanOrEqual(0)
    expect(value).toBeLessThanOrEqual(0xffffffff)
  })
})

describe('fallbackAvatar', () => {
  it('deterministically picks a roster avatar', () => {
    expect(ids).toContain(fallbackAvatar('key'))
    expect(fallbackAvatar('key')).toBe(fallbackAvatar('key'))
    expect(fallbackAvatar('key')).toBe(ids[hashString('key') % ids.length])
  })
})

describe('assignAvatars', () => {
  it('keeps existing assignments stable and clones entries', () => {
    const existing = [
      { key: 'a', avatar: ids[1]! },
      { key: 'b', avatar: ids[3]! },
    ]
    const result = assignAvatars(['a', 'b'], existing, () => 0)
    expect(result.assignments).toEqual({ a: ids[1], b: ids[3] })
    expect(result.entries).toEqual(existing)
    expect(result.entries).not.toBe(existing)
    expect(result.entries[0]).not.toBe(existing[0])
    expect(existing).toEqual([
      { key: 'a', avatar: ids[1]! },
      { key: 'b', avatar: ids[3]! },
    ])
  })

  it('assigns each visible key a different avatar until the roster runs out, woodland trades first', () => {
    const keys = ids.map((_, index) => `key-${index}`)
    const result = assignAvatars(keys, [], () => 0)
    expect(result.entries.map((entry) => entry.avatar)).toEqual([...woodland, ...crew])
    expect(new Set(Object.values(result.assignments)).size).toBe(ids.length)
  })

  it('reuses the full roster once every avatar is taken', () => {
    const existing = ids.map((id, index) => ({ key: `key-${index}`, avatar: id }))
    const keys = [...existing.map((entry) => entry.key), 'extra']
    const result = assignAvatars(keys, existing, () => 0)
    expect(result.assignments.extra).toBe(ids[0])
    expect(result.entries).toHaveLength(ids.length + 1)
  })

  it('keeps entries for keys that are not currently visible', () => {
    const existing = [{ key: 'old', avatar: ids[0]! }]
    const result = assignAvatars(['a', 'b'], existing, () => 0)
    expect(result.entries).toContainEqual(existing[0]!)
    expect(new Set([result.assignments.a, result.assignments.b]).size).toBe(2)
  })

  it('does not hand a hidden entry\'s avatar to a new visible key', () => {
    const existing = [{ key: 'hidden', avatar: ids[0]! }]
    const result = assignAvatars(['new'], existing, () => 0)
    expect(result.assignments.new).not.toBe(ids[0])
  })

  it('treats an avatar id that is not in the roster as unassigned and reassigns it', () => {
    const existing = [
      { key: 'stale', avatar: 'retired-raccoon' },
      { key: 'kept', avatar: ids[0]! },
    ]
    const result = assignAvatars(['stale', 'kept'], existing, () => 0)
    expect(ids).toContain(result.assignments.stale)
    expect(result.assignments.stale).not.toBe(ids[0])
    expect(result.assignments.kept).toBe(ids[0])
    expect(result.entries.some((entry) => entry.avatar === 'retired-raccoon')).toBe(false)
    expect(result.entries.filter((entry) => entry.key === 'stale')).toHaveLength(1)
  })

  it('uses the random source to choose within the fallback pool', () => {
    expect(assignAvatars(['a'], [], () => 0.99).assignments.a).toBe(woodland[woodland.length - 1])
    expect(assignAvatars(['a'], [], () => 0.5).assignments.a).toBe(woodland[Math.floor(0.5 * woodland.length)])
  })

  it('picks a raccoon whose job fits the agent and the goal', () => {
    const hints = {
      a: { agent: 'explore', goal: 'Map the plugin API surface' },
      b: { agent: 'code-reviewer-strict-mode', goal: 'Review the diff for correctness bugs' },
      c: { agent: 'general', goal: 'Draft release notes from the merged pull requests' },
      d: { agent: 'build', goal: 'Run the linter and fix every warning' },
      e: { agent: 'general', goal: 'Add a retry to the upload client' },
      f: { agent: 'general', goal: 'Write tests for the token formatter' },
      g: { agent: 'plan', goal: 'Sketch the migration' },
    }
    const result = assignAvatars(Object.keys(hints), [], () => 0, hints)
    expect(result.assignments).toEqual({
      a: 'scout',
      b: 'reviewer',
      c: 'scribe',
      d: 'debugger',
      e: 'builder',
      f: 'tester',
      g: 'planner',
    })
  })

  it('lets a specific agent name outrank the goal, and the goal outrank a generic agent', () => {
    expect(affinityFor({ agent: 'explore', goal: 'Fix the docs' })[0]).toBe('scout')
    expect(affinityFor({ agent: 'general', goal: 'Debug the flaky upload' })[0]).toBe('debugger')
    expect(affinityFor({ agent: 'general', goal: 'Tidy things up' })).toEqual(['builder'])
    expect(affinityFor({ agent: 'docker-runner', goal: 'Update fixtures' })).toEqual([])
    expect(affinityFor({ agent: 'general', goal: 'Write tests for the parser' })[0]).toBe('tester')
    expect(affinityFor({ agent: 'general', goal: 'Write a short welcome page' })[0]).toBe('scribe')
    expect(affinityFor(undefined)).toEqual([])
  })

  it('moves to the next fitting raccoon, then to a woodland trade, when the fitting ones are taken', () => {
    const existing = [{ key: 'old', avatar: 'scout' }]
    const hints = { a: { agent: 'explore' }, b: { agent: 'explore' } }
    const result = assignAvatars(['a', 'b'], existing, () => 0, hints)
    expect(result.assignments.a).toBe('cartographer')
    expect(woodland).toContain(result.assignments.b)
  })

  it('never reshuffles a valid persisted raccoon, even when it does not fit', () => {
    const existing = [{ key: 'a', avatar: 'baker' }]
    const result = assignAvatars(['a'], existing, () => 0, { a: { agent: 'explore' } })
    expect(result.assignments.a).toBe('baker')
    expect(result.entries).toEqual(existing)
  })

  it('is stable: assigning again with the same entries changes nothing', () => {
    const hints = { a: { agent: 'explore' }, b: { goal: 'Review the patch' } }
    const first = assignAvatars(['a', 'b'], [], () => 0.3, hints)
    const second = assignAvatars(['a', 'b'], first.entries, () => 0.9, hints)
    expect(second.assignments).toEqual(first.assignments)
    expect(second.entries).toEqual(first.entries)
  })

  it('reuses a fitting raccoon once the whole roster is taken', () => {
    const existing = ids.map((id, index) => ({ key: `key-${index}`, avatar: id }))
    const result = assignAvatars(['extra'], existing, () => 0, { extra: { agent: 'tester' } })
    expect(result.assignments.extra).toBe('tester')
  })
})

describe('avatarFor', () => {
  it('returns a stored avatar or falls back to the deterministic one', () => {
    const entries = [{ key: 'a', avatar: ids[2]! }]
    expect(avatarFor('a', entries)).toBe(ids[2])
    expect(avatarFor('missing', entries)).toBe(fallbackAvatar('missing'))
  })

  it('falls back when the stored avatar is not in the roster', () => {
    expect(isKnownAvatar(ids[0]!)).toBe(true)
    expect(isKnownAvatar('retired-raccoon')).toBe(false)
    expect(avatarFor('a', [{ key: 'a', avatar: 'retired-raccoon' }])).toBe(fallbackAvatar('a'))
  })
})