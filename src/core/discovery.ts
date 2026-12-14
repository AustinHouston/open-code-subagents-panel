import type { JobInfo, JobSubagent, OpenCodeClient, SessionInfo } from "@opencode/client"
import type { Data } from "@opencode/client/solid"

export function isSubagentJob(job: JobInfo): job is JobSubagent {
  return job.kind === "subagent"
}

async function childrenOf(client: OpenCodeClient, parentID: string, signal?: AbortSignal): Promise<SessionInfo[]> {
  const children: SessionInfo[] = []
  const cursors = new Set<string>()
  let cursor: string | undefined
  do {
    const page = await client.session.list(
      { parentID, limit: 100, order: "asc", ...(cursor ? { cursor } : {}) },
      signal ? { signal } : undefined,
    )
    children.push(...page.data)
    const next = page.cursor.next ?? undefined
    if (next && cursors.has(next)) break
    if (next) cursors.add(next)
    cursor = next
  } while (cursor && !signal?.aborted)
  return children
}

/** Breadth-first child discovery. Every session is remembered in the reactive data store exactly once. */
export async function discoverChildren(
  client: OpenCodeClient,
  data: Data,
  rootID: string,
  signal?: AbortSignal,
): Promise<SessionInfo[]> {
  const found: SessionInfo[] = []
  const seen = new Set([rootID])
  const queue = [rootID]
  while (queue.length > 0 && !signal?.aborted) {
    const parentID = queue.shift()!
    const children = await childrenOf(client, parentID, signal)
    for (const child of children) {
      if (seen.has(child.id)) continue
      seen.add(child.id)
      found.push(child)
      data.session.remember(child)
      queue.push(child.id)
    }
  }
  return found
}

export async function discoverJobs(client: OpenCodeClient, rootID: string, signal?: AbortSignal): Promise<JobSubagent[]> {
  const jobs = await client.experimental.job.list(
    { sessionID: rootID, descendants: true, kind: "subagent" },
    signal ? { signal } : undefined,
  )
  return jobs.filter(isSubagentJob)
}

export function jobRecord(jobs: readonly JobSubagent[]): Record<string, JobSubagent> {
  return Object.fromEntries(jobs.map((job) => [job.childSessionID, job]))
}

export function belongsToTree(job: JobSubagent, rootID: string, known: ReadonlySet<string>): boolean {
  return job.sessionID === rootID || job.childSessionID === rootID || known.has(job.sessionID) || known.has(job.childSessionID)
}

export function goalOf(session: SessionInfo | undefined, job: JobSubagent | undefined): string {
  return job?.description?.trim() || session?.title?.trim() || "Subagent task"
}