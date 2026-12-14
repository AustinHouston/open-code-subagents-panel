import { describe, expect, it, vi } from 'vitest'
import type { JobInfo, JobSubagent, OpenCodeClient, SessionInfo } from '@opencode/client'
import type { Data } from '@opencode/client/solid'
import { belongsToTree, discoverChildren, discoverJobs, goalOf, isSubagentJob, jobRecord } from '../src/core/discovery'

const session = (id: string, extra: Partial<SessionInfo> = {}) => ({ id, ...extra }) as SessionInfo
const job = (id: string, childSessionID: string, extra: Partial<JobSubagent> = {}): JobSubagent =>
  ({
    kind: 'subagent',
    id,
    sessionID: 'root',
    status: 'running',
    time: { started: 1 },
    childSessionID,
    agent: 'agent',
    description: '',
    ...extra,
  }) as JobSubagent

function clientWith(list: ReturnType<typeof vi.fn>, jobList: ReturnType<typeof vi.fn> = vi.fn()) {
  const client = { session: { list }, experimental: { job: { list: jobList } } } as unknown as OpenCodeClient
  return { client, list, jobList }
}

const dataStore = () => ({ session: { remember: vi.fn() } }) as unknown as Data & { session: { remember: ReturnType<typeof vi.fn> } }

describe('discoverChildren', () => {
  it('lists one page and remembers every child once', async () => {
    const list = vi.fn().mockImplementation(async ({ parentID }: { parentID: string }) => ({
      data: parentID === 'root' ? [session('c1'), session('c2')] : [],
      cursor: { next: null },
    }))
    const { client } = clientWith(list)
    const data = dataStore()

    const found = await discoverChildren(client, data, 'root')

    expect(found.map((item) => item.id)).toEqual(['c1', 'c2'])
    expect(list).toHaveBeenCalledTimes(3)
    expect(list).toHaveBeenNthCalledWith(1, { parentID: 'root', limit: 100, order: 'asc' }, undefined)
    expect(data.session.remember.mock.calls.map(([item]) => item.id)).toEqual(['c1', 'c2'])
  })

  it('follows cursor pagination', async () => {
    const list = vi.fn().mockImplementation(async (input: { parentID: string; cursor?: string }) => {
      if (input.cursor) return { data: [session('c3')], cursor: { next: null } }
      if (input.parentID === 'root') {
        return { data: [session('c1'), session('c2')], cursor: { next: 'page-2' } }
      }
      return { data: [], cursor: { next: null } }
    })
    const { client } = clientWith(list)
    const data = dataStore()

    const found = await discoverChildren(client, data, 'root')

    expect(found.map((item) => item.id)).toEqual(['c1', 'c2', 'c3'])
    expect(list).toHaveBeenNthCalledWith(1, { parentID: 'root', limit: 100, order: 'asc' }, undefined)
    expect(list).toHaveBeenNthCalledWith(
      2,
      { parentID: 'root', limit: 100, order: 'asc', cursor: 'page-2' },
      undefined,
    )
  })

  it('stops paginating when the next cursor repeats', async () => {
    const list = vi.fn().mockImplementation(async (input: { parentID: string; cursor?: string }) => {
      if (input.parentID !== 'root') return { data: [], cursor: { next: null } }
      if (input.cursor === 'page-2') return { data: [session('c2')], cursor: { next: 'page-2' } }
      return { data: [session('c1')], cursor: { next: 'page-2' } }
    })
    const { client } = clientWith(list)
    const data = dataStore()

    const found = await discoverChildren(client, data, 'root')

    expect(found.map((item) => item.id)).toEqual(['c1', 'c2'])
    expect(list.mock.calls.filter(([input]) => input.parentID === 'root')).toHaveLength(2)
  })

  it('walks nested descendants breadth first', async () => {
    const pages: Record<string, SessionInfo[]> = {
      root: [session('c1'), session('c2')],
      c1: [session('c3')],
      c2: [session('c4')],
    }
    const list = vi.fn().mockImplementation(async ({ parentID }: { parentID: string }) => ({
      data: pages[parentID] ?? [],
      cursor: { next: null },
    }))
    const { client } = clientWith(list)
    const data = dataStore()

    const found = await discoverChildren(client, data, 'root')

    expect(found.map((item) => item.id)).toEqual(['c1', 'c2', 'c3', 'c4'])
    expect(data.session.remember).toHaveBeenCalledTimes(4)
  })

  it('deduplicates repeated children and the root session', async () => {
    const pages: Record<string, SessionInfo[]> = {
      root: [session('root'), session('c1'), session('c1'), session('c2')],
      c1: [session('c2'), session('c3')],
      c2: [session('c1')],
    }
    const list = vi.fn().mockImplementation(async ({ parentID }: { parentID: string }) => ({
      data: pages[parentID] ?? [],
      cursor: { next: null },
    }))
    const { client } = clientWith(list)
    const data = dataStore()

    const found = await discoverChildren(client, data, 'root')

    expect(found.map((item) => item.id)).toEqual(['c1', 'c2', 'c3'])
    expect(data.session.remember.mock.calls.map(([item]) => item.id)).toEqual(['c1', 'c2', 'c3'])
  })

  it('does nothing when already aborted', async () => {
    const list = vi.fn()
    const { client } = clientWith(list)
    const controller = new AbortController()
    controller.abort()

    await expect(discoverChildren(client, dataStore(), 'root', controller.signal)).resolves.toEqual([])
    expect(list).not.toHaveBeenCalled()
  })

  it('stops paginating and walking once aborted', async () => {
    const controller = new AbortController()
    const list = vi.fn().mockImplementation(async () => {
      controller.abort()
      return { data: [session('c1')], cursor: { next: 'page-2' } }
    })
    const { client } = clientWith(list)
    const data = dataStore()

    const found = await discoverChildren(client, data, 'root', controller.signal)

    expect(found.map((item) => item.id)).toEqual(['c1'])
    expect(list).toHaveBeenCalledTimes(1)
    expect(list.mock.calls[0]?.[1]).toEqual({ signal: controller.signal })
    expect(data.session.remember).toHaveBeenCalledTimes(1)
  })
})

describe('isSubagentJob', () => {
  it('narrows only subagent jobs', () => {
    expect(isSubagentJob({ kind: 'subagent' } as JobInfo)).toBe(true)
    expect(isSubagentJob({ kind: 'shell' } as JobInfo)).toBe(false)
  })
})

describe('discoverJobs', () => {
  it('lists descendant subagent jobs and filters the response', async () => {
    const jobList = vi.fn().mockResolvedValue([job('j1', 'c1'), { kind: 'shell', id: 'j2' }])
    const { client } = clientWith(vi.fn(), jobList)

    await expect(discoverJobs(client, 'root')).resolves.toEqual([job('j1', 'c1')])
    expect(jobList).toHaveBeenCalledWith({ sessionID: 'root', descendants: true, kind: 'subagent' }, undefined)
  })

  it('passes an abort signal through', async () => {
    const jobList = vi.fn().mockResolvedValue([])
    const { client } = clientWith(vi.fn(), jobList)
    const controller = new AbortController()

    await discoverJobs(client, 'root', controller.signal)

    expect(jobList).toHaveBeenCalledWith(
      { sessionID: 'root', descendants: true, kind: 'subagent' },
      { signal: controller.signal },
    )
  })
})

describe('jobRecord', () => {
  it('keys jobs by child session, with later jobs winning', () => {
    const first = job('j1', 'c1')
    const second = job('j2', 'c2')
    const replacement = job('j3', 'c1')
    expect(jobRecord([first, second])).toEqual({ c1: first, c2: second })
    expect(jobRecord([first, replacement])).toEqual({ c1: replacement })
  })
})

describe('belongsToTree', () => {
  const child = job('j1', 'c1', { sessionID: 'parent' })

  it('accepts jobs attached to the root or a known session', () => {
    expect(belongsToTree(child, 'parent', new Set())).toBe(true)
    expect(belongsToTree(child, 'c1', new Set())).toBe(true)
    expect(belongsToTree(child, 'root', new Set(['parent']))).toBe(true)
    expect(belongsToTree(child, 'root', new Set(['c1']))).toBe(true)
    expect(belongsToTree(child, 'root', new Set(['other']))).toBe(false)
  })
})

describe('goalOf', () => {
  it('prefers the job description, then the session title, then a fallback', () => {
    expect(goalOf(undefined, undefined)).toBe('Subagent task')
    expect(goalOf(session('s', { title: '  Session title  ' }), undefined)).toBe('Session title')
    expect(goalOf(session('s', { title: 'Session title' }), job('j', 'c', { description: '  Job goal  ' }))).toBe(
      'Job goal',
    )
    expect(goalOf(session('s', { title: 'Session title' }), job('j', 'c', { description: '   ' }))).toBe(
      'Session title',
    )
    expect(goalOf(session('s', { title: '   ' }), job('j', 'c', { description: '   ' }))).toBe('Subagent task')
  })
})