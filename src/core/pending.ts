/** Pending requests loaded for a set of sessions; maps are request ID -> session ID, like `MonitorState`. */
export interface PendingInput {
  /** Sessions whose pending requests loaded successfully; only these are replaced when seeding. */
  sessions: string[]
  permissions: Record<string, string>
  forms: Record<string, string>
}

interface PendingRequest {
  readonly id: string
  readonly sessionID: string
}

/**
 * The part of the `@opencode/client/solid` `Data` store this needs. `permission.sync` calls
 * `client.permission.list({ sessionID })` and `form.sync` calls `client.session.form.list({ sessionID })`; both
 * return only requests that are still waiting for a reply. The store also applies `permission.*` / `form.*` events,
 * so reading after the sync includes requests raised while it ran.
 */
export interface PendingInputSource {
  session: {
    permission: {
      sync(sessionID: string): Promise<void>
      list(sessionID: string): readonly PendingRequest[] | undefined
    }
    form: {
      sync(sessionID: string): Promise<void>
      list(sessionID: string): readonly PendingRequest[] | undefined
    }
  }
}

/**
 * Load pending permission and form requests for the given sessions through the data store. A session whose
 * requests fail to load is left out of `sessions`, so `seedPendingInput` keeps its current state. Never rejects.
 */
export async function loadPendingInput(
  data: PendingInputSource,
  sessionIDs: readonly string[],
  signal?: AbortSignal,
): Promise<PendingInput> {
  const result: PendingInput = { sessions: [], permissions: {}, forms: {} }
  const loaded = await Promise.all(
    sessionIDs.map(async (sessionID) => {
      try {
        await Promise.all([data.session.permission.sync(sessionID), data.session.form.sync(sessionID)])
        const permissions = data.session.permission.list(sessionID)
        const forms = data.session.form.list(sessionID)
        if (!permissions || !forms) return undefined
        return { sessionID, permissions, forms }
      } catch {
        return undefined
      }
    }),
  )
  if (signal?.aborted) return result
  for (const entry of loaded) {
    if (!entry) continue
    result.sessions.push(entry.sessionID)
    for (const request of entry.permissions) result.permissions[request.id] = entry.sessionID
    for (const form of entry.forms) result.forms[form.id] = entry.sessionID
  }
  return result
}
