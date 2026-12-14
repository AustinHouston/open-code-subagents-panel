import { describe, expect, it, vi } from 'vitest'
import { loadPendingInput, type PendingInputSource } from '../src/core/pending'
import { initialMonitorState, seedPendingInput } from '../src/core/reducer'

type Request = { id: string; sessionID: string }

const source = (permissions: Record<string, Request[]>, forms: Record<string, Request[]>, failing: string[] = []) => {
  const sync = (id: string) => (failing.includes(id) ? Promise.reject(new Error('offline')) : Promise.resolve())
  const data = {
    session: {
      permission: { sync: vi.fn(sync), list: vi.fn((id: string) => permissions[id]) },
      form: { sync: vi.fn(sync), list: vi.fn((id: string) => forms[id]) },
    },
  } satisfies PendingInputSource
  return data
}

describe('loadPendingInput', () => {
  it('syncs and reads pending permissions and forms per session', async () => {
    const data = source(
      { s1: [{ id: 'p1', sessionID: 's1' }], s2: [] },
      { s1: [], s2: [{ id: 'f1', sessionID: 's2' }, { id: 'f2', sessionID: 's2' }] },
    )
    const pending = await loadPendingInput(data, ['s1', 's2'])
    expect(pending).toEqual({
      sessions: ['s1', 's2'],
      permissions: { p1: 's1' },
      forms: { f1: 's2', f2: 's2' },
    })
    expect(data.session.permission.sync).toHaveBeenCalledWith('s1')
    expect(data.session.form.sync).toHaveBeenCalledWith('s2')
  })

  it('leaves out sessions whose requests fail to load or are not in the store', async () => {
    const data = source({ s1: [{ id: 'p1', sessionID: 's1' }], s3: [] }, { s1: [] }, ['s1'])
    const pending = await loadPendingInput(data, ['s1', 's2', 's3'])
    expect(pending).toEqual({ sessions: [], permissions: {}, forms: {} })
  })

  it('never rejects when the store lacks the permission or form API', async () => {
    const pending = await loadPendingInput({ session: {} } as unknown as PendingInputSource, ['s1'])
    expect(pending).toEqual({ sessions: [], permissions: {}, forms: {} })
  })

  it('returns nothing once aborted', async () => {
    const controller = new AbortController()
    const data = source({ s1: [{ id: 'p1', sessionID: 's1' }] }, { s1: [] })
    const promise = loadPendingInput(data, ['s1'], controller.signal)
    controller.abort()
    expect(await promise).toEqual({ sessions: [], permissions: {}, forms: {} })
  })

  it('feeds seedPendingInput so a request raised before mount shows as needs input', async () => {
    const data = source({ s1: [{ id: 'p1', sessionID: 's1' }] }, { s1: [] })
    const state = seedPendingInput(initialMonitorState(), await loadPendingInput(data, ['s1']))
    expect(state.runs.s1?.needsInput).toBe('permission')
  })
})
